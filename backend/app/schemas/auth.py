from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.models.user import UserRole
from app.schemas.common import LocalizedText, ORMBase, normalize_uz_phone


class CustomerRegister(BaseModel):
    """Public registration payload for customers."""

    phone: str = Field(..., examples=["+998XXXXXXXXX"])
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=120)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return normalize_uz_phone(v)


class LoginRequest(BaseModel):
    """Login payload using phone number and password."""

    phone: str = Field(..., examples=["+998XXXXXXXXX"])
    password: str = Field(..., min_length=1)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return normalize_uz_phone(v)


class RefreshTokenRequest(BaseModel):
    """Payload to exchange a refresh token for a new token pair."""

    refresh_token: str


class SellerCreate(BaseModel):
    """SuperAdmin payload for creating a Seller account."""

    phone: str = Field(..., examples=["+998XXXXXXXXX"])
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=120)
    shop_name: str = Field(..., min_length=2, max_length=150)
    shop_description: Optional[LocalizedText] = None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return normalize_uz_phone(v)


class SellerUpdateByAdmin(BaseModel):
    """SuperAdmin payload to update seller status or shop details."""

    phone: Optional[str] = None
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    shop_name: Optional[str] = Field(None, min_length=2, max_length=150)
    shop_description: Optional[LocalizedText] = None
    is_active: Optional[bool] = None
    password: Optional[str] = Field(None, min_length=6, max_length=128)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return normalize_uz_phone(v)


class ProfileUpdateRequest(BaseModel):
    """Authenticated user payload to update own name, shop info, or password."""

    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    shop_name: Optional[str] = Field(None, min_length=2, max_length=150)
    shop_description: Optional[LocalizedText] = None
    current_password: Optional[str] = Field(None, min_length=1)
    new_password: Optional[str] = Field(None, min_length=6, max_length=128)


class UserOut(ORMBase):
    """Public/authenticated user representation."""

    id: int
    phone: str
    full_name: str
    role: UserRole
    shop_name: Optional[str] = None
    shop_description: Optional[LocalizedText] = None
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    """JWT access and refresh token pair."""

    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut
