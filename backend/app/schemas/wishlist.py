from datetime import datetime
from typing import List

from pydantic import BaseModel

from app.schemas.common import ORMBase
from app.schemas.product import ProductOut


class WishlistItemOut(ORMBase):
    """Wishlist entry with product details."""

    id: int
    product_id: int
    product: ProductOut
    created_at: datetime


class WishlistToggleResponse(BaseModel):
    """Response when toggling a product in wishlist."""

    product_id: int
    in_wishlist: bool


class WishlistResponse(BaseModel):
    """List of wishlisted products."""

    items: List[WishlistItemOut]
    total: int
