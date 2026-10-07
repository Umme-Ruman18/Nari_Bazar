from sqlalchemy import (
    Column,
    Integer,
    String,
    DECIMAL,
    ForeignKey,
    TIMESTAMP,
)
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship

from app.database import Base


class Offer(Base):
    __tablename__ = "offers"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
        autoincrement=True,
    )

    service_id = Column(
        Integer,
        ForeignKey("services.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    offer_name = Column(
        String(150),
        nullable=False,
    )

    price_min = Column(
        DECIMAL(10, 2),
        nullable=False,
    )

    price_max = Column(
        DECIMAL(10, 2),
        nullable=False,
    )

    created_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=func.now(),
    )

    updated_at = Column(
        TIMESTAMP,
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    service = relationship(
        "Service",
        back_populates="offers",
    )