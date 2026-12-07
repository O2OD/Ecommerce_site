from typing import List

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.chat import ChatMessage, ChatRoom
from app.models.user import User
from app.schemas.chat import ChatMessageCreate, ChatMessageOut, ChatRoomCreate, ChatRoomOut
from app.services.chat_service import (
    get_or_create_chat_room,
    send_chat_message,
    verify_room_participant,
)

router = APIRouter(prefix="/chat", tags=["Buyer-Seller Chat"])


@router.post("/rooms", response_model=ChatRoomOut, status_code=status.HTTP_201_CREATED)
async def open_chat_room(
    payload: ChatRoomCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ChatRoomOut:
    """Get or create a 1-on-1 chat room with a Seller (optionally linked to a product)."""
    room = await get_or_create_chat_room(
        db,
        customer=current_user,
        seller_id=payload.seller_id,
        product_id=payload.product_id,
    )
    return ChatRoomOut.model_validate(room)


@router.get("/rooms", response_model=List[ChatRoomOut])
async def list_my_chat_rooms(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[ChatRoomOut]:
    """List all chat rooms where the authenticated user is a customer or seller."""
    stmt = (
        select(ChatRoom)
        .where(
            or_(
                ChatRoom.customer_id == current_user.id,
                ChatRoom.seller_id == current_user.id,
            )
        )
        .options(selectinload(ChatRoom.customer), selectinload(ChatRoom.seller))
        .order_by(ChatRoom.updated_at.desc())
    )
    rooms = (await db.execute(stmt)).scalars().all()
    return [ChatRoomOut.model_validate(r) for r in rooms]


@router.get("/rooms/{room_id}/messages", response_model=List[ChatMessageOut])
async def get_room_messages(
    room_id: int,
    limit: int = Query(default=100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[ChatMessageOut]:
    """Fetch messages in a chat room and mark incoming messages as read."""
    await verify_room_participant(db, room_id, current_user.id)

    await db.execute(
        update(ChatMessage)
        .where(
            ChatMessage.room_id == room_id,
            ChatMessage.sender_id != current_user.id,
            ChatMessage.is_read.is_(False),
        )
        .values(is_read=True)
    )
    await db.commit()

    stmt = (
        select(ChatMessage)
        .where(ChatMessage.room_id == room_id)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(limit)
    )
    messages = list((await db.execute(stmt)).scalars().all())
    messages.reverse()
    return [ChatMessageOut.model_validate(m) for m in messages]


@router.post(
    "/rooms/{room_id}/messages",
    response_model=ChatMessageOut,
    status_code=status.HTTP_201_CREATED,
)
async def post_room_message(
    room_id: int,
    payload: ChatMessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ChatMessageOut:
    """REST endpoint to send a chat message (also persisted & broadcast via WebSocket)."""
    room = await verify_room_participant(db, room_id, current_user.id)
    msg = await send_chat_message(db, room, current_user, payload.content)
    return ChatMessageOut.model_validate(msg)
