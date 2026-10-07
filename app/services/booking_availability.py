from sqlalchemy.orm import Session

from app.models.booking import Booking


# Statuses that should block a slot from being booked again / show as busy.
ACTIVE_BOOKING_STATUSES = (
    "pending",
    "confirmed",
)


def compute_busy_hours_map(
    db: Session,
    provider_id: int,
) -> dict:
    """
    Return:

        {
            "YYYY-MM-DD": [hour, hour, ...]
        }

    for every active booking of the provider.
    """

    bookings = (
        db.query(Booking)
        .filter(
            Booking.provider_id == provider_id,
            Booking.booking_status.in_(
                ACTIVE_BOOKING_STATUSES
            ),
        )
        .all()
    )

    busy_map: dict[str, set] = {}

    for booking in bookings:

        if (
            not booking.booking_date
            or booking.booking_time is None
        ):
            continue

        date_key = booking.booking_date.isoformat()

        busy_map.setdefault(
            date_key,
            set(),
        ).add(
            booking.booking_time.hour
        )

    return {
        date_key: sorted(hours)
        for date_key, hours in busy_map.items()
    }
