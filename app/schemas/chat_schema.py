from datetime import datetime
from typing import Optional, Literal

from pydantic import BaseModel, ConfigDict, field_validator


class ChatMessageCreate(BaseModel):
    provider_id: int
    user_id: int
    sender_role: Literal["user", "provider"]
    message: str

    @field_validator("message")
    @classmethod
    def message_must_not_be_blank(cls, value: str) -> str:
        cleaned = (value or "").strip()

        if not cleaned:
            raise ValueError("Message cannot be empty")

        if len(cleaned) > 2000:
            raise ValueError("Message is too long (max 2000 characters)")

        return cleaned


class ChatMessageResponse(BaseModel):
    id: int
    provider_id: int
    user_id: int
    sender_role: str
    message: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ChatThreadSummary(BaseModel):
    """One row in an inbox list — the latest message in a thread plus
    who the other party is and how many unread messages are waiting."""

    provider_id: int
    user_id: int
    partner_id: int
    partner_name: str
    partner_image: Optional[str] = None
    last_message: str
    last_sender_role: str
    last_message_at: datetime
    unread_count: int

    model_config = ConfigDict(from_attributes=True)