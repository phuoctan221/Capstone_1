import unittest
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock, patch

from app.services import match_service


class Rows:
    def __init__(self, rows):
        self.rows = rows

    async def __aiter__(self):
        for row in self.rows:
            yield row


class MatchWordsTests(unittest.IsolatedAsyncioTestCase):
    async def test_returns_only_learned_words_with_selection_signals(self):
        learned = {"review_count": 2, "mastery": {"meaning": 90}, "fsrs": {"due_at": datetime(2026, 1, 2)}}
        pairs = [(learned, {"_id": "a", "word": "ticket", "meaning": "vé"}),
                 ({"review_count": 0, "mastery": {}}, {"_id": "b", "word": "new", "meaning": "mới"})]
        collection = MagicMock()
        collection.aggregate.return_value = Rows([{"_id": "a", "wrong": 3}])
        database = MagicMock()
        database.__getitem__.return_value = collection
        with patch.object(match_service, "_states_with_vocab", AsyncMock(return_value=pairs)), \
                patch.object(match_service, "get_database", return_value=database):
            words = await match_service.match_words("me")
        self.assertEqual([word["id"] for word in words], ["a"])
        self.assertEqual(words[0]["wrong"], 3)
        self.assertEqual(words[0]["mastery"], 30.0)
        self.assertEqual(words[0]["due_at"], "2026-01-02T00:00:00+00:00")
        self.assertEqual(collection.aggregate.call_args.args[0][0]["$match"]["user_id"], "me")
