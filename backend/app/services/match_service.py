"""Word pool for the matching game. Read-only: never changes FSRS or mastery."""
from datetime import datetime, timezone

from app.db.mongodb import get_database
from app.services.mastery_service import SKILLS
from app.services.progress_service import ATTEMPTS, _is_engaged, _states_with_vocab


async def match_words(user_id: str) -> list[dict]:
    """Learned words with the signals the game uses to pick each round."""
    pairs = await _states_with_vocab(user_id)
    rows = get_database()[ATTEMPTS].aggregate(
        [
            {"$match": {"user_id": user_id, "is_correct": False, "vocabulary_id": {"$ne": None}}},
            {"$group": {"_id": "$vocabulary_id", "wrong": {"$sum": 1}}},
        ]
    )
    wrong = {str(row["_id"]): int(row["wrong"]) async for row in rows}

    words = {}
    for state, vocab in pairs:
        if not _is_engaged(state):
            continue
        word_id = str(vocab["_id"])
        mastery = state.get("mastery") or {}
        due_at = (state.get("fsrs") or {}).get("due_at")
        if due_at and not due_at.tzinfo:
            due_at = due_at.replace(tzinfo=timezone.utc)
        words[word_id] = {
            "id": word_id,
            "word": vocab.get("word", ""),
            "meaning": vocab.get("meaning", ""),
            "due_at": due_at.astimezone(timezone.utc).isoformat() if due_at else None,
            "wrong": wrong.get(word_id, 0),
            "mastery": round(sum(float(mastery.get(skill, 0) or 0) for skill in SKILLS) / len(SKILLS), 1),
        }
    return list(words.values())
