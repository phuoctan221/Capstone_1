"""Learner dashboard insights: mastery funnel, skill accuracy, weak words, FSRS forecast.

Everything is computed from existing collections (``user_word_states`` and
``answer_attempts``); nothing new is stored.
"""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone

from bson import ObjectId

from app.db.mongodb import get_database
from app.services.mastery_service import SKILLS
from app.services.progress_service import (
    ATTEMPTS,
    VOCAB,
    _is_engaged,
    _is_mastered,
    _states_with_vocab,
)

WEAK_WORD_LIMIT = 5
FORECAST_DAYS = 7


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _funnel_and_forecast(pairs: list[tuple[dict, dict]], now: datetime, tz_offset: int) -> tuple[dict, list[dict]]:
    offset = timedelta(minutes=int(tz_offset or 0))
    today = (now + offset).date()
    forecast = [
        {"date": (today + timedelta(days=i)).isoformat(), "due": 0}
        for i in range(FORECAST_DAYS)
    ]
    funnel = {"new": 0, "learning": 0, "mastered": 0}
    skill_sum = {skill: 0.0 for skill in SKILLS}
    engaged_count = 0

    for state, _vocab in pairs:
        mastery = state.get("mastery") or {}
        if not _is_engaged(state):
            funnel["new"] += 1
            continue
        engaged_count += 1
        funnel["mastered" if _is_mastered(mastery) else "learning"] += 1
        for skill in SKILLS:
            skill_sum[skill] += float(mastery.get(skill, 0) or 0)

        due_at = (state.get("fsrs") or {}).get("due_at")
        if not due_at:
            continue
        # Overdue cards count toward today.
        index = max(0, ((_aware(due_at) + offset).date() - today).days)
        if index < FORECAST_DAYS:
            forecast[index]["due"] += 1

    funnel["total"] = funnel["new"] + funnel["learning"] + funnel["mastered"]
    avg_mastery = {
        skill: round(skill_sum[skill] / engaged_count, 1) if engaged_count else 0.0
        for skill in SKILLS
    }
    return {"funnel": funnel, "avg_mastery": avg_mastery}, forecast


async def _skill_accuracy(user_id: str) -> dict:
    db = get_database()
    rows = db[ATTEMPTS].aggregate(
        [
            {"$match": {"user_id": user_id, "skill": {"$in": list(SKILLS)}}},
            {
                "$group": {
                    "_id": "$skill",
                    "total": {"$sum": 1},
                    "correct": {"$sum": {"$cond": [{"$eq": ["$is_correct", True]}, 1, 0]}},
                }
            },
        ]
    )
    by_skill = {skill: {"skill": skill, "total": 0, "correct": 0, "accuracy": None} for skill in SKILLS}
    async for row in rows:
        total = int(row["total"])
        correct = int(row["correct"])
        by_skill[row["_id"]] = {
            "skill": row["_id"],
            "total": total,
            "correct": correct,
            "accuracy": round(correct * 100 / total, 1) if total else None,
        }
    return by_skill


async def _weak_words(user_id: str) -> list[dict]:
    db = get_database()
    rows = [
        row
        async for row in db[ATTEMPTS].aggregate(
            [
                {"$match": {"user_id": user_id, "is_correct": False, "vocabulary_id": {"$ne": None}}},
                {
                    "$group": {
                        "_id": "$vocabulary_id",
                        "wrong": {"$sum": 1},
                        "last_error": {"$last": "$error_type"},
                        "last_skill": {"$last": "$skill"},
                    }
                },
                {"$sort": {"wrong": -1}},
                {"$limit": WEAK_WORD_LIMIT},
            ]
        )
    ]
    ids = [ObjectId(row["_id"]) for row in rows if ObjectId.is_valid(str(row["_id"]))]
    vocab_map = {str(v["_id"]): v async for v in db[VOCAB].find({"_id": {"$in": ids}})}
    words = []
    for row in rows:
        vocab = vocab_map.get(str(row["_id"]))
        if not vocab:
            continue
        words.append(
            {
                "vocabulary_id": str(row["_id"]),
                "word": vocab.get("word"),
                "meaning": vocab.get("meaning"),
                "wrong": int(row["wrong"]),
                "error_type": row.get("last_error"),
                "skill": row.get("last_skill"),
            }
        )
    return words


async def get_insights(user_id: str, tz_offset: int = 0) -> dict:
    now = datetime.now(timezone.utc)
    pairs, accuracy, weak_words = await asyncio.gather(
        _states_with_vocab(user_id),
        _skill_accuracy(user_id),
        _weak_words(user_id),
    )
    summary, forecast = _funnel_and_forecast(pairs, now, tz_offset)

    # Weakest skill: lowest accuracy among skills that have enough attempts.
    rated = [item for item in accuracy.values() if item["accuracy"] is not None and item["total"] >= 5]
    weakest = min(rated, key=lambda item: item["accuracy"])["skill"] if len(rated) >= 2 else None

    skills = [
        {**accuracy[skill], "avg_mastery": summary["avg_mastery"][skill]}
        for skill in SKILLS
    ]
    return {
        "funnel": summary["funnel"],
        "skills": skills,
        "weakest_skill": weakest,
        "weak_words": weak_words,
        "forecast": forecast,
    }
