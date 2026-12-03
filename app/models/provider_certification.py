from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.sql import func

from app.database import Base


class ProviderCertification(Base):
    __tablename__ = "provider_certifications"

    id = Column(Integer, primary_key=True, index=True)
    provider_id = Column(
        Integer,
        ForeignKey("providers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    file_url = Column(String(1000), nullable=False)
    file_name = Column(String(255), nullable=True)
    uploaded_at = Column(DateTime, nullable=False, server_default=func.now())
