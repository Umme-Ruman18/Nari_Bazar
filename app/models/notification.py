from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.sql import func

from app.database import Base


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)

    # Notification receiver.
    # Normally only one of user_id / provider_id is set.
    # ADMIN notifications leave BOTH empty and use an "ADMIN_..." type
    # (see the helpers at the bottom of this file).
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )

    provider_id = Column(
        Integer,
        ForeignKey("providers.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )

    # Optional booking related to this notification.
    booking_id = Column(
        Integer,
        ForeignKey("bookings.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Notification type.
    # Examples:
    # NEW_BOOKING
    # BOOKING_ACCEPTED
    # BOOKING_REJECTED
    # BOOKING_CANCELLED
    # PROVIDER_AVAILABLE
    # BOOKING_REMINDER
    type = Column(
        String(50),
        nullable=False,
        index=True,
    )

    title = Column(
        String(255),
        nullable=False,
    )

    message = Column(
        Text,
        nullable=False,
    )

    is_read = Column(
        Boolean,
        nullable=False,
        default=False,
        index=True,
    )

    created_at = Column(
        DateTime,
        server_default=func.now(),
        nullable=False,
        index=True,
    )


# ---------------------------------------------------------
# ADMIN NOTIFICATIONS
#
# The admin is not a row in the users / providers tables, so admin
# notifications have user_id = NULL and provider_id = NULL and a type
# that starts with "ADMIN_". No database change is needed: the provider
# (and service) the notification points to are stored inside the type
# column, like this:
#
#   ADMIN_NEW_PROVIDER:<provider_id>
#   ADMIN_NEW_SERVICE:<provider_id>:<service_id>
#
# parse_admin_type() turns that back into separate values for the API.
# ---------------------------------------------------------

ADMIN_TYPE_PREFIX = "ADMIN_"
ADMIN_NEW_PROVIDER = "ADMIN_NEW_PROVIDER"
ADMIN_NEW_SERVICE = "ADMIN_NEW_SERVICE"


def build_admin_type(base_type, provider_id=None, service_id=None):
    parts = [base_type]
    if provider_id is not None:
        parts.append(str(provider_id))
        if service_id is not None:
            parts.append(str(service_id))
    return ":".join(parts)


def parse_admin_type(raw_type):
    """Return (base_type, provider_id, service_id) from a stored type."""
    parts = str(raw_type or "").split(":")

    def to_int(index):
        try:
            return int(parts[index])
        except (IndexError, ValueError):
            return None

    return parts[0], to_int(1), to_int(2)


def create_admin_notification(
    db,
    base_type,
    title,
    message,
    provider_id=None,
    service_id=None,
):
    """
    Create one notification for the admin.

    Never raises: a failed notification must not break provider
    registration or service creation, so errors are only printed.
    """
    try:
        notification = Notification(
            user_id=None,
            provider_id=None,
            type=build_admin_type(base_type, provider_id, service_id),
            title=str(title)[:255],
            message=str(message),
            is_read=False,
        )
        db.add(notification)
        db.commit()
        return notification
    except Exception as error:
        db.rollback()
        print("Admin notification failed:", repr(error))
        return None