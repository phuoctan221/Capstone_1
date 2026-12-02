"""Read-only learner views used by the UI (SCR-07, SCR-09, SCR-10, SCR-17, SCR-18).

Nothing here writes to the database or changes Mastery/FSRS values: these
functions only read ``user_word_states``, ``answer_attempts`` and
``fsrs_review_logs`` and derive display data (status, forecasts, previews).
"""
from __future__ import annotations

from datetime import datetime, time, timedelta, timezone

from bson import ObjectId

from app.core.config import settings
from app.db.mongodb import get_database
from app.services.fsrs_service import current_retrievability, schedule_review
from app.services.learning_service import COLLECTION, STUDIED_FILTER

SKILLS = ("meaning", "spelling", "context")


def _aware(value):
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def is_studied(state: dict | None) -> bool:
    if not state:
        return False
    mastery = state.get("mastery") or {}
    return int(state.get("review_count") or 0) > 0 or any(
        float(mastery.get(skill, 0) or 0) > 0 for skill in SKILLS
    )


def word_status(state: dict | None, now: datetime | None = None) -> str:
    """Display status: new | due | mastered | learning."""
    if not is_studied(state):
        return "new"
    now = now or datetime.now(timezone.utc)
    due_at = _aware((state.get("fsrs") or {}).get("due_at"))
    if due_at and due_at <= now:
        return "due"
    mastery = state.get("mastery") or {}
    if all(float(mastery.get(skill, 0) or 0) >= settings.MASTERY_THRESHOLD for skill in SKILLS):
        return "mastered"
    return "learning"


def weakest_skill(mastery: dict | None) -> str | None:
    if not mastery:
        return None
    return min(SKILLS, key=lambda skill: float(mastery.get(skill, 0) or 0))


def preview_intervals(card_json: str | None, now: datetime | None = None) -> dict:
    """Days until the next review for each rating 1–4. Computed, never saved."""
    now = now or datetime.now(timezone.utc)
    intervals = {}
    for rating in (1, 2, 3, 4):
        try:
            due = _aware(schedule_review(card_json, rating, now)["state"]["due_at"])
        except Exception:
            return {}
        intervals[str(rating)] = round(max(0.0, (due - now).total_seconds()) / 86400, 4)
    return intervals


async def user_states_by_vocab(user_id: str) -> dict[str, dict]:
    db = get_database()
    return {
        doc["vocabulary_id"]: doc
        async for doc in db[COLLECTION].find(
            {"user_id": user_id},
            {"vocabulary_id": 1, "mastery": 1, "review_count": 1, "fsrs.due_at": 1},
        )
    }


def state_summary(state: dict | None, now: datetime) -> dict:
    """Compact per-word state for catalogue rows."""
    mastery = (state or {}).get("mastery") or {}
    return {
        "status": word_status(state, now),
        "mastery": {skill: float(mastery.get(skill, 0) or 0) for skill in SKILLS} if state else None,
        "due_at": ((state or {}).get("fsrs") or {}).get("due_at") if is_studied(state) else None,
    }


async def get_word_state(user_id: str, vocabulary_id: str) -> dict | None:
    """Vocabulary + this learner's Mastery/FSRS state for one word (SCR-10)."""
    if not ObjectId.is_valid(vocabulary_id):
        return None
    db = get_database()
    vocab = await db.vocabularies.find_one({"_id": ObjectId(vocabulary_id)})
    if not vocab:
        return None
    state = await db[COLLECTION].find_one({"user_id": user_id, "vocabulary_id": vocabulary_id})
    now = datetime.now(timezone.utc)
    query = {"user_id": user_id, "vocabulary_id": vocabulary_id}
    attempts = await db.answer_attempts.count_documents(query)
    correct = await db.answer_attempts.count_documents({**query, "is_correct": True})
    lapses = await db.fsrs_review_logs.count_documents({**query, "rating": 1})
    recent = [
        {
            "id": doc.get("attempt_id"),
            "skill": doc.get("skill"),
            "is_correct": bool(doc.get("is_correct")),
            "submitted_answer": doc.get("submitted_answer"),
            "error_type": doc.get("error_type"),
            "answered_at": doc.get("answered_at"),
        }
        async for doc in db.answer_attempts.find(query).sort("answered_at", -1).limit(5)
    ]

    vocab_out = dict(vocab)
    vocab_out["id"] = str(vocab_out.pop("_id"))
    vocab_out.pop("word_key", None)
    vocab_out.pop("meaning_key", None)

    state_out = None
    if state:
        fsrs = state.get("fsrs") or {}
        mastery = state.get("mastery") or {}
        state_out = {
            "mastery": {skill: float(mastery.get(skill, 0) or 0) for skill in SKILLS},
            "status": word_status(state, now),
            "weakest_skill": weakest_skill(mastery),
            "mastered_threshold": settings.MASTERY_THRESHOLD,
            "started": is_studied(state),
            "review_count": int(state.get("review_count") or 0),
            "lapses": lapses,
            "attempts": attempts,
            "correct_attempts": correct,
            "started_at": state.get("started_at"),
            "last_attempt_at": state.get("last_attempt_at"),
            "fsrs": {
                "due_at": fsrs.get("due_at"),
                "last_reviewed_at": fsrs.get("last_reviewed_at"),
                "stability": fsrs.get("stability"),
                "difficulty": fsrs.get("difficulty"),
                "state": fsrs.get("state"),
                "retrievability": current_retrievability(fsrs.get("card_json"), now),
            },
        }
    return {
        "vocabulary": vocab_out,
        "state": state_out,
        "status": word_status(state, now),
        "recent_attempts": recent,
    }


async def get_due_forecast(user_id: str, days: int = 7, tz_offset: int = 0) -> dict:
    """Studied words due per local day for the next ``days`` days (day 0 includes overdue)."""
    db = get_database()
    days = max(1, min(int(days), 60))
    offset = timedelta(minutes=int(tz_offset))
    now = datetime.now(timezone.utc)
    today = (now + offset).date()
    end = datetime.combine(today + timedelta(days=days), time.min, tzinfo=timezone.utc) - offset
    counts = {today + timedelta(days=index): 0 for index in range(days)}
    async for doc in db[COLLECTION].find(
        {"user_id": user_id, "fsrs.due_at": {"$lt": end}, **STUDIED_FILTER},
        {"fsrs.due_at": 1},
    ):
        due = _aware((doc.get("fsrs") or {}).get("due_at"))
        if due is None:
            continue
        day = max(today, (due + offset).date())
        if day in counts:
            counts[day] += 1

    overdue = await db[COLLECTION].count_documents(
        {"user_id": user_id, "fsrs.due_at": {"$lte": now}, **STUDIED_FILTER}
    )
    upcoming = await db[COLLECTION].find_one(
        {"user_id": user_id, "fsrs.due_at": {"$gt": now}, **STUDIED_FILTER},
        {"fsrs.due_at": 1},
        sort=[("fsrs.due_at", 1)],
    )
    next_due_at = _aware((upcoming or {}).get("fsrs", {}).get("due_at")) if upcoming else None
    next_day_count = 0
    if next_due_at is not None:
        next_day = (next_due_at + offset).date()
        day_start = datetime.combine(next_day, time.min, tzinfo=timezone.utc) - offset
        next_day_count = await db[COLLECTION].count_documents(
            {
                "user_id": user_id,
                "fsrs.due_at": {"$gt": now, "$gte": day_start, "$lt": day_start + timedelta(days=1)},
                **STUDIED_FILTER,
            }
        )
    return {
        "days": [{"date": day.isoformat(), "count": count} for day, count in sorted(counts.items())],
        "overdue_now": overdue,
        "next_due_at": next_due_at,
        "next_due_day_count": next_day_count,
        "tz_offset": int(tz_offset),
    }


async def get_attention_words(user_id: str, limit: int = 8, threshold: float = 40) -> dict:
    """Started words with at least one skill below ``threshold`` (weakest first)."""
    db = get_database()
    rows = []
    async for state in db[COLLECTION].find({"user_id": user_id, **STUDIED_FILTER}):
        mastery = state.get("mastery") or {}
        skill = weakest_skill(mastery)
        if skill is None:
            continue
        score = float(mastery.get(skill, 0) or 0)
        if score < threshold:
            rows.append((score, state, skill))
    total = len(rows)
    rows.sort(key=lambda row: row[0])
    rows = rows[: max(1, min(int(limit), 50))]
    ids = [ObjectId(row[1]["vocabulary_id"]) for row in rows if ObjectId.is_valid(row[1]["vocabulary_id"])]
    vocab = {str(doc["_id"]): doc async for doc in db.vocabularies.find({"_id": {"$in": ids}})}
    items = []
    for score, state, skill in rows:
        doc = vocab.get(state["vocabulary_id"])
        if not doc:
            continue
        items.append(
            {
                "vocabulary_id": state["vocabulary_id"],
                "word": doc.get("word"),
                "meaning": doc.get("meaning"),
                "domain": doc.get("domain") or doc.get("topic"),
                "level": doc.get("level"),
                "weakest_skill": skill,
                "score": score,
                "mastery": {name: float((state.get("mastery") or {}).get(name, 0) or 0) for name in SKILLS},
                "due_at": (state.get("fsrs") or {}).get("due_at"),
            }
        )
    return {"items": items, "total": total, "threshold": threshold}
