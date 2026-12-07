import os
import secrets
from pathlib import Path
from typing import List

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV_FILE = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    APP_NAME: str = "QurtMarket API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/uzum_ecommerce"

    SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(48))
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    MEDIA_DIR: str = "media"
    MEDIA_URL: str = "/media"
    MAX_IMAGE_SIZE_MB: int = 10
    WEBP_QUALITY: int = 82
    MAX_IMAGE_DIMENSION: int = 1600

    SEED_SUPERADMIN_PHONE: str = ""
    SEED_SUPERADMIN_PASSWORD: str = ""
    SEED_SUPERADMIN_NAME: str = "Platform Owner"

    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_ENV_FILE), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_production_secret(self) -> "Settings":
        if not self.DEBUG and len(self.SECRET_KEY.strip()) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters when DEBUG=false")
        if not self.DEBUG and "change-this" in self.SECRET_KEY:
            raise ValueError("Replace placeholder SECRET_KEY in .env before running with DEBUG=false")
        if not self.DEBUG and not os.getenv("SECRET_KEY") and not ROOT_ENV_FILE.exists():
            raise ValueError("SECRET_KEY must be explicitly configured when DEBUG=false")
        return self

    @property
    def media_path(self) -> Path:
        path = Path(self.MEDIA_DIR)
        if not path.is_absolute():
            path = Path(__file__).resolve().parents[2] / path
        return path


settings = Settings()
