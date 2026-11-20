import asyncio

from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings

from app.schemas.placement_schema import (
    PlacementQuestion,
    PlacementQuestionBatch
)

from app.repositories.placement_repository import (
    PlacementRepository
)


# Ngân hàng câu hỏi kiểm tra đầu vào
QUESTION_BANK = [

    # ==================== A1 ====================

    ("A1", "What does 'apple' mean?",
     ["Quả cam", "Quả táo", "Quả chuối", "Quả xoài"],
     1, "Apple có nghĩa là quả táo."),

    ("A1", "What is the opposite of 'hot'?",
     ["Big", "Small", "Happy", "Cold"],
     3, "Cold nghĩa là lạnh, trái nghĩa với hot."),

    ("A1", "What does 'teacher' mean?",
     ["Giáo viên", "Bác sĩ", "Học sinh", "Kỹ sư"],
     0, "Teacher có nghĩa là giáo viên."),

    ("A1", "I drink ___ every day.",
     ["Chair", "Book", "Water", "Table"],
     2, "Water nghĩa là nước."),

    ("A1", "What does 'family' mean?",
     ["Bạn bè", "Gia đình", "Trường học", "Công việc"],
     1, "Family có nghĩa là gia đình."),


    # ==================== A2 ====================

    ("A2", "What is the opposite of 'expensive'?",
     ["Beautiful", "Difficult", "Important", "Cheap"],
     3, "Cheap nghĩa là rẻ."),

    ("A2", "What does 'appointment' mean?",
     ["Cuộc hẹn", "Kỳ nghỉ", "Món quà", "Bữa ăn"],
     0, "Appointment có nghĩa là cuộc hẹn."),

    ("A2", "What does 'borrow' mean?",
     ["Bán", "Mua", "Mượn", "Cho"],
     2, "Borrow có nghĩa là mượn."),

    ("A2", "What does 'comfortable' mean?",
     ["Nguy hiểm", "Thoải mái", "Bận rộn", "Ồn ào"],
     1, "Comfortable có nghĩa là thoải mái."),

    ("A2", "We need to ___ a hotel room.",
     ["Break", "Forget", "Drink", "Book"],
     3, "Book trong câu này có nghĩa là đặt trước."),


    # ==================== B1 ====================

    ("B1", "What does 'achievement' mean?",
     ["Thành tựu", "Thất bại", "Khó khăn", "Thói quen"],
     0, "Achievement có nghĩa là thành tựu."),

    ("B1", "What does 'environment' mean?",
     ["Kinh tế", "Giáo dục", "Môi trường", "Công nghệ"],
     2, "Environment có nghĩa là môi trường."),

    ("B1", "Choose the synonym of 'improve'.",
     ["Destroy", "Enhance", "Reduce", "Avoid"],
     1, "Enhance có nghĩa tương tự improve."),

    ("B1", "What does 'responsibility' mean?",
     ["Sở thích", "Cơ hội", "Kinh nghiệm", "Trách nhiệm"],
     3, "Responsibility có nghĩa là trách nhiệm."),

    ("B1", "What does 'advantage' mean?",
     ["Lợi thế", "Rủi ro", "Chi phí", "Hạn chế"],
     0, "Advantage có nghĩa là lợi thế."),


    # ==================== B2 ====================

    ("B2", "Choose the synonym of 'significant'.",
     ["Minor", "Temporary", "Important", "Ordinary"],
     2, "Significant có nghĩa là quan trọng hoặc đáng kể."),

    ("B2", "What does 'inevitable' mean?",
     ["Không thể tránh khỏi", "Có thể thay đổi",
      "Không cần thiết", "Không quan trọng"],
     0, "Inevitable nghĩa là không thể tránh khỏi."),

    ("B2", "What does 'sustainable' mean?",
     ["Tạm thời", "Nguy hiểm", "Phức tạp", "Bền vững"],
     3, "Sustainable có nghĩa là bền vững."),

    ("B2", "What does 'consequence' mean?",
     ["Nguyên nhân", "Hệ quả", "Giải pháp", "Mục tiêu"],
     1, "Consequence có nghĩa là hệ quả."),

    ("B2", "Choose the synonym of 'accurate'.",
     ["Vague", "Incorrect", "Precise", "Careless"],
     2, "Precise có nghĩa tương tự accurate."),


    # ==================== C1 ====================

    ("C1", "What does 'ambiguous' mean?",
     ["Mơ hồ", "Chính xác", "Rõ ràng", "Đơn giản"],
     0, "Ambiguous có nghĩa là mơ hồ."),

    ("C1", "Choose the synonym of 'meticulous'.",
     ["Careless", "Lazy", "Impatient", "Thorough"],
     3, "Meticulous diễn tả sự cẩn thận, tỉ mỉ."),

    ("C1", "What does 'resilient' mean?",
     ["Dễ tổn thương", "Có khả năng phục hồi",
      "Thiếu tự tin", "Không ổn định"],
     1, "Resilient nghĩa là có khả năng phục hồi."),

    ("C1", "What does 'coherent' mean?",
     ["Rời rạc", "Mâu thuẫn", "Mạch lạc", "Ngẫu nhiên"],
     2, "Coherent có nghĩa là mạch lạc."),

    ("C1", "What does 'undermine' mean?",
     ["Làm suy yếu", "Tăng cường", "Bảo vệ", "Xây dựng"],
     0, "Undermine có nghĩa là làm suy yếu."),


    # ==================== C2 ====================

    ("C2", "What does 'intransigent' mean?",
     ["Linh hoạt", "Thân thiện", "Dễ thích nghi",
      "Không chịu thỏa hiệp"],
     3, "Intransigent nghĩa là không chịu thỏa hiệp."),

    ("C2", "What does 'obfuscate' mean?",
     ["Làm rõ", "Làm khó hiểu", "Đơn giản hóa", "Xác nhận"],
     1, "Obfuscate nghĩa là làm cho khó hiểu."),

    ("C2", "Choose the synonym of 'pernicious'.",
     ["Beneficial", "Harmless", "Damaging", "Pleasant"],
     2, "Pernicious diễn tả điều gây hại nghiêm trọng."),

    ("C2", "What does 'ephemeral' mean?",
     ["Ngắn ngủi", "Vĩnh viễn", "Ổn định", "Lâu dài"],
     0, "Ephemeral có nghĩa là tồn tại trong thời gian ngắn."),

    ("C2", "What does 'equivocate' mean?",
     ["Khẳng định rõ ràng", "Đồng ý hoàn toàn",
      "Phản đối trực tiếp", "Nói mập mờ để né tránh"],
     3, "Equivocate nghĩa là dùng lời lẽ mập mờ để né tránh.")

]


async def main():

    client = AsyncIOMotorClient(
        settings.MONGO_URI,
        serverSelectionTimeoutMS=settings.MONGO_TIMEOUT_MS
    )

    try:

        await client.admin.command("ping")

        db = client[settings.MONGO_DB_NAME]

        print("MongoDB connected")

        repository = PlacementRepository(db)

        questions = [
            PlacementQuestion(
                level=level,
                question=question,
                options=options,
                correct_answer=correct_answer,
                explanation=explanation
            )
            for level, question, options,
            correct_answer, explanation in QUESTION_BANK
        ]

        batch = PlacementQuestionBatch(
            questions=questions
        )

        inserted = await repository.save_questions(batch)

        print("================================")
        print("PLACEMENT QUESTION BANK")
        print("Total questions:", len(questions))
        print("New questions inserted:", inserted)
        print("================================")

        for level in ["A1", "A2", "B1", "B2", "C1", "C2"]:

            count = await db["placement_questions"].count_documents(
                {"level": level}
            )

            print(f"{level}: {count} questions")

        print("Completed successfully!")

    finally:

        client.close()


if __name__ == "__main__":
    asyncio.run(main())