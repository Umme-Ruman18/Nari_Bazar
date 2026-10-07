from sqlalchemy import (
    Column,
    Integer,
    String,
    Date,
    Time,
    DateTime,
    ForeignKey,
    Numeric,
    Text,
)
from sqlalchemy.sql import func

from app.database import Base


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    provider_id = Column(
        Integer,
        ForeignKey("providers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    service_id = Column(
        Integer,
        ForeignKey("services.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    booking_date = Column(
        Date,
        nullable=False,
        index=True,
    )

    booking_time = Column(
        Time,
        nullable=False,
    )

    booking_status = Column(
        String(30),
        nullable=False,
        default="pending",
        index=True,
    )

    # Groups multiple time-slot rows created from a single
    # "select many slots" booking request.
    #
    # This allows the frontend/backend to treat multiple selected
    # time slots as one booking request, for example:
    # accept, complete, reschedule, or delete the whole group.
    #
    # Older single-slot bookings may have this value as None.
    booking_group_id = Column(
        String(64),
        nullable=True,
        index=True,
    )

    amount = Column(
        Numeric(10, 2),
        nullable=True,
    )

    # Reason provided by the provider when rejecting a booking.
    # This is returned to the customer's dashboard so they can
    # understand why the booking request was declined.
    rejection_reason = Column(
        Text,
        nullable=True,
    )

    # ---------------------------------------------------------
    # RESCHEDULE FIELDS
    # ---------------------------------------------------------

    # Requested new booking date.
    #
    # Mainly used when an already-confirmed booking is being
    # rescheduled and requires provider approval.
    #
    # For pending bookings, the date/time may be changed directly
    # instead of storing a pending reschedule request.
    reschedule_requested_date = Column(
        Date,
        nullable=True,
    )

    # Requested new booking time.
    reschedule_requested_time = Column(
        Time,
        nullable=True,
    )

    # Current state of the reschedule request.
    #
    # Typical value:
    #   "pending"
    #
    # After approval or decline, the backend can clear this value
    # back to None.
    reschedule_status = Column(
        String(30),
        nullable=True,
    )

    # ---------------------------------------------------------
    # TIMESTAMPS
    # ---------------------------------------------------------

    created_at = Column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )

    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Set when the booking/service has been marked as completed.
    completed_at = Column(
        DateTime,
        nullable=True,
    )
