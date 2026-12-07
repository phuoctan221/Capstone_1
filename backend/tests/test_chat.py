import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from tests.support import ApiTestCase  # noqa: I001 - must load first: it selects the test database

import httpx

from app.core.config import settings
from pydantic import ValidationError

from app.db import mongodb
from app.models.chat import ChatAction
from app.routers import chat_router
from app.services import ai_service, chat_service


class ChatTests(ApiTestCase):
    async def test_chat_requires_authentication(self):
        response = await self.client.post("/chat/messages", json={"message": "Hello"})
        self.assertEqual(response.status_code, 401)

    async def test_chat_validates_message_and_returns_ai_response(self):
        headers = await self.auth_headers()
        with patch.object(chat_router, "limit", AsyncMock()), patch(
            "app.services.chat_service.ai_service._call_ai",
            AsyncMock(return_value='{"message":"Bạn có thể dùng say khi tập trung vào nội dung lời nói.","suggestions":["Cho ví dụ"]}'),
        ) as call_ai:
            response = await self.client.post(
                "/chat/messages",
                json={
                    "message": "Phân biệt say và tell",
                    "context": {"page": "vocabulary"},
                    "history": [{"role": "user", "content": "Mình đang học từ vựng."}],
                },
                headers=headers,
            )
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertIn("say", body["message"])
        self.assertEqual(body["suggestions"], ["Cho ví dụ"])
        self.assertTrue(call_ai.await_args.kwargs["expect_json"])

    async def test_chat_unwraps_legacy_response_json_without_showing_response_label(self):
        headers = await self.auth_headers()
        with patch.object(chat_router, "limit", AsyncMock()), patch(
            "app.services.chat_service.ai_service._call_ai",
            AsyncMock(return_value='{"message":"Nội dung trả lời dành cho người học."}'),
        ):
            response = await self.client.post(
                "/chat/messages", json={"message": "Giải thích thì hiện tại"}, headers=headers
            )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["message"], "Nội dung trả lời dành cho người học.")

    async def test_chat_rejects_unknown_intent(self):
        headers = await self.auth_headers()
        response = await self.client.post(
            "/chat/messages",
            json={"message": "Giúp mình học", "context": {"page": "dashboard", "intent": "admin_action"}},
            headers=headers,
        )
        self.assertEqual(response.status_code, 422, response.text)

    async def test_study_plan_uses_database_snapshot_and_returns_internal_action(self):
        headers = await self.auth_headers()
        with patch.object(chat_router, "limit", AsyncMock()), patch(
            "app.services.chat_service.ai_service._call_ai",
            AsyncMock(return_value='{"message":"Hãy ôn trước các từ đến hạn.","suggestions":[]}'),
        ) as call_ai:
            response = await self.client.post(
                "/chat/messages",
                json={"message": "Hôm nay nên học gì?", "context": {"page": "dashboard", "intent": "study_plan"}},
                headers=headers,
            )
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual(body["actions"][0]["id"], "continue_lesson")
        self.assertTrue(body["actions"][0]["href"].startswith("/lessons/"))
        self.assertEqual(body["action_href"], body["actions"][0]["href"])  # legacy field mirrors the first action
        prompt = call_ai.await_args.args[0]
        self.assertIn("learning_snapshot", prompt)
        self.assertIn("daily_goal", prompt)

    async def test_chat_quota_falls_back_instead_of_429(self):
        headers = await self.auth_headers()
        with patch.object(chat_router, "limit", AsyncMock()), patch(
            "app.services.chat_service.ai_service._call_ai",
            AsyncMock(side_effect=ai_service.AIQuotaError("quota")),
        ):
            response = await self.client.post(
                "/chat/messages", json={"message": "Giúp mình học"}, headers=headers
            )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertTrue(response.json()["fallback"])

    async def test_chat_provider_failure_falls_back_without_leaking(self):
        headers = await self.auth_headers()
        with patch.object(chat_router, "limit", AsyncMock()), patch(
            "app.services.chat_service.ai_service._call_ai",
            AsyncMock(side_effect=ai_service.AIServiceError("provider token must stay private")),
        ):
            response = await self.client.post(
                "/chat/messages", json={"message": "Giúp mình học"}, headers=headers
            )
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertTrue(body["fallback"])
        self.assertIn("Trợ lý AI đang bận", body["message"])
        self.assertNotIn("token", body["message"].lower())


def _fake_httpx(post: AsyncMock) -> SimpleNamespace:
    """Stand-in for the httpx module inside ai_service only (the test client keeps the real one)."""
    client = MagicMock()
    client.post = post
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=False)
    return SimpleNamespace(
        AsyncClient=MagicMock(return_value=client),
        TimeoutException=httpx.TimeoutException,
        TransportError=httpx.TransportError,
    )


def _gemini(status: int, body: dict | str) -> httpx.Response:
    if isinstance(body, dict):
        return httpx.Response(status, json=body)
    return httpx.Response(status, text=body)


