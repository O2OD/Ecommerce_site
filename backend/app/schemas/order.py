from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

from app.models.order import OrderStatus
from app.schemas.common import LocalizedText, ORMBase, normalize_uz_phone


class OrderCheckoutRequest(BaseModel):
    """Checkout payload requiring delivery location and phone for seller call confirmation."""

    city: str = Field(..., min_length=2, max_length=100, examples=["Tashkent"])
    district: str = Field(..., min_length=2, max_length=120, examples=["Chilonzor"])
    phone: str = Field(..., examples=["+998901234567"])
    comment: Optional[str] = Field(None, max_length=1000)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return normalize_uz_phone(v)


class OrderStatusUpdate(BaseModel):
    """Seller/SuperAdmin payload to advance or cancel an order."""

    status: OrderStatus


class OrderItemOut(ORMBase):
    """Order line item snapshot."""

    id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    total_price: Decimal
    product_title_snapshot: LocalizedText


class OrderParticipantOut(ORMBase):
    """Minimal user info for order customer/seller."""

    id: int
    full_name: str
    phone: str
    shop_name: Optional[str] = None


class OrderOut(ORMBase):
    """Order representation with line items."""

    id: int
    customer_id: int
    seller_id: int
    status: OrderStatus
    city: str
    district: str
    phone: str
    comment: Optional[str] = None
    total_amount: Decimal
    delivered_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemOut] = Field(default_factory=list)
    customer: Optional[OrderParticipantOut] = None
    seller: Optional[OrderParticipantOut] = None
