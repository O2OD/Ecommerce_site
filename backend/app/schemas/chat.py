from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.schemas.common import LocalizedText, ORMBase


class ChatRoomCreate(BaseModel):
    """Request to open or retrieve a 1-on-1 chat room with a seller."""

    seller_id: int
    product_id: Optional[int] = None


class ChatParticipantOut(ORMBase):
    """Chat participant summary with contact & location metadata for sellers."""

    id: int
    full_name: str
    shop_name: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    district: Optional[str] = None


class ChatMessageCreate(BaseModel):
    """Message payload over REST or WebSocket."""

    content: str = Field(..., min_length=1, max_length=4000)


class ChatMessageOut(ORMBase):
    """Persisted chat message."""

    id: int
    room_id: int
    sender_id: int
    content: str
    is_read: bool
    created_at: datetime


class ChatRoomOut(ORMBase):
    """Chat room summary with unread count, last message preview, and participant info."""

    id: int
    customer_id: int
    seller_id: int
    product_id: Optional[int] = None
    product_title: Optional[LocalizedText] = None
    customer: Optional[ChatParticipantOut] = None
    seller: Optional[ChatParticipantOut] = None
    last_message: Optional[str] = None
    last_message_at: Optional[datetime] = None
    unread_count: int = 0
    created_at: datetime
    updated_at: datetime