class GeminiFallbackTests(ApiTestCase):
    """Real _call_ai/_call_gemini with the HTTP layer mocked."""

    async def ask(self, headers: dict, gemini_response: httpx.Response):
        post = AsyncMock(return_value=gemini_response)
        with patch.object(chat_router, "limit", AsyncMock()), \
                patch.multiple(settings, GEMINI_API_KEY="AIzaTEST-secret-key-123456", CF_ACCOUNT_ID="", CF_API_TOKEN=""), \
                patch.object(ai_service, "httpx", _fake_httpx(post)), \
                patch.object(ai_service, "MAX_ATTEMPTS", 1), \
                self.assertLogs("uvicorn.error", level="WARNING") as logs:
            response = await self.client.post(
                "/chat/messages",
                json={"message": "Hôm nay nên học gì?", "context": {"page": "dashboard", "intent": "study_plan"}},
                headers=headers,
            )
        return response, post, "\n".join(logs.output)

    async def test_provider_errors_fall_back_with_an_action(self):
        cases = {
            "400 invalid key": _gemini(400, {"error": {"message": "API key not valid. Please pass a valid API key."}}),
            "404 model": _gemini(404, {"error": {"message": "models/gemini-x is not found"}}),
            "429 quota": _gemini(429, {"error": {"message": "You exceeded your current quota"}}),
            "200 empty": _gemini(200, {"candidates": []}),
            "200 safety": _gemini(200, {"candidates": [{"finishReason": "SAFETY", "content": {"parts": []}}]}),
        }
        headers = await self.auth_headers()
        for name, gemini_response in cases.items():
            with self.subTest(name):
                response, post, logs = await self.ask(headers, gemini_response)
                self.assertEqual(response.status_code, 200, response.text)
                body = response.json()
                self.assertTrue(body["fallback"])
                self.assertTrue(body["action_href"].startswith("/"))
                self.assertIn("Trợ lý AI đang bận", body["message"])
                self.assertIn("AI Coach fallback", logs)
                self.assertNotIn("AIzaTEST-secret-key-123456", logs)
                self.assertEqual(post.await_args.kwargs["headers"]["x-goog-api-key"], "AIzaTEST-secret-key-123456")
                self.assertNotIn("params", post.await_args.kwargs)

    async def test_valid_answer_is_not_a_fallback(self):
        headers = await self.auth_headers()
        answer = _gemini(200, {"candidates": [{"finishReason": "STOP", "content": {"parts": [
            {"text": "thinking...", "thought": True},
            {"text": '{"message":"Hãy ôn các từ đến hạn trước."}'},
        ]}}]})
        with patch.object(chat_router, "limit", AsyncMock()), \
                patch.multiple(settings, GEMINI_API_KEY="AIzaTEST-secret-key-123456", CF_ACCOUNT_ID="", CF_API_TOKEN=""), \
                patch.object(ai_service, "httpx", _fake_httpx(AsyncMock(return_value=answer))):
            response = await self.client.post("/chat/messages", json={"message": "Hôm nay nên học gì?"}, headers=headers)
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertFalse(body["fallback"])
        self.assertEqual(body["message"], "Hãy ôn các từ đến hạn trước.")


class ExtractTextTests(unittest.TestCase):
    def test_joins_answer_parts_and_skips_thoughts(self):
        data = {"candidates": [{"finishReason": "STOP", "content": {"parts": [
            {"text": "hidden", "thought": True}, {"text": "Hello "}, {"text": "world"},
        ]}}]}
        self.assertEqual(ai_service._extract_text(data), "Hello world")

    def test_rejects_blocked_truncated_and_empty(self):
        for data in (
            {"candidates": []},
            {"candidates": [{"finishReason": "SAFETY", "content": {"parts": [{"text": "x"}]}}]},
            {"candidates": [{"finishReason": "MAX_TOKENS", "content": {"parts": [{"text": '{"message": "cut'}]}}]},
            {"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": "x", "thought": True}]}}]},
        ):
            with self.subTest(data=data), self.assertRaises(ai_service.AIServiceError):
                ai_service._extract_text(data)

    def test_redact_secrets(self):
        with patch.multiple(settings, GEMINI_API_KEY="AIzaTEST-secret-key-123456", CF_API_TOKEN=""):
            text = ai_service.redact_secrets("GET https://x/models?key=AIzaTEST-secret-key-123456 failed")
        self.assertNotIn("AIzaTEST-secret-key-123456", text)


SNAPSHOT = {
    "level": "B1",
    "domains": ["general"],
    "placement_levels": {"general": "B1"},
    "due_count": 18,
    "next_lesson": {"id": "general-b1", "title": "General English - B1", "level": "B1", "domain": "general"},
}


def _ids(actions):
    return [action["id"] for action in actions]


