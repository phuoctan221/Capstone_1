import asyncio

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.models.exercise import AnswerSubmit, HintRequest, SessionCreate
from app.models.learning import FSRSReviewRequest, ReviewStats
from app.services import (
    daily_service,
    learning_service,
    lesson_service,
    progress_service,
    session_service,
    word_insights,
)
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/learning", tags=["learning"])


@router.get("/due")
async def due_cards(user: dict = Depends(get_current_user)):
    cards = await learning_service.get_due_cards(user["id"])
    # Additive display fields: predicted interval per rating (days) and weakest skill.
    for card in cards:
        card["intervals"] = word_insights.preview_intervals((card.get("fsrs") or {}).get("card_json"))
        card["weakest_skill"] = word_insights.weakest_skill(card.get("mastery"))
    return cards


@router.get("/words/{vocabulary_id}")
async def word_state(vocabulary_id: str, user: dict = Depends(get_current_user)):
    """One word with this learner's Mastery + FSRS state (word detail screen)."""
    data = await word_insights.get_word_state(user["id"], vocabulary_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Vocabulary not found")
    return data


@router.get("/forecast")
async def due_forecast(
    days: int = Query(7, ge=1, le=60),
    tz_offset: int = Query(0, ge=-720, le=840),
    user: dict = Depends(get_current_user),
):
    """Number of started words due on each of the next ``days`` local days."""
    return await word_insights.get_due_forecast(user["id"], days=days, tz_offset=tz_offset)


@router.get("/attention")
async def attention_words(
    limit: int = Query(8, ge=1, le=50),
    threshold: float = Query(40, ge=1, le=100),
    user: dict = Depends(get_current_user),
):
    """Started words with a skill score under ``threshold`` (weakest first)."""
    return await word_insights.get_attention_words(user["id"], limit=limit, threshold=threshold)


@router.post("/review")
async def review(data: FSRSReviewRequest, user: dict = Depends(get_current_user)):
    if data.rating is None and data.remembered is None:
        raise HTTPException(status_code=422, detail="rating (1-4) is required")
    rating = data.rating if data.rating is not None else (3 if data.remembered else 1)
    try:
        return await learning_service.review_card(
            user_id=user["id"],
            vocabulary_id=data.vocabulary_id,
            rating=rating,
            review_id=data.review_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/stats", response_model=ReviewStats)
async def stats(user: dict = Depends(get_current_user)):
    return await learning_service.get_stats(user["id"])


@router.get("/daily")
async def daily_plan(
    tz_offset: int = Query(0, ge=-720, le=840),
    user: dict = Depends(get_current_user),
):
    try:
        return await daily_service.get_daily_plan(user["id"], tz_offset=tz_offset)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/dashboard")
async def dashboard(
    tz_offset: int = Query(0, ge=-720, le=840),
    user: dict = Depends(get_current_user),
):
    """Load all learner dashboard data with one authenticated request."""
    user_id = user["id"]
    progress, stats, lessons, daily = await asyncio.gather(
        progress_service.get_user_progress(user_id, user=user),
        learning_service.get_stats(user_id),
        lesson_service.list_lessons(user_id, user=user),
        daily_service.get_daily_plan(user_id, tz_offset=tz_offset, user=user),
    )
    return {
        "progress": progress,
        "stats": stats,
        "lessons": lessons,
        "daily": daily,
    }


# --- Learning sessions -------------------------------------------------


@router.post("/sessions", status_code=status.HTTP_201_CREATED)
async def create_session(
    data: SessionCreate, user: dict = Depends(get_current_user)
):
    try:
        if data.vocabulary_ids or data.exercise_item_ids:
            return await session_service.create_review_session(
                user["id"],
                vocabulary_ids=data.vocabulary_ids or [],
                exercise_item_ids=data.exercise_item_ids or [],
                skills=list(data.skills),
            )
        if not data.lesson_id:
            raise ValueError("lesson_id, vocabulary_ids or exercise_item_ids is required")
        return await session_service.create_session(
            user["id"],
            data.lesson_id,
            list(data.skills),
            data.count,
            data.unit,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/sessions/{session_id}")
async def get_session(session_id: str, user: dict = Depends(get_current_user)):
    session = await session_service.get_session(user["id"], session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session_service.serialize_session(session)


@router.get("/sessions/{session_id}/exercises")
async def get_session_exercises(
    session_id: str, user: dict = Depends(get_current_user)
):
    session = await session_service.get_session_exercises(user["id"], session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


@router.post("/sessions/{session_id}/answers")
async def submit_session_answer(
    session_id: str,
    payload: AnswerSubmit,
    user: dict = Depends(get_current_user),
):
    try:
        return await session_service.submit_answer(
            user_id=user["id"],
            session_id=session_id,
            exercise_item_id=payload.exercise_item_id,
            answer=payload.answer,
            attempt_id=payload.attempt_id,
            response_time_ms=payload.response_time_ms,
            hint_used=payload.hint_used,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/sessions/{session_id}/hint")
async def session_hint(
    session_id: str,
    payload: HintRequest,
    user: dict = Depends(get_current_user),
):
    """One hint per item: meaning removes one wrong option; spelling/context reveal
    the first letter and length. The answer for that item is then graded with
    hint_used=true (Mastery gain halved, existing rule)."""
    try:
        return await session_service.hint(user["id"], session_id, payload.exercise_item_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/sessions/{session_id}/finish")
async def finish_session(session_id: str, user: dict = Depends(get_current_user)):
    try:
        return await session_service.finish_session(user["id"], session_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
