from app.models.subcategory import Subcategory
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    Enum,
    TIMESTAMP,
    ForeignKey,
    JSON,
)
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship

from app.database import Base


class Service(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True, index=True)

    provider_id = Column(
        Integer,
        ForeignKey("providers.id"),
        nullable=False
    )

    category_id = Column(
        Integer,
        ForeignKey("categories.id"),
        nullable=True
    )

    # CATEGORY / SERVICE APPROVAL STATUS
    approval_status = Column(
        String(20),
        nullable=False,
        default="pending",
        server_default="pending"
    )

    rejection_reason = Column(
        Text,
        nullable=True
    )

    # Backward-compatible primary subcategory relation.
    subcategory_id = Column(
        Integer,
        ForeignKey("subcategories.id"),
        nullable=True
    )

    # Registration supports multiple subcategories. Keep their names in a
    # JSON list while retaining subcategory_id for older code/data.
    sub_categories = Column(
        JSON,
        nullable=True,
        default=list,
    )

    service_name = Column(String(150), nullable=False)

    custom_service_title = Column(String(150), nullable=True)

    service_bio = Column(Text, nullable=True)

    experience = Column(Text, nullable=True)

    service_profile_image = Column(String(255), nullable=True)

    # Optional certificate images for this service (list of image URLs).
    certificates = Column(
        JSON,
        nullable=True,
        default=list,
    )

    is_item_available = Column(
        Boolean,
        nullable=False,
        default=True
    )

    service_mode = Column(
        Enum(
            "home_visit",
            "at_shop",
            "online",
            name="service_mode_enum"
        ),
        nullable=True,
    )

    created_at = Column(
        TIMESTAMP,
        server_default=func.now()
    )

    updated_at = Column(
        TIMESTAMP,
        server_default=func.now(),
        onupdate=func.now()
    )

    offers = relationship(
        "Offer",
        back_populates="service",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    subcategory = relationship(
        "Subcategory",
        foreign_keys=[subcategory_id],
    )
