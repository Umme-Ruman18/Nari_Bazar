from sqlalchemy import (
    Column,
    Integer,
    String,
    TIMESTAMP,
    ForeignKey,
)
from sqlalchemy.sql import func

from app.database import Base


class ProviderCertification(Base):

    __tablename__ = "provider_certifications"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    provider_id = Column(
        Integer,
        ForeignKey(
            "providers.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    file_url = Column(
        String(500),
        nullable=False
    )

    file_name = Column(
        String(255),
        nullable=True
    )

    uploaded_at = Column(
        TIMESTAMP,
        server_default=func.now()
    )