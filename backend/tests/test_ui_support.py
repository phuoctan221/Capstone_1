"""Backend touchpoints added for the UI redesign (Phase 5).

All additions are backward compatible: new response fields, new read-only
endpoints, a session hint endpoint and the AUTO_FSRS_FROM_EXERCISE flag (off by
default). Mastery/FSRS formulas are unchanged.
"""
import unittest
from unittest.mock import patch

from app.core.config import settings
from app.db import mongodb
from app.services.exercise_fsrs import AGAIN, EASY, GOOD, HARD, rating_from_exercise
from tests.support import ApiTestCase


class ExerciseFsrsMappingTests(unittest.TestCase):
    """12 combinations: correct × hint × time (≤4 s, 4–15 s, >15 s)."""

    CASES = [
        # correct, hint, ms, expected
        (True, False, 3000, EASY),
        (True, False, 9000, GOOD),
        (True, False, 20000, HARD),
        (True, True, 3000, HARD),
        (True, True, 9000, HARD),
        (True, True, 20000, HARD),
        (False, False, 3000, AGAIN),
        (False, False, 9000, AGAIN),
        (False, False, 20000, AGAIN),
        (False, True, 3000, AGAIN),
        (False, True, 9000, AGAIN),
        (False, True, 20000, AGAIN),
    ]

    def test_mapping_table(self):
        for correct, hint, ms, expected in self.CASES:
            with self.subTest(correct=correct, hint=hint, ms=ms):
                self.assertEqual(rating_from_exercise(correct, hint, ms), expected)

    def test_boundaries_and_skip(self):
        self.assertEqual(rating_from_exercise(True, False, 4000), EASY)
        self.assertEqual(rating_from_exercise(True, False, 15000), GOOD)
        self.assertEqual(rating_from_exercise(True, False, 15001), HARD)
        self.assertEqual(rating_from_exercise(True, False, 0), GOOD)  # unknown time
        self.assertEqual(rating_from_exercise(True, False, 2000, skipped=True), AGAIN)


class UiSupportApiTests(ApiTestCase):
    async def start_session(self, headers, skills=("meaning", "spelling", "context"), count=6):
        response = await self.client.post(
            "/learning/sessions",
            json={"lesson_id": "general-a1", "skills": list(skills), "count": count},
            headers=headers,
        )
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def vocab_for(self, exercise):
        return next(doc for doc in self.vocab if str(doc["_id"]) == exercise["vocabulary_id"])

    def right_answer(self, exercise):
        vocab = self.vocab_for(exercise)
        return vocab["meaning"] if exercise["skill"] == "meaning" else vocab["word"]

    async def answer(self, headers, session, exercise, *, answer=None, attempt_id=None, **extra):
        response = await self.client.post(
            f"/learning/sessions/{session['session_id']}/answers",
            json={
                "exercise_item_id": exercise["exercise_item_id"],
                "answer": self.right_answer(exercise) if answer is None else answer,
                "attempt_id": attempt_id or f"a-{exercise['exercise_item_id']}",
                **extra,
            },
            headers=headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    # --- answer feedback fields -------------------------------------------------

    async def test_answer_returns_feedback_fields_without_touching_fsrs(self):
        headers = await self.auth_headers()
        session = await self.start_session(headers, skills=("spelling",), count=1)
        exercise = session["exercises"][0]
        result = await self.answer(headers, session, exercise, response_time_ms=3000)

        self.assertEqual(result["score_before"], 0)
        self.assertEqual(result["score_after"], 12)  # existing rule: +10, fast +2
        self.assertIn("next_review_at", result)
        self.assertFalse(result["next_review_scheduled"])
        self.assertIsNone(result["fsrs_rating"])

        db = mongodb.get_database()
        self.assertEqual(await db.fsrs_review_logs.count_documents({}), 0)
        state = await db.user_word_states.find_one({"vocabulary_id": exercise["vocabulary_id"]})
        self.assertEqual(state["review_count"], 0)

    async def test_auto_fsrs_flag_schedules_in_the_same_write_and_stays_idempotent(self):
        headers = await self.auth_headers()
        session = await self.start_session(headers, skills=("spelling",), count=1)
        exercise = session["exercises"][0]
        with patch.object(settings, "AUTO_FSRS_FROM_EXERCISE", True):
            first = await self.answer(headers, session, exercise, attempt_id="auto-1", response_time_ms=3000)
            again = await self.answer(headers, session, exercise, attempt_id="auto-1", response_time_ms=3000)
        self.assertTrue(first["next_review_scheduled"])
        self.assertEqual(first["fsrs_rating"], EASY)
        self.assertEqual(again["attempt_id"], "auto-1")

        db = mongodb.get_database()
        logs = [doc async for doc in db.fsrs_review_logs.find({})]
        self.assertEqual(len(logs), 1)
        self.assertEqual(logs[0]["review_id"], "exercise:auto-1")
        state = await db.user_word_states.find_one({"vocabulary_id": exercise["vocabulary_id"]})
        self.assertEqual(state["review_count"], 1)

    # --- question display fields never leak the answer -----------------------

    async def test_question_display_fields(self):
        headers = await self.auth_headers()
        session = await self.start_session(headers)
        for exercise in session["exercises"]:
            vocab = self.vocab_for(exercise)
            self.assertNotIn("correct_answer", exercise)
            if exercise["skill"] == "meaning":
                self.assertEqual(exercise["word"], vocab["word"])
            else:
                self.assertNotIn("word", exercise)
                self.assertNotIn("phonetic", exercise)
                self.assertEqual(exercise["meaning"], vocab["meaning"])

    # --- hints -----------------------------------------------------------------

    async def test_meaning_hint_removes_a_wrong_option_and_marks_hint_used(self):
        headers = await self.auth_headers()
        session = await self.start_session(headers, skills=("meaning",), count=1)
        exercise = session["exercises"][0]
        response = await self.client.post(
            f"/learning/sessions/{session['session_id']}/hint",
            json={"exercise_item_id": exercise["exercise_item_id"]},
            headers=headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        hint = response.json()
        self.assertEqual(hint["type"], "remove_option")
        self.assertIn(hint["removed_option"], exercise["options"])
        self.assertNotEqual(hint["removed_option"], self.vocab_for(exercise)["meaning"])

        # Client claims no hint; the server still grades it as hinted (+5, not +10).
        result = await self.answer(headers, session, exercise, hint_used=False)
        self.assertTrue(result["hint_used"])
        self.assertEqual(result["score_after"], 5)

        late = await self.client.post(
            f"/learning/sessions/{session['session_id']}/hint",
            json={"exercise_item_id": exercise["exercise_item_id"]},
            headers=headers,
        )
        self.assertEqual(late.status_code, 400)

    async def test_spelling_hint_reveals_first_letter_and_length(self):
        headers = await self.auth_headers()
        session = await self.start_session(headers, skills=("spelling",), count=1)
        exercise = session["exercises"][0]
        response = await self.client.post(
            f"/learning/sessions/{session['session_id']}/hint",
            json={"exercise_item_id": exercise["exercise_item_id"]},
            headers=headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        word = self.vocab_for(exercise)["word"]
        self.assertEqual(response.json()["first_letter"], word[0])
        self.assertEqual(response.json()["length"], len(word))

    # --- read-only learner views ----------------------------------------------

    async def test_word_state_forecast_attention_and_history(self):
        headers = await self.auth_headers()
        session = await self.start_session(headers, skills=("spelling",), count=2)
        right, wrong = session["exercises"][:2]
        await self.answer(headers, session, right)
        await self.answer(headers, session, wrong, answer="zzz")

        missing = await self.client.get("/learning/words/000000000000000000000000", headers=headers)
        self.assertEqual(missing.status_code, 404)

        detail = await self.client.get(f"/learning/words/{right['vocabulary_id']}", headers=headers)
        self.assertEqual(detail.status_code, 200, detail.text)
        body = detail.json()
        self.assertEqual(body["vocabulary"]["id"], right["vocabulary_id"])
        self.assertEqual(body["state"]["attempts"], 1)
        self.assertIn(body["state"]["status"], {"due", "learning"})
        self.assertIn("retrievability", body["state"]["fsrs"])

        forecast = (await self.client.get("/learning/forecast?days=7", headers=headers)).json()
        self.assertEqual(len(forecast["days"]), 7)
        self.assertGreaterEqual(forecast["days"][0]["count"], 1)

        # The wrong word has spelling 0 but was answered -> not "studied" (mastery 0, no review);
        # the right word has spelling 10 (< 40) -> needs attention.
        attention = (await self.client.get("/learning/attention", headers=headers)).json()
        self.assertIn(right["vocabulary_id"], [item["vocabulary_id"] for item in attention["items"]])

        history = (await self.client.get("/progress/history?type=answer&result=wrong", headers=headers)).json()
        self.assertEqual(history["total"], 1)
        row = history["items"][0]
        self.assertFalse(row["is_correct"])
        self.assertEqual(row["word"], self.vocab_for(wrong)["word"])
        self.assertEqual(row["error_type"], "spelling_error")
        self.assertEqual(row["xp_gained"], 2)

        legacy = (await self.client.get("/progress/history", headers=headers)).json()
        self.assertEqual(len(legacy["items"]), 2)
        self.assertIn("word", legacy["items"][0])

        timeline = (await self.client.get("/progress/timeline?days=30", headers=headers)).json()
        self.assertEqual(len(timeline["days"]), 30)
        self.assertEqual(timeline["days"][-1]["answers"], 2)
        self.assertEqual(timeline["days"][-1]["skills"]["spelling"]["attempts"], 2)

    async def test_due_cards_include_interval_preview(self):
        headers = await self.auth_headers()
        session = await self.start_session(headers, skills=("spelling",), count=1)
        await self.answer(headers, session, session["exercises"][0])
        cards = (await self.client.get("/learning/due", headers=headers)).json()
        self.assertEqual(len(cards), 1)
        self.assertEqual(set(cards[0]["intervals"].keys()), {"1", "2", "3", "4"})
        self.assertLessEqual(cards[0]["intervals"]["1"], cards[0]["intervals"]["4"])

    async def test_catalog_status_filter_state_facets_sort_and_literal_search(self):
        headers = await self.auth_headers()
        session = await self.start_session(headers, skills=("spelling",), count=1)
        studied = session["exercises"][0]["vocabulary_id"]
        await self.answer(headers, session, session["exercises"][0])

        new = (await self.client.get("/vocabulary?status=new&page_size=100", headers=headers)).json()
        self.assertNotIn(studied, [item["id"] for item in new["items"]])
        self.assertEqual(new["total"], len(self.vocab) - 1)

        due = (await self.client.get("/vocabulary?status=due&with_state=true", headers=headers)).json()
        self.assertEqual([item["id"] for item in due["items"]], [studied])
        self.assertEqual(due["items"][0]["user_state"]["status"], "due")

        faceted = (await self.client.get("/vocabulary?with_facets=true&sort=az", headers=headers)).json()
        self.assertEqual(faceted["facets"]["domains"], {"general": 6, "technology": 2, "business": 2})
        words = [item["word"] for item in faceted["items"]]
        self.assertEqual(words, sorted(words))

        for term in ("(", "a.*", "[x"):
            response = await self.client.get("/vocabulary", params={"search": term}, headers=headers)
            self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual((await self.client.get("/vocabulary", params={"search": "a.*"}, headers=headers)).json()["total"], 0)

    async def test_me_includes_level(self):
        headers = await self.auth_headers()
        me = (await self.client.get("/auth/me", headers=headers)).json()
        self.assertEqual(me["level"], 1)

    # --- admin ------------------------------------------------------------------

    async def test_admin_activity_users_and_vocabulary_enrichments(self):
        learner = await self.auth_headers("learner@example.com")
        session = await self.start_session(learner, skills=("spelling",), count=1)
        await self.answer(learner, session, session["exercises"][0])
        admin = await self.make_admin("boss@example.com")

        activity = (await self.client.get("/admin/activity?days=7", headers=admin)).json()
        self.assertEqual(len(activity["days"]), 7)
        self.assertEqual(activity["today"]["answers"], 1)
        self.assertEqual(activity["today"]["active_users"], 1)

        users = (await self.client.get("/admin/users", headers=admin)).json()
        by_email = {item["email"]: item for item in users["items"]}
        self.assertEqual(by_email["learner@example.com"]["words_studied"], 1)

        await mongodb.get_database().users.update_one({"_id": "learner@example.com"}, {"$set": {"is_active": False}})
        locked = (await self.client.get("/admin/users?status=locked", headers=admin)).json()
        self.assertEqual([item["email"] for item in locked["items"]], ["learner@example.com"])

        vocab = (await self.client.get("/admin/vocabularies?sort=az", headers=admin)).json()
        self.assertTrue(all("exercise_skills" in item for item in vocab["items"]))

        lookup = await self.client.post("/admin/vocabularies/lookup", json={"words": ["Apple", "nope"]}, headers=admin)
        self.assertEqual(lookup.status_code, 200, lookup.text)
        self.assertEqual(lookup.json()["existing"], ["apple"])

    # --- review sessions ----------------------------------------------------------

    async def test_review_session_over_words_and_exact_items(self):
        headers = await self.auth_headers()
        lesson = await self.start_session(headers, count=6)
        words = list(dict.fromkeys(item["vocabulary_id"] for item in lesson["exercises"]))[:3]

        review = await self.client.post("/learning/sessions", json={"vocabulary_ids": words}, headers=headers)
        self.assertEqual(review.status_code, 201, review.text)
        body = review.json()
        self.assertEqual(body["kind"], "review")
        self.assertEqual([item["vocabulary_id"] for item in body["exercises"]], words)

        for exercise in body["exercises"]:
            await self.answer(headers, body, exercise, attempt_id=f"r-{exercise['exercise_item_id']}")
        finished = await self.client.post(f"/learning/sessions/{body['session_id']}/finish", headers=headers)
        self.assertEqual(finished.status_code, 200, finished.text)
        self.assertFalse(finished.json()["lesson_completed"])

        retry_ids = [lesson["exercises"][0]["exercise_item_id"]]
        retry = await self.client.post("/learning/sessions", json={"exercise_item_ids": retry_ids}, headers=headers)
        self.assertEqual(retry.status_code, 201, retry.text)
        self.assertEqual([item["exercise_item_id"] for item in retry.json()["exercises"]], retry_ids)

        history = (
            await self.client.get(
                "/progress/history", params={"type": "answer", "session_id": body["session_id"]}, headers=headers
            )
        ).json()
        self.assertEqual(history["total"], len(words))

        empty = await self.client.post("/learning/sessions", json={"skills": ["meaning"]}, headers=headers)
        self.assertEqual(empty.status_code, 400)

    async def test_admin_views_require_admin(self):
        learner = await self.auth_headers()
        for path in ("/admin/activity", "/admin/users"):
            self.assertEqual((await self.client.get(path, headers=learner)).status_code, 403)
        self.assertEqual(
            (await self.client.post("/admin/vocabularies/lookup", json={"words": []}, headers=learner)).status_code,
            403,
        )
