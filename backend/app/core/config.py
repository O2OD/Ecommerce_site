from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    APP_NAME: str = "Qurt & Universal Market API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/uzum_ecommerce"

    SECRET_KEY: str = "change-this-super-secret-jwt-key-in-production-min-32-chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    MEDIA_DIR: str = "media"
    MEDIA_URL: str = "/media"
    MAX_IMAGE_SIZE_MB: int = 10
    WEBP_QUALITY: int = 82
    MAX_IMAGE_DIMENSION: int = 1600

    SEED_SUPERADMIN_PHONE: str = "+998900000000"
    SEED_SUPERADMIN_PASSWORD: str = "SuperAdmin123!"
    SEED_SUPERADMIN_NAME: str = "Platform Owner"

    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def media_path(self) -> Path:
        path = Path(self.MEDIA_DIR)
        if not path.is_absolute():
            path = Path(__file__).resolve().parents[2] / path
        return path


settings = Settings()
