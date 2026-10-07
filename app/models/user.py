from sqlalchemy import Boolean, Column, DateTime, Integer, String

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    full_name = Column(
        String(150),
        nullable=False,
    )

    # Phone remains stored for the account, but profile editing does not
    # update it. It stays static in the User Dashboard.
    phone = Column(
        String(15),
        unique=True,
        nullable=True,
    )

    # Email is used for login and can be updated from the User Dashboard.
    email = Column(
        String(150),
        unique=True,
        nullable=True,
        index=True,
    )

    city = Column(
        String(100),
        nullable=True,
    )

    otp = Column(
        String(10),
        nullable=True,
    )

    otp_expires_at = Column(
        DateTime,
        nullable=True,
    )

    is_phone_verified = Column(
        Boolean,
        default=False,
        nullable=True,
    )