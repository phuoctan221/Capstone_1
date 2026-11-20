import random


# ==================== CONFIGURATION ====================

LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]

TOTAL_QUESTIONS = 30

MAX_OVERLAP = 6

QUESTION_ALLOCATION = {
    "A1": {"domain": 3, "goal": 1, "general": 1},
    "A2": {"domain": 2, "goal": 2, "general": 1},
    "B1": {"domain": 3, "goal": 1, "general": 1},
    "B2": {"domain": 2, "goal": 2, "general": 1},
    "C1": {"domain": 3, "goal": 1, "general": 1},
    "C2": {"domain": 2, "goal": 2, "general": 1}
}


# ==================== NORMALIZE TEXT ====================

def normalize_text(value):
    return " ".join(str(value).casefold().split())


# ==================== QUESTION CATEGORY ====================

def matches_category(question, category, domains, goals):

    domain = normalize_text(
        question.get("domain", "general")
    )

    goal = normalize_text(
        question.get("goal", "general")
    )

    if category == "domain":
        return domain in domains

    if category == "goal":
        return goal in goals

    if category == "general":
        return domain == "general" and goal == "general"

    return True


# ==================== PERSONALIZED SELECTOR ====================

def select_personalized_questions(
    questions,
    domains=None,
    goals=None,
    recent_tests=None
):

    domains = {
        normalize_text(item)
        for item in (domains or [])
    }

    goals = {
        normalize_text(item)
        for item in (goals or [])
    }

    recent_tests = [
        {normalize_text(text) for text in test}
        for test in (recent_tests or [])
    ][-20:]

    selected = []

    used_questions = set()

    overlap_counts = [0] * len(recent_tests)

    def choose_question(candidates):

        def calculate_rank(question):

            text = normalize_text(question["question"])

            projected = [
                count + int(text in test)
                for count, test in zip(
                    overlap_counts, recent_tests
                )
            ]

            penalty = sum(
                max(0, count - MAX_OVERLAP)
                for count in projected
            )

            return (
                penalty,
                sum(projected),
                random.random()
            )

        question = min(
            candidates,
            key=calculate_rank
        )

        text = normalize_text(question["question"])

        selected.append(dict(question))

        used_questions.add(text)

        for index, test in enumerate(recent_tests):

            if text in test:
                overlap_counts[index] += 1

    # ==================== SELECT BY LEVEL ====================

    for level in LEVELS:

        level_questions = [
            question for question in questions
            if question.get("level") == level
            and normalize_text(question.get("question", ""))
        ]

        start_count = len(selected)

        allocation = QUESTION_ALLOCATION[level]

        # Select questions by category

        for category, required_count in allocation.items():

            for _ in range(required_count):

                candidates = [
                    question
                    for question in level_questions
                    if normalize_text(
                        question["question"]
                    ) not in used_questions
                    and matches_category(
                        question,
                        category,
                        domains,
                        goals
                    )
                ]

                if not candidates:
                    break

                choose_question(candidates)

        # ==================== FALLBACK ====================

        while len(selected) - start_count < 5:

            candidates = [
                question
                for question in level_questions
                if normalize_text(
                    question["question"]
                ) not in used_questions
            ]

            if not candidates:

                raise ValueError(
                    f"Not enough unique questions for {level}"
                )

            choose_question(candidates)

    # ==================== FINAL VALIDATION ====================

    if len(selected) != TOTAL_QUESTIONS:

        raise ValueError(
            "Placement test must contain 30 questions"
        )

    random.shuffle(selected)

    return selected
    