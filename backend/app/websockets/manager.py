from collections import defaultdict
from typing import Any, Dict, Set

from fastapi import WebSocket


class ConnectionManager:
    """Manages active WebSocket connections for notifications and buyer-seller chat rooms."""

    def __init__(self) -> None:
        self.notification_connections: Dict[int, Set[WebSocket]] = defaultdict(set)
        self.room_connections: Dict[int, Set[WebSocket]] = defaultdict(set)

    async def connect_notifications(self, user_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self.notification_connections[user_id].add(websocket)

    def disconnect_notifications(self, user_id: int, websocket: WebSocket) -> None:
        conns = self.notification_connections.get(user_id)
        if conns:
            conns.discard(websocket)
            if not conns:
                self.notification_connections.pop(user_id, None)

    async def send_user_notification(self, user_id: int, payload: Dict[str, Any]) -> None:
        conns = list(self.notification_connections.get(user_id, set()))
        for ws in conns:
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect_notifications(user_id, ws)

    async def connect_room(self, room_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self.room_connections[room_id].add(websocket)

    def disconnect_room(self, room_id: int, websocket: WebSocket) -> None:
        conns = self.room_connections.get(room_id)
        if conns:
            conns.discard(websocket)
            if not conns:
                self.room_connections.pop(room_id, None)

    async def broadcast_to_room(self, room_id: int, payload: Dict[str, Any]) -> None:
        conns = list(self.room_connections.get(room_id, set()))
        for ws in conns:
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect_room(room_id, ws)


ws_manager = ConnectionManager()
