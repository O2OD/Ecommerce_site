from typing import Dict, List, Optional, Tuple

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.chat import ChatMessage, ChatRoom
from app.models.order import Order
from app.models.user import User
from app.schemas.chat import (
    ChatMessageCreate,
    ChatMessageOut,
    ChatParticipantOut,
    ChatRoomCreate,
    ChatRoomOut,
)
from app.services.chat_service import (
    get_or_create_chat_room,
    send_chat_message,
    verify_room_participant,
)

router = APIRouter(prefix="/chat", tags=["Buyer-Seller Chat"])


async def _serialize_chat_rooms(
    db: AsyncSession,
    rooms: List[ChatRoom],
    current_user_id: int,
) -> List[ChatRoomOut]:
    """Attach unread counts, last message preview, product title, and customer phone/address."""
    if not rooms:
        return []

    room_ids = [r.id for r in rooms]
    customer_ids = list({r.customer_id for r in rooms})

    unread_stmt = (
        select(ChatMessage.room_id, func.count(ChatMessage.id))
        .where(
            ChatMessage.room_id.in_(room_ids),
            ChatMessage.sender_id != current_user_id,
            ChatMessage.is_read.is_(False),
        )
        .group_by(ChatMessage.room_id)
    )
    unread_map: Dict[int, int] = {
        rid: int(cnt) for rid, cnt in (await db.execute(unread_stmt)).all()
    }

    last_msg_stmt = (
        select(ChatMessage)
        .where(ChatMessage.room_id.in_(room_ids))
        .order_by(ChatMessage.room_id.asc(), ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .distinct(ChatMessage.room_id)
    )
    last_msg_map: Dict[int, ChatMessage] = {
        m.room_id: m for m in (await db.execute(last_msg_stmt)).scalars().all()
    }

    loc_stmt = (
        select(Order.customer_id, Order.city, Order.district)
        .where(Order.customer_id.in_(customer_ids))
        .order_by(Order.customer_id.asc(), Order.created_at.desc(), Order.id.desc())
        .distinct(Order.customer_id)
    )
    loc_map: Dict[int, Tuple[str, str]] = {
        cid: (city, district) for cid, city, district in (await db.execute(loc_stmt)).all()
    }

    result: List[ChatRoomOut] = []
    for r in rooms:
        last_msg = last_msg_map.get(r.id)
        city_district = loc_map.get(r.customer_id)
        is_seller_viewer = current_user_id == r.seller_id

        customer_out: Optional[ChatParticipantOut] = None
        if r.customer is not None:
            customer_out = ChatParticipantOut(
                id=r.customer.id,
                full_name=r.customer.full_name,
                shop_name=r.customer.shop_name,
                phone=r.customer.phone if is_seller_viewer else None,
                city=city_district[0] if (is_seller_viewer and city_district) else None,
                district=city_district[1] if (is_seller_viewer and city_district) else None,
            )

        seller_out: Optional[ChatParticipantOut] = None
        if r.seller is not None:
            seller_out = ChatParticipantOut(
                id=r.seller.id,
                full_name=r.seller.full_name,
                shop_name=r.seller.shop_name,
            )

        product_title = r.product.title if r.product is not None else None

        result.append(
            ChatRoomOut(
                id=r.id,
                customer_id=r.customer_id,
                seller_id=r.seller_id,
                product_id=r.product_id,
                product_title=product_title,
                customer=customer_out,
                seller=seller_out,
                last_message=last_msg.content if last_msg else None,
                last_message_at=last_msg.created_at if last_msg else None,
                unread_count=unread_map.get(r.id, 0),
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
        )

    result.sort(
        key=lambda x: x.last_message_at or x.updated_at,
        reverse=True,
    )
    return result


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
    serialized = await _serialize_chat_rooms(db, [room], current_user.id)
    return serialized[0]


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
        .options(
            selectinload(ChatRoom.customer),
            selectinload(ChatRoom.seller),
            selectinload(ChatRoom.product),
        )
        .order_by(ChatRoom.updated_at.desc())
    )
    rooms = list((await db.execute(stmt)).scalars().all())
    return await _serialize_chat_rooms(db, rooms, current_user.id)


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
