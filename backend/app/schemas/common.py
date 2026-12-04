import re
from typing import Generic, List, TypeVar

from pydantic import BaseModel, ConfigDict, Field

T = TypeVar("T")

UZ_PHONE_REGEX = re.compile(r"^\+998\d{9}$")


def normalize_uz_phone(phone: str) -> str:
    """Normalize and validate an Uzbekistan phone number (+998XXXXXXXXX)."""
    cleaned = re.sub(r"[\s\-\(\)]", "", phone.strip())
    if not UZ_PHONE_REGEX.match(cleaned):
        raise ValueError("Phone number must be in format +998XXXXXXXXX (12 digits with +)")
    return cleaned


class LocalizedText(BaseModel):
    """Multilingual text stored in JSONB for UZ, RU, and EN."""

    uz: str = Field(..., min_length=1, max_length=5000)
    ru: str = Field(..., min_length=1, max_length=5000)
    en: str = Field(..., min_length=1, max_length=5000)


class MessageResponse(BaseModel):
    """Generic status message response."""

    detail: str


class PaginatedResponse(BaseModel, Generic[T]):
    """Generic paginated list response."""

    items: List[T]
    total: int
    page: int
    page_size: int
    pages: int


class ORMBase(BaseModel):
    """Base schema configured for SQLAlchemy ORM attributes."""

    model_config = ConfigDict(from_attributes=True)
