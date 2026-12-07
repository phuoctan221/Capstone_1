import os
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent

# Thư mục lưu file upload. Mặc định giữ nguyên như cũ (backend/uploads);
# khi deploy có thể đặt biến môi trường UPLOAD_DIR (vd: /data/uploads trên persistent volume).
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR") or BASE_DIR / "uploads").resolve()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(BASE_DIR / ".env"), str(BASE_DIR / ".env.local")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "SmartVOCAB AI"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True

    MONGO_URI: str = ""
    MONGO_DB_NAME: str = "capstone1"
    MONGO_TIMEOUT_MS: int = 10000

    JWT_SECRET: str = "change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.8-flash"
    GEMINI_RPM: int = 10
    MISTRAL_API_KEY: str = ""
    MISTRAL_MODEL: str = "mistral-small-latest"

    CF_ACCOUNT_ID: str = ""
    CF_API_TOKEN: str = ""
    CF_MODEL: str = "@cf/meta/llama-3.1-8b-instruct"
    CF_RPM: int = 30

    DICTIONARY_RPM: int = 30

    SPEECHACE_API_KEY: str = ""
    SPEECHACE_URL: str = "https://api.speechace.co/api/scoring/text/v9/json"
    SPEECHACE_DIALECT: str = "en-us"
    PRONUNCIATION_PROVIDER: Literal["speechace", "chivox"] = "speechace"
    CHIVOX_API_KEY: str = ""
    FFMPEG_PATH: str = "ffmpeg"
    AVATAR_MAX_BYTES: int = 2 * 1024 * 1024

    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://localhost:5174",
    ]

    MASTERY_CORRECT_GAIN: float = 10.0
    MASTERY_WRONG_PENALTY: float = 5.0
    MASTERY_HINT_FACTOR: float = 0.5
    MASTERY_FAST_BONUS: float = 2.0
    MASTERY_FAST_MS: int = 4000
    MASTERY_THRESHOLD: float = 80.0

    SESSION_MAX_QUESTIONS: int = 20
    MIN_LESSON_WORDS: int = 4

    ASSESSMENT_QUESTION_COUNT: int = 20
    ASSESSMENT_PASS_PERCENT: int = 85
    ASSESSMENT_EXPIRE_MINUTES: int = 20
    ASSESSMENT_RETRY_COOLDOWN_MINUTES: int = 15
    # End-of-unit quiz pass mark (separate from the level-up test above).
    UNIT_QUIZ_PASS_PERCENT: int = 70

    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_APP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_FROM_NAME: str = "SmartVOCAB AI"
    # "smtp" (Gmail, local) | "brevo" | "resend" (HTTPS APIs; Render free blocks SMTP ports).
    EMAIL_PROVIDER: str = "smtp"
    EMAIL_FROM: str = ""
    BREVO_API_KEY: str = ""
    RESEND_API_KEY: str = ""
    PASSWORD_RESET_OTP_TTL_MINUTES: int = 10
    PASSWORD_RESET_OTP_MAX_ATTEMPTS: int = 5
    PASSWORD_RESET_SEND_COOLDOWN_SECONDS: int = 60
    PASSWORD_RESET_MAX_SENDS_PER_HOUR: int = 5

    @model_validator(mode="after")
    def _require_mongo_uri(self) -> "Settings":
        uri = self.MONGO_URI.strip()

        if not uri:
            raise ValueError(
                "Chua cau hinh MONGO_URI. Hay dien connection string "
                "trong backend/.env."
            )

        if "<" in uri or ">" in uri:
            raise ValueError(
                "MONGO_URI van con placeholder. Hay thay bang URI that."
            )

        return self

    @property
    def mongo_target(self) -> str:
        return f"{mask_mongo_uri(self.MONGO_URI)} | db={self.MONGO_DB_NAME}"


def mask_mongo_uri(uri: str) -> str:
    if "@" not in uri:
        return uri

    scheme, rest = uri.split("://", 1)
    credentials, host = rest.rsplit("@", 1)
    user = credentials.split(":", 1)[0]

    return f"{scheme}://{user}:***@{host}"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
