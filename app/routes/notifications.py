from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.notification import Notification


router = APIRouter()


# ---------------------------------------------------------
# USER NOTIFICATIONS
# ---------------------------------------------------------

@router.get("/user/{user_id}")
def get_user_notifications(
    user_id: int,
    db: Session = Depends(get_db),
):
    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .all()
    )

    return [
        {
            "id": notification.id,
            "user_id": notification.user_id,
            "provider_id": notification.provider_id,
            "booking_id": notification.booking_id,
            "type": notification.type,
            "title": notification.title,
            "message": notification.message,
            "is_read": notification.is_read,
            "created_at": notification.created_at,
        }
        for notification in notifications
    ]


# ---------------------------------------------------------
# PROVIDER NOTIFICATIONS
# ---------------------------------------------------------

@router.get("/provider/{provider_id}")
def get_provider_notifications(
    provider_id: int,
    db: Session = Depends(get_db),
):
    notifications = (
        db.query(Notification)
        .filter(Notification.provider_id == provider_id)
        .order_by(Notification.created_at.desc())
        .all()
    )

    return [
        {
            "id": notification.id,
            "user_id": notification.user_id,
            "provider_id": notification.provider_id,
            "booking_id": notification.booking_id,
            "type": notification.type,
            "title": notification.title,
            "message": notification.message,
            "is_read": notification.is_read,
            "created_at": notification.created_at,
        }
        for notification in notifications
    ]


# ---------------------------------------------------------
# USER UNREAD COUNT
# ---------------------------------------------------------

@router.get("/user/{user_id}/unread-count")
def get_user_unread_count(
    user_id: int,
    db: Session = Depends(get_db),
):
    count = (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.is_read == False,
        )
        .count()
    )

    return {
        "unread_count": count
    }


# ---------------------------------------------------------
# PROVIDER UNREAD COUNT
# ---------------------------------------------------------

@router.get("/provider/{provider_id}/unread-count")
def get_provider_unread_count(
    provider_id: int,
    db: Session = Depends(get_db),
):
    count = (
        db.query(Notification)
        .filter(
            Notification.provider_id == provider_id,
            Notification.is_read == False,
        )
        .count()
    )

    return {
        "unread_count": count
    }


# ---------------------------------------------------------
# MARK ONE NOTIFICATION AS READ
# ---------------------------------------------------------

@router.patch("/{notification_id}/read")
def mark_notification_as_read(
    notification_id: int,
    db: Session = Depends(get_db),
):
    notification = (
        db.query(Notification)
        .filter(Notification.id == notification_id)
        .first()
    )

    if not notification:
        raise HTTPException(
            status_code=404,
            detail="Notification not found",
        )

    notification.is_read = True

    db.commit()
    db.refresh(notification)

    return {
        "success": True,
        "id": notification.id,
        "is_read": notification.is_read,
    }


# ---------------------------------------------------------
# MARK ALL USER NOTIFICATIONS AS READ
# ---------------------------------------------------------

@router.patch("/user/{user_id}/read-all")
def mark_all_user_notifications_as_read(
    user_id: int,
    db: Session = Depends(get_db),
):
    notifications = (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.is_read == False,
        )
        .all()
    )

    for notification in notifications:
        notification.is_read = True

    db.commit()

    return {
        "success": True,
        "marked_count": len(notifications),
    }


# ---------------------------------------------------------
# MARK ALL PROVIDER NOTIFICATIONS AS READ
# ---------------------------------------------------------

@router.patch("/provider/{provider_id}/read-all")
def mark_all_provider_notifications_as_read(
    provider_id: int,
    db: Session = Depends(get_db),
):
    notifications = (
        db.query(Notification)
        .filter(
            Notification.provider_id == provider_id,
            Notification.is_read == False,
        )
        .all()
    )

    for notification in notifications:
        notification.is_read = True

    db.commit()

    return {
        "success": True,
        "marked_count": len(notifications),
    }


@router.delete("/{notification_id}")
def delete_notification(
    notification_id: int,
    db: Session = Depends(get_db),
):
    notification = (
        db.query(Notification)
        .filter(Notification.id == notification_id)
        .first()
    )

    if not notification:
        raise HTTPException(
            status_code=404,
            detail="Notification not found",
        )

    db.delete(notification)
    db.commit()

    return {
        "success": True,
        "id": notification_id,
    }
