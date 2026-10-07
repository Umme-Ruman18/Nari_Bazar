from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
)

from sqlalchemy.sql import func
from sqlalchemy.orm import relationship

from app.database import Base


class Review(Base):
    __tablename__ = "reviews"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
        autoincrement=True,
    )

    provider_id = Column(
        Integer,
        ForeignKey(
            "providers.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    service_id = Column(
        Integer,
        ForeignKey(
            "services.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    # Registered users are linked to users.id.
    # Guest reviews can still keep user_id as NULL.
    user_id = Column(
        Integer,
        ForeignKey(
            "users.id",
            ondelete="SET NULL",
        ),
        nullable=True,
        index=True,
    )

    customer_name = Column(
        String(150),
        nullable=False,
    )

    rating = Column(
        Integer,
        nullable=False,
    )

    review = Column(
        Text,
        nullable=False,
    )

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # One review can contain multiple uploaded images.
    images = relationship(
        "ReviewImage",
        back_populates="review",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )