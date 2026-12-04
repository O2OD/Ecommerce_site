from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.schemas.common import LocalizedText, ORMBase


class CategoryCreate(BaseModel):
    """Payload to create a category or sub-category."""

    parent_id: Optional[int] = None
    name: LocalizedText
    slug: str = Field(..., min_length=2, max_length=140, pattern=r"^[a-z0-9-]+$")
    icon: Optional[str] = Field(None, max_length=255)
    sort_order: int = 0
    is_active: bool = True


class CategoryUpdate(BaseModel):
    """Payload to partially update a category."""

    parent_id: Optional[int] = None
    name: Optional[LocalizedText] = None
    slug: Optional[str] = Field(None, min_length=2, max_length=140, pattern=r"^[a-z0-9-]+$")
    icon: Optional[str] = Field(None, max_length=255)
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


class CategoryOut(ORMBase):
    """Flat category representation."""

    id: int
    parent_id: Optional[int] = None
    name: LocalizedText
    slug: str
    icon: Optional[str] = None
    sort_order: int
    is_active: bool
    created_at: datetime


class CategoryTreeOut(CategoryOut):
    """Hierarchical category representation with nested children."""

    children: List["CategoryTreeOut"] = Field(default_factory=list)


CategoryTreeOut.model_rebuild()
