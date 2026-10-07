from datetime import datetime, timezone

from sqlalchemy import or_, inspect, text, bindparam
from sqlalchemy.orm import Session

from app.models.enquiry import Enquiry
from app.models.booking import Booking
from app.models.chat_message import ChatMessage
from app.models.provider_certification import ProviderCertification
from app.models.favorite import Favorite
from app.models.offer import Offer
from app.models.portfolio import Portfolio
from app.models.provider import Provider
from app.models.review import Review
from app.models.service import Service


def utc_now_naive() -> datetime:
    """Return UTC now without tzinfo for the existing MySQL DATETIME columns."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _delete_provider_records(
    db: Session,
    provider: Provider,
) -> None:
    """Delete provider-owned rows in FK-safe order without committing."""

    provider_id = int(provider.id)

    service_ids = [
        row[0]
        for row in (
            db.query(Service.id)
            .filter(Service.provider_id == provider_id)
            .all()
        )
    ]

    if service_ids:
        db.query(Favorite).filter(
            Favorite.service_id.in_(service_ids)
        ).delete(synchronize_session=False)

        db.query(Offer).filter(
            Offer.service_id.in_(service_ids)
        ).delete(synchronize_session=False)

        db.query(Portfolio).filter(
            Portfolio.service_id.in_(service_ids)
        ).delete(synchronize_session=False)

        db.query(Review).filter(
            or_(
                Review.provider_id == provider_id,
                Review.service_id.in_(service_ids),
            )
        ).delete(synchronize_session=False)
    else:
        db.query(Review).filter(
            Review.provider_id == provider_id
        ).delete(synchronize_session=False)

    db.query(Enquiry).filter(
        Enquiry.provider_id == provider_id
    ).delete(synchronize_session=False)

    db.query(Booking).filter(
        Booking.provider_id == provider_id
    ).delete(synchronize_session=False)

    db.query(ChatMessage).filter(
        ChatMessage.provider_id == provider_id
    ).delete(synchronize_session=False)

    db.query(ProviderCertification).filter(
        ProviderCertification.provider_id == provider_id
    ).delete(synchronize_session=False)

    # Clean legacy tables that may not have SQLAlchemy models.
    inspector = inspect(db.bind)
    table_names = set(inspector.get_table_names())
    if "provider_availability" in table_names:
        columns = {c["name"] for c in inspector.get_columns("provider_availability")}
        if "provider_id" in columns:
            db.execute(text("DELETE FROM provider_availability WHERE provider_id = :provider_id"), {"provider_id": provider_id})
        if service_ids and "service_id" in columns:
            stmt = text("DELETE FROM provider_availability WHERE service_id IN :service_ids").bindparams(bindparam("service_ids", expanding=True))
            db.execute(stmt, {"service_ids": service_ids})

    if "wishlist" in table_names:
        columns = {c["name"] for c in inspector.get_columns("wishlist")}
        if "provider_id" in columns:
            db.execute(text("DELETE FROM wishlist WHERE provider_id = :provider_id"), {"provider_id": provider_id})
        if service_ids and "service_id" in columns:
            stmt = text("DELETE FROM wishlist WHERE service_id IN :service_ids").bindparams(bindparam("service_ids", expanding=True))
            db.execute(stmt, {"service_ids": service_ids})

    db.query(Service).filter(
        Service.provider_id == provider_id
    ).delete(synchronize_session=False)

    db.query(Provider).filter(
        Provider.id == provider_id
    ).delete(synchronize_session=False)


def permanently_delete_provider(
    db: Session,
    provider: Provider,
) -> None:
    """Permanently delete one provider and all provider-owned DB records."""

    try:
        _delete_provider_records(db, provider)
        db.commit()
    except Exception:
        db.rollback()
        raise


def purge_expired_provider_accounts(
    db: Session,
) -> int:
    """Hard-delete provider accounts whose 15-day grace period has expired."""

    now = utc_now_naive()

    expired = (
        db.query(Provider)
        .filter(
            Provider.deletion_requested_at.isnot(None),
            Provider.permanent_delete_at.isnot(None),
            Provider.permanent_delete_at <= now,
        )
        .all()
    )

    if not expired:
        return 0

    try:
        for provider in expired:
            _delete_provider_records(db, provider)

        db.commit()
        return len(expired)
    except Exception:
        db.rollback()
        raise