import argparse
import asyncio
import hashlib
import sys
from pathlib import Path

from pymongo import MongoClient


# ==================== PROJECT PATH ====================

BACKEND_DIR = Path(__file__).resolve().parents[1]

sys.path.insert(0, str(BACKEND_DIR))


# ==================== IMPORT ====================

from app.core.config import settings

from app.core.placement_catalog import (
    PLACEMENT_DOMAINS,
    PLACEMENT_GOALS
)


# ==================== CONFIGURATION ====================

LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]

COLLECTION_NAME = "placement_questions"

DEFAULT_MINIMUM = 10

MAX_BATCH_SIZE = 5


# ==================== NORMALIZE TEXT ====================

def normalize_text(text):
    return " ".join(str(text).casefold().split())


# ==================== QUESTION ID ====================

def create_question_id(level, question):

    content = f"{level}:{normalize_text(question)}"

    return hashlib.sha256(
        content.encode("utf-8")
    ).hexdigest()


# ==================== NORMALIZE CATALOG ID ====================

def normalize_catalog_id(value, catalog):

    value = normalize_text(value)

    for item in catalog:

        names = [
            item["id"],
            item["name"],
            item["name_en"]
        ]

        if value in [
            normalize_text(name) for name in names
        ]:
            return item["id"]

    return "general"


# ==================== CHECK EXISTING QUESTIONS ====================

def get_existing_questions(collection):

    documents = collection.find(
        {},
        {"question": 1}
    )

    return {
        normalize_text(item["question"])
        for item in documents
        if item.get("question")
    }


# ==================== GENERATE QUESTION BANK ====================

async def generate_bank(args):

    client = MongoClient(settings.MONGO_URI)

    try:

        db = client[settings.MONGO_DB_NAME]

        collection = db[COLLECTION_NAME]

        total_before = collection.count_documents({})

        print("=" * 60)
        print("SMARTVOCAB AI - PERSONALIZED QUESTION BANK")
        print("=" * 60)

        print("Total questions:", total_before)
        print("Type:", args.kind)
        print("Target:", args.target)
        print("Level:", args.level)

        # Select catalog

        if args.kind == "domain":
            catalog = PLACEMENT_DOMAINS
        else:
            catalog = PLACEMENT_GOALS

        valid_ids = {
            item["id"] for item in catalog
        }

        if args.target not in valid_ids:

            print("Invalid target:", args.target)
            return

        # Count existing questions

        query = {
            "level": args.level,
            args.kind: args.target
        }

        current_count = collection.count_documents(query)

        missing_count = max(
            0,
            args.minimum - current_count
        )

        generate_count = min(
            missing_count,
            MAX_BATCH_SIZE
        )

        print("Existing questions:", current_count)
        print("Minimum required:", args.minimum)
        print("Missing questions:", missing_count)
        print("Questions to generate:", generate_count)

        if generate_count == 0:

            print("Question bank already has enough questions.")
            return

        # Dry run

        if not args.apply:

            print("-" * 60)
            print("DRY RUN MODE")
            print("No Gemini API request.")
            print("No MongoDB changes.")
            return

        # Import AI service only when needed

        from app.services.placement_service import (
            generate_personalized_questions
        )

        existing_questions = get_existing_questions(
            collection
        )

        # Prepare personalized preferences

        if args.kind == "domain":

            domains = [args.target]
            goals = ["general"]

        else:

            domains = ["general"]
            goals = [args.target]

        print("-" * 60)
        print("Generating questions with Gemini AI...")

        # Generate AI questions

        questions = await generate_personalized_questions(
            level=args.level,
            domains=domains,
            goals=goals,
            count=generate_count
        )

        saved_count = 0
        duplicate_count = 0
        invalid_count = 0

        # Validate and save questions

        for question in questions:

            if hasattr(question, "model_dump"):
                data = question.model_dump()
            else:
                data = dict(question)

            question_text = normalize_text(
                data.get("question", "")
            )

            options = data.get("options", [])

            correct_answer = data.get("correct_answer")

            domain = normalize_catalog_id(
                data.get("domain", "general"),
                PLACEMENT_DOMAINS
            )

            goal = normalize_catalog_id(
                data.get("goal", "general"),
                PLACEMENT_GOALS
            )

            # Validate question structure

            if (
                not question_text
                or data.get("level") != args.level
                or len(options) != 4
                or len({
                    normalize_text(option)
                    for option in options
                }) != 4
                or any(
                    not normalize_text(option)
                    for option in options
                )
                or not isinstance(correct_answer, int)
                or correct_answer not in range(4)
                or not data.get("explanation")
            ):

                invalid_count += 1
                continue

            # Validate personalized target

            if (
                args.kind == "domain"
                and domain != args.target
            ):

                invalid_count += 1
                continue

            if (
                args.kind == "goal"
                and goal != args.target
            ):

                invalid_count += 1
                continue

            # Check duplicate questions

            if question_text in existing_questions:

                duplicate_count += 1
                continue

            data["domain"] = domain
            data["goal"] = goal
            data["source"] = "ai"

            data["_id"] = create_question_id(
                args.level,
                data["question"]
            )

            # Save new questions without overwriting

            result = collection.update_one(
                {"_id": data["_id"]},
                {"$setOnInsert": data},
                upsert=True
            )

            if result.upserted_id is not None:

                saved_count += 1
                existing_questions.add(question_text)

                print("Saved:", data["question"])

            else:

                duplicate_count += 1

        # Display summary

        total_after = collection.count_documents({})

        print("=" * 60)
        print("GENERATION COMPLETED")
        print("=" * 60)

        print("Requested questions:", generate_count)
        print("Saved questions:", saved_count)
        print("Duplicate questions:", duplicate_count)
        print("Invalid questions:", invalid_count)

        print("Total before:", total_before)
        print("Total after:", total_after)

        print(
            "Current target questions:",
            collection.count_documents(query)
        )

    finally:

        client.close()


# ==================== COMMAND LINE ====================

def main():

    parser = argparse.ArgumentParser(
        description="Generate personalized placement questions"
    )

    parser.add_argument(
        "--kind",
        choices=["domain", "goal"],
        default="domain"
    )

    parser.add_argument(
        "--target",
        default="accounting"
    )

    parser.add_argument(
        "--level",
        choices=LEVELS,
        default="A1"
    )

    parser.add_argument(
        "--minimum",
        type=int,
        default=DEFAULT_MINIMUM
    )

    parser.add_argument(
        "--apply",
        action="store_true"
    )

    args = parser.parse_args()

    if args.minimum < 1:
        parser.error("--minimum must be at least 1")

    asyncio.run(generate_bank(args))


if __name__ == "__main__":
    main()