class ActionSelectionTests(unittest.TestCase):
    def build(self, message, snapshot=SNAPSHOT, **kwargs):
        return chat_service.build_actions(message=message, intent="general_question", snapshot=snapshot,
                                          vocabulary=kwargs.pop("vocabulary", None), **kwargs)

    def test_level_up_for_b1_general_learner(self):
        actions = self.build("tôi muốn lên B2")
        self.assertEqual(_ids(actions), ["level_up_test"])
        self.assertEqual(actions[0]["href"], "/assessments/general/B2?skip=1&placement=1")
        self.assertEqual(actions[0]["label"], "Làm bài kiểm tra lên B2")

    def test_level_already_reached_offers_continue_lesson(self):
        snapshot = {**SNAPSHOT, "placement_levels": {"general": "B2"}}
        actions = self.build("tôi muốn lên B1", snapshot)
        self.assertNotIn("level_up_test", _ids(actions))
        self.assertIn("continue_lesson", _ids(actions))
        note = chat_service.fallback_message(snapshot, chat_service.level_request("tôi muốn lên B1", snapshot))
        self.assertIn("đã đạt", note)

    def test_review_due_depends_on_due_count(self):
        actions = self.build("hôm nay ôn tập")
        self.assertEqual(actions[0], {"id": "review_due", "label": "Ôn 18 từ đến hạn", "href": "/flashcards"})
        none_due = self.build("hôm nay ôn tập", {**SNAPSHOT, "due_count": 0})
        self.assertNotIn("review_due", _ids(none_due))
        self.assertEqual(_ids(none_due), ["continue_lesson"])

    def test_ai_actions_are_whitelisted(self):
        actions = self.build("Giải thích thì hiện tại", ai_actions=["hack", "review_due", "https://evil.test"])
        self.assertEqual(_ids(actions), ["review_due"])

    def test_examples_from_the_brief(self):
        cases = {
            "Học tiếp": ("continue_lesson", "/lessons/general-b1"),
            "Tôi hay sai chính tả": ("practice_skill", "/lessons/general-b1/practice/spelling"),
            "Muốn luyện nói": ("speaking", "/speaking"),
            "Muốn đổi lĩnh vực": ("learning_settings", "/settings/learning"),
            "toi muon len b2": ("level_up_test", "/assessments/general/B2?skip=1&placement=1"),
        }
        for message, (action_id, href) in cases.items():
            with self.subTest(message):
                actions = self.build(message)
                self.assertEqual((actions[0]["id"], actions[0]["href"]), (action_id, href))
        lookup = self.build("Nghĩa của từ deployment?", vocabulary={"word": "deployment"})
        self.assertEqual(lookup[0]["href"], "/vocabulary?search=deployment")

    def test_at_most_three_buttons_keywords_first(self):
        actions = self.build("ôn tập, học tiếp, luyện nói rồi xem tiến độ", ai_actions=["story_game"])
        self.assertEqual(_ids(actions), ["review_due", "continue_lesson", "speaking"])

    def test_href_must_be_internal(self):
        for href in ("https://evil.test", "//evil.test", "/a//b", "javascript:alert(1)", "/x y"):
            with self.subTest(href), self.assertRaises(ValidationError):
                ChatAction(id="x", label="x", href=href)
        self.assertEqual(ChatAction(id="x", label="x", href="/flashcards").href, "/flashcards")


class ChatActionApiTests(ApiTestCase):
    async def test_level_up_button_from_real_profile(self):
        headers = await self.auth_headers()
        await mongodb.get_database().users.update_one(
            {"email": self.email},
            {"$set": {"interests": ["general"], "placement_levels": {"general": "B1"}, "learning_level": "B1"}},
        )
        with patch.object(chat_router, "limit", AsyncMock()), patch(
            "app.services.chat_service.ai_service._call_ai",
            AsyncMock(return_value='{"message":"Bạn có thể làm bài kiểm tra vượt cấp.","actions":["level_up_test"]}'),
        ) as call_ai:
            response = await self.client.post("/chat/messages", json={"message": "tôi muốn lên B2"}, headers=headers)
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertFalse(body["fallback"])
        self.assertEqual(body["actions"][0]["href"], "/assessments/general/B2?skip=1&placement=1")
        prompt = call_ai.await_args.args[0]
        self.assertIn("level_up_test", prompt)
        self.assertNotIn('"suggestions"', prompt)

    async def test_ai_hack_id_and_ai_failure(self):
        headers = await self.auth_headers()
        snapshot = AsyncMock(return_value=dict(SNAPSHOT))
        with patch.object(chat_router, "limit", AsyncMock()), \
                patch.object(chat_service, "get_learning_snapshot", snapshot), \
                patch("app.services.chat_service.ai_service._call_ai",
                      AsyncMock(return_value='{"message":"Ôn trước nhé.","actions":["hack","review_due"]}')):
            response = await self.client.post("/chat/messages", json={"message": "Giải thích thì hiện tại"}, headers=headers)
        self.assertEqual(_ids(response.json()["actions"]), ["review_due"])

        with patch.object(chat_router, "limit", AsyncMock()), \
                patch.object(chat_service, "get_learning_snapshot", snapshot), \
                patch("app.services.chat_service.ai_service._call_ai",
                      AsyncMock(side_effect=ai_service.AIServiceError("Gemini HTTP 404"))):
            response = await self.client.post("/chat/messages", json={"message": "hôm nay ôn tập"}, headers=headers)
        body = response.json()
        self.assertEqual(response.status_code, 200, response.text)
        self.assertTrue(body["fallback"])
        self.assertEqual(body["actions"][0]["id"], "review_due")
        self.assertIn("18 từ đến hạn", body["message"])
