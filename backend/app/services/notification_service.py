from typing import Any, Dict, Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.notification import Notification
from app.schemas.notification import NotificationOut
from app.websockets.manager import ws_manager


async def create_and_push_notification(
    db: AsyncSession,
    *,
    user_id: int,
    notif_type: str,
    title: str,
    message: str,
    data: Optional[Dict[str, Any]] = None,
    commit: bool = False,
) -> Notification:
    """Persist a notification in PostgreSQL and push it immediately over WebSocket."""
    notification = Notification(
        user_id=user_id,
        type=notif_type,
        title=title,
        message=message,
        data=data or {},
    )
    db.add(notification)
    if commit:
        await db.commit()
        await db.refresh(notification)
    else:
        await db.flush()
        await db.refresh(notification)

    payload = NotificationOut.model_validate(notification).model_dump(mode="json")
    await ws_manager.send_user_notification(
        user_id,
        {"event": "notification", "notification": payload},
    )
    return notification
