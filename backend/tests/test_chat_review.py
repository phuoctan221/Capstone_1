import unittest
from unittest.mock import AsyncMock, patch

from app.services import chat_service


class ReviewGuidanceTests(unittest.IsolatedAsyncioTestCase):
    async def ask(self, message, due=4, intent="general_question"):
        with patch.object(chat_service, "get_learning_snapshot", AsyncMock(return_value={"due_count": due})), \
                patch.object(chat_service.ai_service, "_call_ai", AsyncMock(return_value='{"message":"AI"}')) as ai:
            result = await chat_service.answer_message(message=message, history=[], user={"id": "u"}, page="dashboard", intent=intent)
        return result, ai

    async def test_review_questions_only_point_to_fsrs(self):
        for message in ["Ôn tập", "Hôm nay có từ nào đến hạn?", "cho mình ôn lại các từ", "Từ cần ôn là gì", "on tap tu vung", "mở flashcard"]:
            result, ai = await self.ask(message)
            self.assertEqual(result["action_href"], "/flashcards", message)
            self.assertIn("FSRS", result["message"])
            ai.assert_not_awaited()

    async def test_no_due_words(self):
        result, ai = await self.ask("Ôn tập", due=0)
        self.assertIn("chưa có từ nào đến hạn", result["message"])
        ai.assert_not_awaited()

    async def test_other_questions_still_use_ai(self):
        for message in ["Ôn tập thì hiện tại đơn giúp mình", "Phân biệt say và tell", "Cảm ơn bạn"]:
            result, ai = await self.ask(message)
            self.assertEqual(result["message"], "AI", message)
        _, ai = await self.ask("Sửa câu: I review flashcards yesterday", intent="sentence_correction")
        ai.assert_awaited_once()

    async def test_today_question_links_to_current_unit(self):
        lesson = {"topic": "general", "word_count": 30, "unlocked": True, "recommended": True, "review_only": False,
                  "order": 1, "completed": False, "assessment_required": False, "title": "General - A1",
                  "slug": "general-a1", "next_unit": 2, "unit_count": 2, "next_unit_word_count": 15}
        with patch.object(chat_service.daily_service, "_interest_domains", return_value=["general"]), \
                patch.object(chat_service.lesson_service, "list_lessons", AsyncMock(return_value=[lesson])):
            result, ai = await self.ask("Hôm nay nên học gì?", intent="study_plan")
        self.assertEqual(result["action_href"], "/lessons/general-a1?unit=2")
        self.assertIn("4 từ đến hạn", result["message"])
        ai.assert_not_awaited()
