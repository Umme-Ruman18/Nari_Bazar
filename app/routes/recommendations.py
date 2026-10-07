from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

from app.database import get_db
from app.models.booking import Booking
from app.models.service import Service
from app.models.provider import Provider
from app.models.category import Category


router = APIRouter()


def format_category(category):
    return {
        "id": category.id,
        "name": category.name,
        "slug": category.slug,
        "image": category.image_url,
        "description": category.description,
        "type": "category",
    }


def format_service(service, category):
    return {
        "id": service.id,
        "provider_id": service.provider_id,
        "category_id": service.category_id,
        "service_name": service.service_name,
        "name": (
            service.custom_service_title
            or service.service_name
            or "Service"
        ),
        "description": (
            service.service_bio
            or (category.description if category else None)
            or "Quality service for you"
        ),
        "image": (
            service.service_profile_image
            or (category.image_url if category else None)
        ),
        "category": (
            category.name
            if category
            else "Services"
        ),
        "categorySlug": (
            category.slug
            if category
            else None
        ),
        "type": "service",
    }


def get_category_recommendations(
    db,
    category_ids,
    used_service_ids,
    limit=4,
):
    """
    First try services from the user's previous categories.
    Previously used services are excluded.
    """

    if not category_ids:
        return []

    rows = (
        db.query(
            Service,
            Category,
            func.count(Booking.id).label("booking_count"),
        )
        .join(
            Provider,
            Provider.id == Service.provider_id,
        )
        .outerjoin(
            Category,
            Category.id == Service.category_id,
        )
        .outerjoin(
            Booking,
            Booking.service_id == Service.id,
        )
        .filter(
            Service.category_id.in_(category_ids),
            Service.is_item_available.is_(True),
            Provider.deletion_requested_at.is_(None),
            Category.is_active.is_(True),
        )
        .group_by(
            Service.id,
            Category.id,
        )
        .order_by(
            desc("booking_count"),
            Service.created_at.desc(),
        )
        .all()
    )

    recommendations = []

    for service, category, booking_count in rows:

        # Don't show a service the user already completed
        if service.id in used_service_ids:
            continue

        recommendations.append(
            format_service(
                service,
                category,
            )
        )

        if len(recommendations) >= limit:
            break

    return recommendations


def get_fallback_recommendations(
    db,
    used_service_ids,
    existing_service_ids,
    limit=4,
):
    """
    If previous categories don't have enough services,
    fill the remaining recommendation slots with other
    popular active services.
    """

    remaining = limit - len(existing_service_ids)

    if remaining <= 0:
        return []

    rows = (
        db.query(
            Service,
            Category,
            func.count(Booking.id).label("booking_count"),
        )
        .join(
            Provider,
            Provider.id == Service.provider_id,
        )
        .outerjoin(
            Category,
            Category.id == Service.category_id,
        )
        .outerjoin(
            Booking,
            Booking.service_id == Service.id,
        )
        .filter(
            Service.is_item_available.is_(True),
            Provider.deletion_requested_at.is_(None),
            Category.is_active.is_(True),
        )
        .group_by(
            Service.id,
            Category.id,
        )
        .order_by(
            desc("booking_count"),
            Service.created_at.desc(),
        )
        .all()
    )

    recommendations = []

    for service, category, booking_count in rows:

        # Don't repeat completed services
        if service.id in used_service_ids:
            continue

        # Don't repeat services already added
        if service.id in existing_service_ids:
            continue

        recommendations.append(
            format_service(
                service,
                category,
            )
        )

        existing_service_ids.add(service.id)

        if len(recommendations) >= remaining:
            break

    return recommendations


@router.get("/")
def get_recommendations(
    user_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
):

    # =========================================================
    # 1. GET USER'S COMPLETED SERVICE HISTORY
    # =========================================================

    used_service_ids = []

    if user_id is not None:

        history_rows = (
            db.query(
                Booking.service_id
            )
            .join(
                Service,
                Service.id == Booking.service_id,
            )
            .join(
                Provider,
                Provider.id == Service.provider_id,
            )
            .filter(
                Booking.user_id == user_id,
                Booking.booking_status == "completed",
                Service.is_item_available.is_(True),
                Provider.deletion_requested_at.is_(None),
            )
            .order_by(
                Booking.created_at.desc(),
            )
            .all()
        )

        for row in history_rows:

            service_id = row[0]

            if service_id not in used_service_ids:
                used_service_ids.append(service_id)

    # =========================================================
    # 2. NO HISTORY
    # =========================================================

    if not used_service_ids:

        popular_category_rows = (
            db.query(
                Category,
                func.count(Booking.id).label("usage_count"),
            )
            .outerjoin(
                Service,
                Service.category_id == Category.id,
            )
            .outerjoin(
                Booking,
                Booking.service_id == Service.id,
            )
            .filter(
                Category.is_active.is_(True),
            )
            .group_by(
                Category.id,
            )
            .order_by(
                desc("usage_count"),
                Category.name.asc(),
            )
            .limit(4)
            .all()
        )

        categories = [
            row[0]
            for row in popular_category_rows
        ]

        # If there are fewer than 4 popular categories,
        # fill with active categories.
        if len(categories) < 4:

            existing_category_ids = {
                category.id
                for category in categories
            }

            remaining_categories = (
                db.query(Category)
                .filter(
                    Category.is_active.is_(True),
                    ~Category.id.in_(existing_category_ids)
                    if existing_category_ids
                    else True,
                )
                .order_by(
                    Category.name.asc(),
                )
                .limit(
                    4 - len(categories)
                )
                .all()
            )

            categories.extend(
                remaining_categories
            )

        return {
            "has_history": False,
            "type": "categories",
            "title": "Recommended for You",
            "subtitle": "Explore services you may love",
            "items": [
                format_category(category)
                for category in categories[:4]
            ],
        }

    # =========================================================
    # 3. GET CATEGORIES FROM USER'S PREVIOUS SERVICES
    # =========================================================

    previous_category_rows = (
        db.query(
            Service.category_id
        )
        .filter(
            Service.id.in_(used_service_ids),
            Service.category_id.isnot(None),
        )
        .distinct()
        .all()
    )

    category_ids = [
        row[0]
        for row in previous_category_rows
    ]

    # =========================================================
    # 4. RECOMMEND OTHER SERVICES FROM SAME CATEGORIES
    # =========================================================

    recommended_services = get_category_recommendations(
        db=db,
        category_ids=category_ids,
        used_service_ids=set(used_service_ids),
        limit=4,
    )

    # IDs already recommended
    recommended_ids = {
        service["id"]
        for service in recommended_services
    }

    # =========================================================
    # 5. IF SAME CATEGORY HAS LESS THAN 4,
    #    FILL REMAINING SLOTS WITH OTHER POPULAR SERVICES
    # =========================================================

    if len(recommended_services) < 4:

        fallback_services = get_fallback_recommendations(
            db=db,
            used_service_ids=set(used_service_ids),
            existing_service_ids=recommended_ids,
            limit=4,
        )

        recommended_services.extend(
            fallback_services
        )

    # =========================================================
    # 6. RETURN 4 SERVICE RECOMMENDATIONS
    # =========================================================

    return {
        "has_history": True,
        "type": "services",
        "title": "Based on your previous services",
        "subtitle": "You may also like these services",
        "items": recommended_services[:4],
    }