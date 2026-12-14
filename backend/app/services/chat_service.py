from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.chat import ChatMessage, ChatRoom
from app.models.product import Product
from app.models.user import User, UserRole
from app.schemas.chat import ChatMessageOut
from app.services.notification_service import create_and_push_notification
from app.websockets.manager import ws_manager


async def get_or_create_chat_room(
    db: AsyncSession,
    customer: User,
    seller_id: int,
    product_id: Optional[int] = None,
) -> ChatRoom:
    """Find or create a 1-on-1 chat room between a customer and a seller."""
    seller = await db.get(User, seller_id)
    if (
        seller is None
        or seller.role not in (UserRole.SELLER, UserRole.SUPERADMIN)
        or not seller.is_active
    ):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Seller not found")

    if customer.id == seller.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot open a chat room with yourself",
        )

    if product_id is not None:
        product = await db.get(Product, product_id)
        if product is None or product.seller_id != seller_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Product not found for this seller",
            )

    stmt = select(ChatRoom).where(
        ChatRoom.customer_id == customer.id,
        ChatRoom.seller_id == seller_id,
        ChatRoom.product_id == product_id if product_id is not None else ChatRoom.product_id.is_(None),
    )
    room = (await db.execute(stmt)).scalar_one_or_none()
    if room is None:
        room = ChatRoom(
            customer_id=customer.id,
            seller_id=seller_id,
            product_id=product_id,
        )
        db.add(room)
        await db.commit()

    loaded = await db.execute(
        select(ChatRoom)
        .where(ChatRoom.id == room.id)
        .options(
            selectinload(ChatRoom.customer),
            selectinload(ChatRoom.seller),
            selectinload(ChatRoom.product),
        )
    )
    return loaded.scalar_one()


async def verify_room_participant(db: AsyncSession, room_id: int, user_id: int) -> ChatRoom:
    """Ensure the user is either the customer or seller of the chat room."""
    room = await db.get(ChatRoom, room_id)
    if room is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat room not found")
    if user_id not in (room.customer_id, room.seller_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a participant of this chat room",
        )
    return room


async def send_chat_message(
    db: AsyncSession,
    room: ChatRoom,
    sender: User,
    content: str,
) -> ChatMessage:
    """Persist a chat message, broadcast to room WebSockets, and notify the recipient."""
    cleaned = content.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message content cannot be empty",
        )

    msg = ChatMessage(room_id=room.id, sender_id=sender.id, content=cleaned)
    db.add(msg)
    room.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(msg)

    msg_payload = ChatMessageOut.model_validate(msg).model_dump(mode="json")
    await ws_manager.broadcast_to_room(
        room.id,
        {"event": "chat_message", "message": msg_payload},
    )

    recipient_id = room.seller_id if sender.id == room.customer_id else room.customer_id
    await create_and_push_notification(
        db,
        user_id=recipient_id,
        notif_type="CHAT_MESSAGE",
        title="Yangi xabar",
        message=f"{sender.full_name}: {cleaned[:100]}",
        data={"room_id": room.id, "sender_id": sender.id, "sender_name": sender.full_name},
        commit=True,
    )
    return msg
