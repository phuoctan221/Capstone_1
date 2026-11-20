from datetime import datetime, timezone
from hashlib import sha256
import random

from app.schemas.placement_schema import (
    PlacementQuestion,
    PlacementQuestionBatch
)

from app.services.placement_selector import (
    select_personalized_questions
)


# ==================== CONFIGURATION ====================

LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]

MAX_OVERLAP = 6

RECENT_TEST_LIMIT = 20


class PlacementRepository:

    def __init__(self, db):

        self.questions = db["placement_questions"]
        self.results = db["placement_results"]
        self.sessions = db["placement_sessions"]


    # ==================== NORMALIZE TEXT ====================

    def normalize(self, text):

        return " ".join(
            text.strip().casefold().split()
        )


    # ==================== SAVE QUESTIONS ====================

    async def save_questions(
        self,
        batch: PlacementQuestionBatch
    ):

        inserted_count = 0

        for question in batch.questions:

            data = question.model_dump()

            content = (
                question.level + ":" +
                question.question.strip().casefold()
            )

            question_id = sha256(
                content.encode("utf-8")
            ).hexdigest()

            data["created_at"] = datetime.now(
                timezone.utc
            )

            result = await self.questions.update_one(
                {"_id": question_id},
                {"$setOnInsert": data},
                upsert=True
            )

            if result.upserted_id is not None:

                inserted_count += 1

        return inserted_count


    # ==================== GET QUESTIONS BY LEVEL ====================

    async def get_questions_by_level(
        self,
        level: str,
        count: int = 5
    ):

        pipeline = [
            {"$match": {"level": level}},
            {"$sample": {"size": count}}
        ]

        questions = await self.questions.aggregate(
            pipeline
        ).to_list(length=count)

        return [
            PlacementQuestion.model_validate(question)
            for question in questions
        ]


    # ==================== GET QUESTION BANK ====================

    async def get_question_bank(self):

        cursor = self.questions.find(
            {},
            {"_id": 0}
        )

        documents = await cursor.to_list(
            length=None
        )

        questions = []

        for document in documents:

            try:

                question = PlacementQuestion.model_validate(
                    document
                )

                questions.append(
                    question.model_dump()
                )

            except ValueError:

                continue

        return questions


    # ==================== GET RECENT TESTS ====================

    async def get_recent_tests(self):

        cursor = self.sessions.find(
            {},
            {"questions.question": 1}
        ).sort(
            "expires_at", -1
        ).limit(RECENT_TEST_LIMIT)

        sessions = await cursor.to_list(
            length=RECENT_TEST_LIMIT
        )

        return [
            {
                self.normalize(item["question"])
                for item in session.get("questions", [])
                if "question" in item
            }
            for session in sessions
        ]


    # ==================== SHUFFLE OPTIONS ====================

    def shuffle_options(self, question):

        indexed_options = list(
            enumerate(question.options)
        )

        random.shuffle(indexed_options)

        new_options = [
            option
            for _, option in indexed_options
        ]

        new_correct_answer = next(
            index
            for index, (old_index, _) in
            enumerate(indexed_options)
            if old_index == question.correct_answer
        )

        return question.model_copy(
            update={
                "options": new_options,
                "correct_answer": new_correct_answer
            }
        )


    # ==================== CALCULATE PRIORITY ====================

    def calculate_priority(
        self,
        question,
        domains,
        goals
    ):

        priority = 0

        if self.normalize(question.domain) in domains:

            priority += 3

        if self.normalize(question.goal) in goals:

            priority += 2

        return priority


    # ==================== PERSONALIZED PLACEMENT TEST ====================

    async def get_placement_test(
        self,
        domains: list[str] | None = None,
        goals: list[str] | None = None
    ):

        domains = domains or []

        goals = goals or []

        # Lấy ngân hàng câu hỏi MongoDB

        question_bank = await self.get_question_bank()

        # Lấy 20 bài kiểm tra gần nhất

        recent_tests = await self.get_recent_tests()

        # Sử dụng thuật toán cá nhân hóa mới

        selected_questions = select_personalized_questions(
            questions=question_bank,
            domains=domains,
            goals=goals,
            recent_tests=recent_tests
        )

        # Chuyển đổi dữ liệu và xáo trộn đáp án

        questions = []

        for selected in selected_questions:

            question = PlacementQuestion.model_validate(
                selected
            )

            question = self.shuffle_options(
                question
            )

            questions.append(question)

        # Kiểm tra tổng số câu hỏi

        if len(questions) != 30:

            raise ValueError(
                "Placement test must contain 30 questions"
            )

        # Xáo trộn thứ tự câu hỏi

        random.shuffle(questions)

        return questions


    # ==================== SAVE RESULT ====================

    async def save_result(
        self,
        user_id: str,
        result: dict
    ):

        data = {
            **result,
            "user_id": user_id,
            "created_at": datetime.now(timezone.utc)
        }

        saved = await self.results.insert_one(data)

        return str(saved.inserted_id)


    # ==================== GET HISTORY ====================

    async def get_history(self, user_id: str):

        cursor = self.results.find(
            {"user_id": user_id}
        ).sort(
            "created_at", -1
        ).limit(20)

        results = await cursor.to_list(length=20)

        for result in results:

            result["_id"] = str(result["_id"])

        return results