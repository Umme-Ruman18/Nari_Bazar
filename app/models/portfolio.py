from sqlalchemy import (
    Column,
    Integer,
    SmallInteger,
    String,
    ForeignKey,
    TIMESTAMP,
    text,
)
from sqlalchemy.sql import func

from app.database import Base


class Portfolio(Base):
    __tablename__ = "service_portfolio_images"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    service_id = Column(
        Integer,
        ForeignKey("services.id"),
        nullable=False
    )

    image_url = Column(
        String(255),
        nullable=False
    )

    sort_order = Column(
        SmallInteger,
        nullable=False,
        server_default=text("0")
    )

    uploaded_at = Column(
        TIMESTAMP,
        server_default=func.now()
    )