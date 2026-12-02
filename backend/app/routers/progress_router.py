from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query

from app.models.lesson import UserProgressOut, StudyAnswer
from app.services import progress_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/progress", tags=["progress"])


@router.get("", response_model=UserProgressOut)
async def get_progress(user: dict = Depends(get_current_user)):
    return await progress_service.get_user_progress(user["id"])


@router.get("/summary")
async def summary(user: dict = Depends(get_current_user)):
    return await progress_service.get_summary(user["id"])


@router.get("/mastery")
async def mastery(user: dict = Depends(get_current_user)):
    return await progress_service.get_mastery_breakdown(user["id"])


@router.get("/assessment-status")
async def assessment_status(user: dict = Depends(get_current_user)):
    return await progress_service.get_assessment_status(user["id"])


@router.get("/history")
async def history(
    limit: int = Query(50, ge=1, le=200),
    skip: int = Query(0, ge=0, le=100000),
    type: Literal["answer"] | None = Query(None, description="'answer' = filtered, paged answer history"),
    skill: Literal["meaning", "spelling", "context"] | None = None,
    result: Literal["correct", "wrong"] | None = None,
    domain: Literal["general", "technology", "business"] | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    session_id: str | None = Query(None, max_length=100),
    user: dict = Depends(get_current_user),
):
    return await progress_service.get_history(
        user["id"],
        limit,
        skip=skip,
        kind=type,
        skill=skill,
        result=result,
        domain=domain,
        date_from=date_from,
        date_to=date_to,
        session_id=session_id,
    )


@router.get("/timeline")
async def timeline(
    days: int = Query(30, ge=1, le=366),
    tz_offset: int = Query(0, ge=-720, le=840),
    user: dict = Depends(get_current_user),
):
    """Per-day answers/reviews and per-skill averages (progress charts, heatmap)."""
    return await progress_service.get_timeline(user["id"], days=days, tz_offset=tz_offset)


@router.post("/study-answer")
async def study_answer(payload: StudyAnswer, user: dict = Depends(get_current_user)):
    try:
        return await progress_service.process_study_answer(
            user_id=user["id"],
            vocabulary_id=payload.vocabulary_id,
            answer=payload.answer,
            skill=payload.skill,
            attempt_id=payload.attempt_id,
            response_time_ms=payload.response_time_ms,
            hint_used=payload.hint_used,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
