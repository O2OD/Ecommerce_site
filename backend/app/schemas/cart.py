from datetime import datetime
from decimal import Decimal
from typing import List

from pydantic import BaseModel, Field

from app.schemas.common import ORMBase
from app.schemas.product import ProductOut


class CartItemAdd(BaseModel):
    """Payload to add or increment a product in the user's cart."""

    product_id: int
    quantity: int = Field(default=1, ge=1, le=999)


class CartItemUpdate(BaseModel):
    """Payload to set exact quantity of a cart item."""

    quantity: int = Field(..., ge=1, le=999)


class CartItemOut(ORMBase):
    """Cart line item with product details."""

    id: int
    product_id: int
    quantity: int
    subtotal: Decimal = Decimal("0.00")
    product: ProductOut
    created_at: datetime
    updated_at: datetime


class CartResponse(BaseModel):
    """Full shopping cart summary."""

    items: List[CartItemOut]
    total_items: int
    total_amount: Decimal
