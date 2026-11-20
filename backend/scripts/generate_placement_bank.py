import asyncio
import argparse
import random

from collections import Counter
from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings

from app.schemas.placement_schema import (
    PlacementQuestion,
    PlacementQuestionBatch
)

from app.repositories.placement_repository import (
    PlacementRepository
)


LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]

QUESTIONS_PER_DOMAIN_LEVEL = 100


# Chuẩn hóa dữ liệu
def normalize(value):

    if not isinstance(value, str):
        return ""

    return " ".join(value.strip().casefold().split())


# Tạo câu hỏi từ một từ vựng
def create_question(vocab, vocabulary_pool):

    word = vocab["word"].strip()
    meaning = vocab["meaning"].strip()

    level = vocab["level"]
    domain = vocab["domain"]

    part_of_speech = normalize(
        vocab.get("part_of_speech")
    )

    distractors = []

    used_meanings = {normalize(meaning)}

    candidates = [
        item for item in vocabulary_pool
        if item["level"] == level
        and normalize(item["word"]) != normalize(word)
    ]

    random.shuffle(candidates)

    # Ưu tiên đáp án nhiễu cùng loại từ và ngành
    candidates.sort(
        key=lambda item: (
            normalize(item.get("part_of_speech"))
            != part_of_speech,
            item["domain"] != domain
        )
    )

    synonyms = {
        normalize(item)
        for item in (vocab.get("synonyms") or [])
        if isinstance(item, str)
    }

    for candidate in candidates:

        if normalize(candidate["word"]) in synonyms:
            continue

        wrong_meaning = candidate["meaning"].strip()

        key = normalize(wrong_meaning)

        if key in used_meanings:
            continue

        if key in normalize(meaning):
            continue

        if normalize(meaning) in key:
            continue

        distractors.append(wrong_meaning)

        used_meanings.add(key)

        if len(distractors) == 3:
            break

    if len(distractors) < 3:
        return None

    # Xáo trộn 4 đáp án
    options = [meaning] + distractors

    random.shuffle(options)

    correct_answer = options.index(meaning)

    # Xác định mục tiêu dựa trên topic
    topic = normalize(vocab.get("topic"))

    goal_mapping = {
        "travel": "travel",
        "tourism": "travel",
        "communication": "communication",
        "daily_life": "communication",
        "work": "work",
        "office": "work",
        "education": "study"
    }

    goal = goal_mapping.get(topic, "general")

    return PlacementQuestion(
        level=level,
        question=f'What does "{word}" mean?',
        options=options,
        correct_answer=correct_answer,
        explanation=f'Từ "{word}" có nghĩa là "{meaning}".',
        domain=domain,
        goal=goal,
        source="database"
    )


# Tạo ngân hàng câu hỏi
async def main(apply=False):

    client = AsyncIOMotorClient(
        settings.MONGO_URI,
        serverSelectionTimeoutMS=10000
    )

    try:

        await client.admin.command("ping")

        db = client[settings.MONGO_DB_NAME]

        repository = PlacementRepository(db)

        print("MongoDB connected")
        print("Database:", db.name)

        # Lấy các ngành đang hoạt động
        domain_documents = await db["domains"].find(
            {"active": True},
            {"_id": 1}
        ).to_list(length=None)

        domains = [
            item["_id"]
            for item in domain_documents
        ]

        print("Domains:", domains)

        # Đọc từ vựng trong MongoDB
        documents = await db["vocabularies"].find(
            {
                "level": {"$in": LEVELS},
                "domain": {"$in": domains}
            },
            {
                "word": 1,
                "meaning": 1,
                "level": 1,
                "domain": 1,
                "topic": 1,
                "part_of_speech": 1,
                "synonyms": 1
            }
        ).to_list(length=None)

        # Loại bỏ dữ liệu không hợp lệ
        vocabulary_pool = [
            item for item in documents
            if normalize(item.get("word"))
            and normalize(item.get("meaning"))
        ]

        print(
            "Valid vocabularies:",
            len(vocabulary_pool)
        )

        questions = []

        used_words = set()

        # Tạo câu hỏi theo từng ngành và cấp độ
        for domain in domains:

            for level in LEVELS:

                candidates = [
                    item for item in vocabulary_pool
                    if item["domain"] == domain
                    and item["level"] == level
                ]

                random.shuffle(candidates)

                generated = 0

                for vocab in candidates:

                    word_key = normalize(vocab["word"])

                    if word_key in used_words:
                        continue

                    question = create_question(
                        vocab,
                        vocabulary_pool
                    )

                    if question is None:
                        continue

                    questions.append(question)

                    used_words.add(word_key)

                    generated += 1

                    if generated >= QUESTIONS_PER_DOMAIN_LEVEL:
                        break

                print(
                    f"{domain} - {level}: "
                    f"{generated} questions"
                )

        # Thống kê câu hỏi
        print("\n========== SUMMARY ==========")

        level_counts = Counter(
            question.level
            for question in questions
        )

        for level in LEVELS:

            print(
                f"{level}: {level_counts[level]} questions"
            )

        print("Generated questions:", len(questions))

        # Chế độ kiểm tra, không ghi database
        if not apply:

            print("\nDry run completed.")
            print("No database changes.")

            return

        # Lưu theo từng nhóm 100 câu hỏi
        inserted = 0

        for index in range(0, len(questions), 100):

            batch = PlacementQuestionBatch(
                questions=questions[index:index + 100]
            )

            inserted += await repository.save_questions(
                batch
            )

        total = await db[
            "placement_questions"
        ].count_documents({})

        print("New questions inserted:", inserted)

        print("Total placement questions:", total)

        print("Completed successfully!")

    finally:

        client.close()


if __name__ == "__main__":

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--apply",
        action="store_true"
    )

    args = parser.parse_args()

    asyncio.run(main(apply=args.apply))
