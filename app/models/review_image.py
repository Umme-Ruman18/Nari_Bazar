from sqlalchemy import (
    Column,
    Integer,
    Text,
    DateTime,
    ForeignKey,
)

from sqlalchemy.sql import func
from sqlalchemy.orm import relationship

from app.database import Base


class ReviewImage(Base):
    __tablename__ = "review_images"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
        autoincrement=True,
    )

    review_id = Column(
        Integer,
        ForeignKey(
            "reviews.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    image_url = Column(
        Text,
        nullable=False,
    )

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    review = relationship(
        "Review",
        back_populates="images",
    )