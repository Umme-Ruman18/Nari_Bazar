from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.sql import func
from pgvector.sqlalchemy import Vector

from app.database import Base


class RagDocument(Base):
    __tablename__ = "rag_documents"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    document_type = Column(
        String(50),
        nullable=True
    )

    source_id = Column(
        Integer,
        nullable=True
    )

    content = Column(
        Text,
        nullable=False
    )

    embedding = Column(
        Vector(1536),
        nullable=False
    )

    created_at = Column(
        DateTime,
        server_default=func.now()
    )

    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now()
    )