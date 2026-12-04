from datetime import datetime
from typing import Any, Dict, Optional

from app.schemas.common import ORMBase


class NotificationOut(ORMBase):
    """Notification item returned via REST and WebSocket."""

    id: int
    user_id: int
    type: str
    title: str
    message: str
    data: Optional[Dict[str, Any]] = None
    is_read: bool
    created_at: datetime
