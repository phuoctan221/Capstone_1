from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ChatHistoryItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=1000)


class ChatContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    page: str = Field("dashboard", min_length=1, max_length=80)
    intent: Literal[
        "general_question",
        "study_plan",
        "word_explanation",
        "practice_generator",
        "sentence_correction",
    ] = "general_question"
    selected_text: str | None = Field(None, max_length=120)


class ChatMessageRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(..., min_length=1, max_length=1200)
    history: list[ChatHistoryItem] = Field(default_factory=list, max_length=8)
    context: ChatContext = Field(default_factory=ChatContext)


class ChatAction(BaseModel):
    """A button under an assistant message that links to a page inside the app."""

    id: str
    label: str = Field(..., max_length=60)
    href: str = Field(..., max_length=200)  # always an in-app path starting with "/"

    @field_validator("href")
    @classmethod
    def _internal_path_only(cls, value: str) -> str:
        if (
            not value.startswith("/")
            or "//" in value
            or "http" in value.lower()
            or "\\" in value
            or any(ch.isspace() for ch in value)
        ):
            raise ValueError("href must be an internal path")
        return value


class ChatMessageResponse(BaseModel):
    message: str
    actions: list[ChatAction] = Field(default_factory=list, max_length=3)
    # True when the AI provider failed and the answer was built from the learner's data.
    fallback: bool = False
    # Legacy fields kept for older clients; the current widget uses `actions`.
    suggestions: list[str] = Field(default_factory=list)
    action_label: str | None = Field(None, max_length=80)
    action_href: str | None = Field(None, max_length=200)