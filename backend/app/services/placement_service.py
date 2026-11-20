from app.schemas.placement_schema import (
    Level,
    PlacementQuestionBatch
)

from app.services.ai_service import _call_gemini


# Tạo câu hỏi kiểm tra đầu vào bằng AI
async def generate_placement_questions(
    level: Level,
    count: int = 5
) -> PlacementQuestionBatch:

    prompt = f"""
    You are an English vocabulary assessment expert.

    Generate exactly {count} multiple-choice vocabulary
    questions for CEFR level {level}.

    Requirements:
    - Each question must have exactly 4 options.
    - Only one option is correct.
    - correct_answer must be an integer from 0 to 3.
    - The questions must match CEFR level {level}.
    - Do not generate duplicate questions.
    - Explain the correct answer in Vietnamese.

    Return only JSON in the following format:

    {{
        "questions": [
            {{
                "level": "{level}",
                "question": "Question content",
                "options": [
                    "Option A",
                    "Option B",
                    "Option C",
                    "Option D"
                ],
                "correct_answer": 0,
                "explanation": "Explanation"
            }}
        ]
    }}
    """

    result = await _call_gemini(
        prompt,
        "placement-test"
    )

    if isinstance(result, str):
        batch = PlacementQuestionBatch.model_validate_json(result)
    else:
        batch = PlacementQuestionBatch.model_validate(result)

    if len(batch.questions) != count:
        raise ValueError("Invalid number of questions")

    if any(q.level != level for q in batch.questions):
        raise ValueError("Invalid question level")

    return batch
    
    # ==================== PERSONALIZED AI PLACEMENT ====================

async def generate_personalized_questions(
    level: Level,
    domains: list[str],
    goals: list[str],
    count: int = 5
) -> PlacementQuestionBatch:

    domain_text = ", ".join(domains) or "General English"
    goal_text = ", ".join(goals) or "Daily communication"

    prompt = f"""
    You are an English vocabulary assessment expert.

    Generate exactly {count} multiple-choice questions.

    CEFR level: {level}
    Preferred domains: {domain_text}
    Learning goals: {goal_text}

    Requirements:
    - Match the requested CEFR difficulty.
    - Personalize questions based on domains and goals.
    - Include practical English vocabulary.
    - Use different words and contexts.
    - Do not repeat questions.
    - Exactly 4 different options per question.
    - Only one correct answer.
    - Correct answer index must be between 0 and 3.
    - Write explanations in Vietnamese.
    - Test English vocabulary, not specialist knowledge.
    - Return valid JSON only.

    JSON format:

    {{
        "questions": [
            {{
                "level": "{level}",
                "question": "Question text",
                "options": ["A", "B", "C", "D"],
                "correct_answer": 0,
                "explanation": "Giải thích đáp án",
                "domain": "Relevant domain",
                "goal": "Relevant learning goal",
                "source": "ai"
            }}
        ]
    }}
    """

    result = await _call_gemini(
        prompt,
        "placement-test"
    )

    if isinstance(result, str):

        batch = PlacementQuestionBatch.model_validate_json(
            result
        )

    else:

        batch = PlacementQuestionBatch.model_validate(
            result
        )

    if len(batch.questions) != count:
        raise ValueError("Invalid number of questions")

    seen_questions = set()

    for question in batch.questions:

        if question.level != level:
            raise ValueError("Invalid question level")

        question_key = question.question.strip().casefold()

        if question_key in seen_questions:
            raise ValueError("Duplicate question detected")

        if len({
            option.strip().casefold()
            for option in question.options
        }) != 4:
            raise ValueError("Duplicate answer options")

        seen_questions.add(question_key)

        question.source = "ai"

    return batch