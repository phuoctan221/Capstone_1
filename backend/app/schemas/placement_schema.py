from typing import Literal
from pydantic import BaseModel, Field


# Cấp độ tiếng Anh
Level = Literal["A1", "A2", "B1", "B2", "C1", "C2"]


# Cấu trúc một câu hỏi trắc nghiệm
class PlacementQuestion(BaseModel):
    level: Level
    question: str
    options: list[str] = Field(min_length=4, max_length=4)
    correct_answer: int = Field(ge=0, le=3)
    explanation: str
    domain: str = "general"
    goal: str = "general"
    source: Literal["database", "ai", "manual"] = "manual"


# Danh sách câu hỏi do AI tạo ra
class PlacementQuestionBatch(BaseModel):
    questions: list[PlacementQuestion]


# Yêu cầu AI tạo câu hỏi
class GeneratePlacementRequest(BaseModel):
    level: Level
    count: int = Field(default=5, ge=1, le=10)


class StartPlacementRequest(BaseModel):
    domains: list[str] = Field(default_factory=list)
    goals: list[str] = Field(default_factory=list)