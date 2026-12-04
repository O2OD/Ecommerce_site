from datetime import datetime
from typing import Dict, Optional

from pydantic import BaseModel, Field

from app.schemas.common import ORMBase


class SiteSettingsUpdate(BaseModel):
    """Payload for SuperAdmin to update global social links and support contact."""

    telegram_url: Optional[str] = Field(None, max_length=255)
    instagram_url: Optional[str] = Field(None, max_length=255)
    youtube_url: Optional[str] = Field(None, max_length=255)
    facebook_url: Optional[str] = Field(None, max_length=255)
    support_phone: Optional[str] = Field(None, max_length=30)
    extra_links: Optional[Dict[str, str]] = None


class SiteSettingsOut(ORMBase):
    """Public site settings response."""

    id: int
    telegram_url: Optional[str] = None
    instagram_url: Optional[str] = None
    youtube_url: Optional[str] = None
    facebook_url: Optional[str] = None
    support_phone: Optional[str] = None
    extra_links: Dict[str, str] = Field(default_factory=dict)
    updated_at: datetime
