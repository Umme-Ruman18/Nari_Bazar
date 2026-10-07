from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    TIMESTAMP,
    ForeignKey,
    text,
)
from sqlalchemy.sql import func

from app.database import Base


class ChatMessage(Base):
    """
    One row = one chat message between a user and a provider.

    There is no separate "conversation" table — a thread is simply every
    row sharing the same (provider_id, user_id) pair. This mirrors how
    `enquiries` already works in this codebase (no thread/conversation
    table there either), so it slots in without touching existing models.
    """

    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)

    provider_id = Column(
        Integer,
        ForeignKey("providers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Who sent this particular message: "user" or "provider".
    sender_role = Column(
        String(10),
        nullable=False,
    )

    message = Column(Text, nullable=False)

    # Set true once the *other* party has opened the thread and seen it.
    is_read = Column(
        Boolean,
        nullable=False,
        server_default=text("false"),
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.now(),
        index=True,
    )