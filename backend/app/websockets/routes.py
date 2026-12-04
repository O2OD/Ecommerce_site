import json
from typing import Optional

import jwt
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.security import decode_token
from app.models.user import User
from app.services.chat_service import send_chat_message, verify_room_participant
from app.websockets.manager import ws_manager

ws_router = APIRouter(tags=["WebSockets"])


async def _authenticate_ws(token: Optional[str]) -> Optional[User]:
    if not token:
        return None
    try:
        payload = decode_token(token)
        if payload.get("type") != "access":
            return None
        user_id = int(payload.get("sub", ""))
    except (jwt.PyJWTError, ValueError):
        return None

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if user is None or not user.is_active:
            return None
        return user


@ws_router.websocket("/ws/notifications")
async def notifications_ws(
    websocket: WebSocket,
    token: Optional[str] = Query(default=None),
) -> None:
    """Real-time notification stream for the authenticated user."""
    user = await _authenticate_ws(token)
    if user is None:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await ws_manager.connect_notifications(user.id, websocket)
    try:
        while True:
            text = await websocket.receive_text()
            if text.strip().lower() == "ping":
                await websocket.send_json({"event": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect_notifications(user.id, websocket)


@ws_router.websocket("/ws/chat/{room_id}")
async def chat_room_ws(
    websocket: WebSocket,
    room_id: int,
    token: Optional[str] = Query(default=None),
) -> None:
    """Real-time 1-on-1 chat room WebSocket between Customer and Seller."""
    user = await _authenticate_ws(token)
    if user is None:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    async with AsyncSessionLocal() as db:
        try:
            await verify_room_participant(db, room_id, user.id)
        except Exception:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

    await ws_manager.connect_room(room_id, websocket)
    try:
        while True:
            raw_data = await websocket.receive_text()
            content = raw_data
            try:
                parsed = json.loads(raw_data)
                if isinstance(parsed, dict):
                    if parsed.get("type") == "ping":
                        await websocket.send_json({"event": "pong"})
                        continue
                    content = str(parsed.get("content", ""))
            except json.JSONDecodeError:
                pass

            if not content.strip():
                continue

            async with AsyncSessionLocal() as db:
                room = await verify_room_participant(db, room_id, user.id)
                await send_chat_message(db, room, user, content)
    except WebSocketDisconnect:
        ws_manager.disconnect_room(room_id, websocket)
