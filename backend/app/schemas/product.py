from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import LocalizedText, ORMBase


class SellerBriefOut(ORMBase):
    """Minimal seller metadata embedded in product responses."""

    id: int
    full_name: str
    shop_name: Optional[str] = None


class ProductCreate(BaseModel):
    """Payload for a Seller to create a product."""

    category_id: int
    title: LocalizedText
    description: LocalizedText
    price: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    old_price: Optional[Decimal] = Field(None, gt=0, max_digits=12, decimal_places=2)
    stock: int = Field(default=0, ge=0)
    images: List[str] = Field(default_factory=list)
    attributes: Dict[str, Any] = Field(default_factory=dict)
    is_active: bool = True

    @model_validator(mode="after")
    def check_old_price(self) -> "ProductCreate":
        if self.old_price is not None and self.old_price <= self.price:
            raise ValueError("old_price must be greater than current price")
        return self


class ProductUpdate(BaseModel):
    """Payload for a Seller to update their product."""

    category_id: Optional[int] = None
    title: Optional[LocalizedText] = None
    description: Optional[LocalizedText] = None
    price: Optional[Decimal] = Field(None, gt=0, max_digits=12, decimal_places=2)
    old_price: Optional[Decimal] = Field(None, gt=0, max_digits=12, decimal_places=2)
    stock: Optional[int] = Field(None, ge=0)
    images: Optional[List[str]] = None
    attributes: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None


class ProductOut(ORMBase):
    """Product response including real-time social proof counters."""

    id: int
    seller_id: int
    category_id: int
    title: LocalizedText
    description: LocalizedText
    price: Decimal
    old_price: Optional[Decimal] = None
    stock: int
    images: List[str]
    attributes: Dict[str, Any]
    rating_avg: float
    reviews_count: int
    in_carts_count: int = 0
    sold_count: int = 0
    is_active: bool
    seller: Optional[SellerBriefOut] = None
    created_at: datetime
    updated_at: datetime


class ImageUploadResponse(BaseModel):
    """Response returned after uploading and converting images to WebP."""

    urls: List[str]
