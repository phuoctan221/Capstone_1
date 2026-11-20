from datetime import datetime, timedelta, timezone
from typing import Annotated
from uuid import uuid4
import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from pymongo import ReturnDocument

from app.core.placement_catalog import (
    PLACEMENT_DOMAINS,
    PLACEMENT_GOALS,
    DOMAIN_IDS,
    GOAL_IDS,
)
from app.schemas.placement_schema import (
    GeneratePlacementRequest,
    PlacementQuestion,
    StartPlacementRequest,
)
from app.services.placement_service import (
    generate_placement_questions,
    generate_personalized_questions,
)
from app.services.placement_grading import grade_placement_test
from app.repositories.placement_repository import PlacementRepository, LEVELS

logger = logging.getLogger(__name__)

# StrictInt disallows True/False, while the range ensures valid option indices.
Answer = Annotated[int, Field(strict=True, ge=0, le=3)]


class SubmitPlacementRequest(BaseModel):
    test_id: str = Field(min_length=1)
    answers: list[Answer] = Field(min_length=30, max_length=30)


class SavePlacementProgressRequest(BaseModel):
    test_id: str = Field(min_length=1)
    answers: list[Answer | None] = Field(min_length=30, max_length=30)
    current_index: int = Field(ge=0, le=29)
    # Must increase on each save, preventing slower old requests from overwriting new work.
    revision: int = Field(ge=1)


class PersonalizedGenerateRequest(GeneratePlacementRequest):
    domains: list[str] = Field(default_factory=list)
    goals: list[str] = Field(default_factory=list)


def _public_questions(questions):
    """Never expose correct_answer or explanation before submission."""
    return [
        {
            "id": index,
            "level": question["level"],
            "question": question["question"],
            "options": question["options"],
            "domain": question.get("domain", "general"),
            "goal": question.get("goal", "general"),
        }
        for index, question in enumerate(questions)
    ]


def create_placement_router(get_db, get_current_user_id, require_admin):
    router = APIRouter(prefix="/placement", tags=["Placement Test"])

    @router.get("/catalog")
    async def get_catalog(user_id: str = Depends(get_current_user_id)):
        return {
            "domains": PLACEMENT_DOMAINS,
            "goals": PLACEMENT_GOALS,
            "total_domains": len(PLACEMENT_DOMAINS),
            "total_goals": len(PLACEMENT_GOALS),
        }

    @router.get("/domains")
    async def get_domains(
        db=Depends(get_db),
        user_id: str = Depends(get_current_user_id),
    ):
        documents = await db["domains"].find(
            {},
            {
                "_id": 1,
                "name": 1,
                "name_vi": 1,
                "name_en": 1,
                "title": 1,
                "slug": 1,
                "code": 1,
            },
        ).to_list(length=500)

        domains = []
        for item in documents:
            name = (
                item.get("name_vi")
                or item.get("name")
                or item.get("title")
                or item.get("name_en")
            )
            if not isinstance(name, str):
                continue
            domains.append(
                {
                    "id": str(item["_id"]),
                    "name": name,
                    "code": str(item.get("slug") or item.get("code") or name),
                }
            )
        return domains

    @router.post("/generate")
    async def generate_questions(
        request: PersonalizedGenerateRequest,
        db=Depends(get_db),
        admin=Depends(require_admin),
    ):
        invalid_domains = [v for v in request.domains if v not in DOMAIN_IDS]
        invalid_goals = [v for v in request.goals if v not in GOAL_IDS]
        if invalid_domains or invalid_goals:
            raise HTTPException(
                status_code=400,
                detail={
                    "message": "Invalid domains or goals",
                    "invalid_domains": invalid_domains,
                    "invalid_goals": invalid_goals,
                },
            )

        repository = PlacementRepository(db)
        if request.domains or request.goals:
            batch = await generate_personalized_questions(
                level=request.level,
                domains=request.domains,
                goals=request.goals,
                count=request.count,
            )
        else:
            batch = await generate_placement_questions(request.level, request.count)

        inserted = await repository.save_questions(batch)
        return {
            "message": "Questions generated successfully",
            "level": request.level,
            "domains": request.domains,
            "goals": request.goals,
            "generated": len(batch.questions),
            "inserted": inserted,
        }

    @router.post("/start")
    async def start_test(
        request: StartPlacementRequest | None = None,
        db=Depends(get_db),
        user_id: str = Depends(get_current_user_id),
    ):
        repository = PlacementRepository(db)
        request = request or StartPlacementRequest()
        domains = request.domains
        goals = request.goals

        invalid_domains = [domain for domain in domains if domain not in DOMAIN_IDS]
        invalid_goals = [goal for goal in goals if goal not in GOAL_IDS]
        if invalid_domains or invalid_goals:
            raise HTTPException(
                status_code=400,
                detail={
                    "message": "Invalid domains or goals",
                    "invalid_domains": invalid_domains,
                    "invalid_goals": invalid_goals,
                },
            )

        try:
            questions = await repository.get_placement_test(domains=domains, goals=goals)
        except ValueError as error:
            # Keep the old fallback: only call Gemini when a CEFR level has < 5 questions.
            missing_level = None
            missing_count = 0
            for level in LEVELS:
                available = await repository.questions.count_documents({"level": level})
                if available < 5:
                    missing_level = level
                    missing_count = 5 - available
                    break

            if missing_level is None:
                raise HTTPException(status_code=409, detail=str(error))

            try:
                batch = await generate_personalized_questions(
                    level=missing_level,
                    domains=domains,
                    goals=goals,
                    count=missing_count,
                )
                await repository.save_questions(batch)
            except Exception as ai_error:
                logger.warning(
                    "Placement AI generation failed: %s", type(ai_error).__name__
                )
                raise HTTPException(
                    status_code=503,
                    detail="Question bank is insufficient and AI is unavailable",
                ) from ai_error

            try:
                questions = await repository.get_placement_test(
                    domains=domains, goals=goals
                )
            except ValueError as retry_error:
                raise HTTPException(status_code=409, detail=str(retry_error)) from retry_error

        test_id = str(uuid4())
        created_at = datetime.now(timezone.utc)
        expires_at = created_at + timedelta(minutes=20)
        question_data = [question.model_dump() for question in questions]

        await db["placement_sessions"].insert_one(
            {
                "_id": test_id,
                "user_id": user_id,
                "domains": domains,
                "goals": goals,
                "questions": question_data,
                "saved_answers": [None] * len(question_data),
                "current_index": 0,
                "save_revision": 0,
                "status": "active",
                "created_at": created_at,
                "expires_at": expires_at,
            }
        )

        return {
            "test_id": test_id,
            "domains": domains,
            "goals": goals,
            "total_questions": len(question_data),
            "duration_minutes": 20,
            "expires_at": expires_at,
            "questions": _public_questions(question_data),
        }

    @router.put("/progress")
    async def save_progress(
        request: SavePlacementProgressRequest,
        db=Depends(get_db),
        user_id: str = Depends(get_current_user_id),
    ):
        now = datetime.now(timezone.utc)

        # A version gate is atomic in MongoDB: older network requests cannot undo newer saves.
        updated = await db["placement_sessions"].find_one_and_update(
            {
                "_id": request.test_id,
                "user_id": user_id,
                "expires_at": {"$gt": now},
                "status": {"$ne": "submitted"},
                "$or": [
                    {"save_revision": {"$lt": request.revision}},
                    {"save_revision": {"$exists": False}},
                ],
            },
            {
                "$set": {
                    "saved_answers": request.answers,
                    "current_index": request.current_index,
                    "save_revision": request.revision,
                    "updated_at": now,
                }
            },
            return_document=ReturnDocument.AFTER,
        )
        if updated is None:
            session = await db["placement_sessions"].find_one(
                {"_id": request.test_id, "user_id": user_id},
                {"status": 1, "expires_at": 1, "save_revision": 1},
            )
            if session is None or session.get("expires_at", now) <= now:
                raise HTTPException(status_code=404, detail="Active test not found or expired")
            if session.get("status") == "submitted":
                raise HTTPException(status_code=409, detail="Test has already been submitted")
            raise HTTPException(
                status_code=409,
                detail="Outdated progress revision; load the latest saved progress",
            )

        return {
            "message": "Progress saved successfully",
            "test_id": request.test_id,
            "current_index": updated["current_index"],
            "answered_count": sum(v is not None for v in updated["saved_answers"]),
            "revision": updated["save_revision"],
        }

    @router.get("/active")
    async def get_active_test(
        db=Depends(get_db),
        user_id: str = Depends(get_current_user_id),
    ):
        now = datetime.now(timezone.utc)
        cursor = db["placement_sessions"].find(
            {
                "user_id": user_id,
                "expires_at": {"$gt": now},
                "status": {"$ne": "submitted"},
            }
        ).sort("created_at", -1).limit(50)
        sessions = await cursor.to_list(length=50)

        for session in sessions:
            completed = await db["placement_results"].find_one(
                {"_id": session["_id"], "user_id": user_id}, {"_id": 1}
            )
            if completed:
                continue
            public_questions = _public_questions(session["questions"])
            answers = session.get("saved_answers", [None] * len(public_questions))
            if len(answers) != len(public_questions):
                answers = [None] * len(public_questions)
            return {
                "active": True,
                "test_id": session["_id"],
                "domains": session.get("domains", []),
                "goals": session.get("goals", []),
                "total_questions": len(public_questions),
                "duration_minutes": 20,
                "expires_at": session["expires_at"],
                "questions": public_questions,
                "answers": answers,
                "current_index": session.get("current_index", 0),
                "revision": session.get("save_revision", 0),
            }

        return {"active": False, "message": "No active placement test"}

    @router.post("/submit")
    async def submit_test(
        request: SubmitPlacementRequest,
        db=Depends(get_db),
        user_id: str = Depends(get_current_user_id),
    ):
        repository = PlacementRepository(db)
        existing = await repository.results.find_one(
            {"_id": request.test_id, "user_id": user_id}
        )
        if existing:
            return existing

        now = datetime.now(timezone.utc)
        session_filter = {
            "_id": request.test_id,
            "user_id": user_id,
            "expires_at": {"$gt": now},
            "status": {"$ne": "submitted"},
        }
        session = await db["placement_sessions"].find_one(session_filter)
        if session is None:
            raise HTTPException(status_code=404, detail="Test not found or expired")

        questions = [PlacementQuestion.model_validate(q) for q in session["questions"]]
        try:
            result = grade_placement_test(questions, request.answers)
        except ValueError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error

        estimated_level = result["estimated_level"]
        recommended_level = estimated_level if estimated_level in LEVELS else "A1"
        result["domains"] = session.get("domains", [])
        result["goals"] = session.get("goals", [])
        result["recommended_level"] = recommended_level
        # Keep the submitted answers for review, but not the correct answers.
        result["submitted_answers"] = request.answers

        # Claim the session atomically. Subsequent /progress requests are rejected.
        claimed = await db["placement_sessions"].update_one(
            session_filter,
            {"$set": {"status": "submitted", "submitted_at": datetime.now(timezone.utc)}},
        )
        if claimed.matched_count == 0:
            existing = await repository.results.find_one(
                {"_id": request.test_id, "user_id": user_id}
            )
            if existing:
                return existing
            raise HTTPException(status_code=409, detail="Test is already being submitted")

        try:
            await repository.results.update_one(
                {"_id": request.test_id},
                {
                    "$setOnInsert": {
                        "user_id": user_id,
                        **result,
                        "created_at": datetime.now(timezone.utc),
                    }
                },
                upsert=True,
            )
        except Exception:
            # Avoid leaving an unfinished submission in a locked state if DB write fails.
            await db["placement_sessions"].update_one(
                {"_id": request.test_id, "user_id": user_id, "status": "submitted"},
                {"$set": {"status": "active"}, "$unset": {"submitted_at": ""}},
            )
            raise

        return await repository.results.find_one(
            {"_id": request.test_id, "user_id": user_id}
        )

    @router.get("/history")
    async def get_history(
        db=Depends(get_db),
        user_id: str = Depends(get_current_user_id),
    ):
        repository = PlacementRepository(db)
        return await repository.get_history(user_id)

    @router.get("/review/{test_id}")
    async def review_test(
        test_id: str,
        db=Depends(get_db),
        user_id: str = Depends(get_current_user_id),
    ):
        # Ownership + submission are prerequisites to seeing answer keys.
        result = await db["placement_results"].find_one(
            {"_id": test_id, "user_id": user_id}
        )
        if result is None:
            raise HTTPException(status_code=404, detail="Completed test not found")

        session = await db["placement_sessions"].find_one(
            {"_id": test_id, "user_id": user_id}
        )
        if session is None:
            raise HTTPException(status_code=404, detail="Original test questions not found")

        submitted_answers = result.get("submitted_answers")
        if not isinstance(submitted_answers, list) or len(submitted_answers) != len(session["questions"]):
            raise HTTPException(
                status_code=409,
                detail="Answer review is unavailable for this older test",
            )

        review = []
        for index, (question, chosen) in enumerate(zip(session["questions"], submitted_answers)):
            review.append(
                {
                    "id": index,
                    "level": question["level"],
                    "question": question["question"],
                    "options": question["options"],
                    "selected_answer": chosen,
                    "correct_answer": question["correct_answer"],
                    "is_correct": chosen == question["correct_answer"],
                    "explanation": question.get("explanation", ""),
                    "domain": question.get("domain", "general"),
                    "goal": question.get("goal", "general"),
                }
            )

        return {
            "test_id": test_id,
            "total_questions": len(review),
            "score": result.get("score"),
            "percentage": result.get("percentage"),
            "estimated_level": result.get("estimated_level"),
            "questions": review,
        }

    return router
