from sqlalchemy import Boolean, Column, DateTime, Integer, String

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(150), nullable=False)
    phone = Column(String(15), unique=True, nullable=True)
    email = Column(String(150), unique=True, nullable=True, index=True)
    city = Column(String(100), nullable=True)

    # Argon2 password hash; never store plain-text passwords.
    password_hash = Column(String(255), nullable=True)

    otp = Column(String(10), nullable=True)
    otp_expires_at = Column(DateTime, nullable=True)
    is_phone_verified = Column(Boolean, default=False, nullable=True)
