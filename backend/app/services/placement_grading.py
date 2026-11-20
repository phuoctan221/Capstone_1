from app.schemas.placement_schema import PlacementQuestion


LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]


# Chấm điểm bài kiểm tra đầu vào
def grade_placement_test(
    questions: list[PlacementQuestion],
    answers: list[int]
):
    if len(questions) != len(answers):
        raise ValueError("Invalid number of answers")

    if not questions:
        raise ValueError("Questions cannot be empty")

    if any(answer not in range(4) for answer in answers):
        raise ValueError("Invalid answer")

    score = 0

    level_scores = {
        level: {
            "correct": 0,
            "total": 0
        }
        for level in LEVELS
    }

    # Kiểm tra từng câu trả lời
    for question, answer in zip(questions, answers):

        level_scores[question.level]["total"] += 1

        if answer == question.correct_answer:
            score += 1
            level_scores[question.level]["correct"] += 1

    # Xác định trình độ người học
    estimated_level = "Below A1"

    for level in LEVELS:
        correct = level_scores[level]["correct"]
        total = level_scores[level]["total"]

        if total > 0 and correct / total >= 0.6:
            estimated_level = level
        else:
            break

    # Tính phần trăm câu trả lời đúng
    percentage = round(score / len(questions) * 100, 2)

    return {
        "score": score,
        "total_questions": len(questions),
        "percentage": percentage,
        "estimated_level": estimated_level,
        "level_scores": level_scores
    }