
import os
import secrets
import re
from typing import Any, Optional
from datetime import timedelta

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.category import Category
from app.models.enquiry import Enquiry
from app.models.favorite import Favorite
from app.models.offer import Offer
from app.models.portfolio import Portfolio
from app.models.provider import Provider
from app.models.provider_certification import ProviderCertification
from app.models.review import Review
from app.models.service import Service
from app.models.user import User
from app.schemas.category_schema import CategorySchema
from app.services.provider_deletion import (
    permanently_delete_provider,
    utc_now_naive,
)
from app.services.rag_index_service import index_service

load_dotenv()

router = APIRouter()


class AdminLoginRequest(BaseModel):
    email: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=256)


class ProviderRejectRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=2000)


class AdminProviderUpdateRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=150)
    phone: str = Field(min_length=10, max_length=15)
    category_id: Optional[int] = None
    city: str = Field(min_length=1, max_length=100)
    service_id: Optional[int] = None
    service_bio: Optional[str] = Field(default=None, max_length=5000)


# ===============================
# ADMIN LOGIN
# POST /api/v1/admin/login
# ===============================
@router.post("/login")
def admin_login(payload: AdminLoginRequest):
    admin_email = os.getenv("ADMIN_EMAIL")
    admin_password = os.getenv("ADMIN_PASSWORD")

    if not admin_email or not admin_password:
        raise HTTPException(
            status_code=500,
            detail="Admin credentials are not configured",
        )

    email_matches = secrets.compare_digest(
        payload.email.strip().lower(),
        admin_email.strip().lower(),
    )

    password_matches = secrets.compare_digest(
        payload.password,
        admin_password,
    )

    if not email_matches or not password_matches:
        raise HTTPException(
            status_code=401,
            detail="Invalid admin email or password",
        )

    return {
        "success": True,
        "message": "Admin login successful",
    }


def _category_name_map(db: Session) -> dict[int, str]:
    return {
        category.id: category.name
        for category in db.query(Category).all()
    }


def _provider_details_payload(
    provider: Provider,
    db: Session,
) -> dict[str, Any]:
    category_names = _category_name_map(db)

    certifications = (
        db.query(ProviderCertification)
        .filter(ProviderCertification.provider_id == provider.id)
        .order_by(ProviderCertification.id.asc())
        .all()
    )

    services = (
        db.query(Service)
        .filter(Service.provider_id == provider.id)
        .order_by(Service.id.asc())
        .all()
    )

    service_payloads: list[dict[str, Any]] = []
    offer_count = 0
    portfolio_count = 0

    for service in services:
        offers = (
            db.query(Offer)
            .filter(Offer.service_id == service.id)
            .order_by(Offer.id.asc())
            .all()
        )

        portfolio_images = (
            db.query(Portfolio)
            .filter(Portfolio.service_id == service.id)
            .order_by(
                Portfolio.sort_order.asc(),
                Portfolio.id.asc(),
            )
            .all()
        )

        offer_count += len(offers)
        portfolio_count += len(portfolio_images)

        service_payloads.append(
            {
                "id": service.id,
                "provider_id": service.provider_id,
                "category_id": service.category_id,
                "approval_status": service.approval_status,
"rejection_reason": service.rejection_reason,
                "category_name": category_names.get(
                    service.category_id,
                    "Uncategorized",
                ),
                "service_name": service.service_name,
                "custom_service_title": service.custom_service_title,
                "service_bio": service.service_bio,
                "experience": service.experience,
                "service_profile_image": service.service_profile_image,
                "is_item_available": bool(service.is_item_available),
                "service_mode": service.service_mode,
                "certificates": service.certificates or [],
                "created_at": service.created_at,
                "updated_at": service.updated_at,
                "offers": [
                    {
                        "id": offer.id,
                        "service_id": offer.service_id,
                        "offer_name": offer.offer_name,
                        "price_min": offer.price_min,
                        "price_max": offer.price_max,
                        "created_at": offer.created_at,
                        "updated_at": offer.updated_at,
                    }
                    for offer in offers
                ],
                "portfolio_images": [
                    {
                        "id": image.id,
                        "service_id": image.service_id,
                        "image_url": image.image_url,
                        "sort_order": image.sort_order,
                        "uploaded_at": image.uploaded_at,
                    }
                    for image in portfolio_images
                ],
            }
        )

    return {
        "id": provider.id,
        "full_name": provider.full_name,
        "phone": provider.phone,
        "email": provider.email,
        "city": provider.city,
        "pin_code": provider.pin_code,
        "category_id": provider.category_id,
        "category_name": category_names.get(
            provider.category_id,
            "Uncategorized",
        ),
        "bio": provider.bio,
        "service_description": provider.service_description,
        "id_type": provider.id_type,
        "id_document_url": provider.id_document_url,
        "status": provider.status,
        "rejection_reason": provider.rejection_reason,
        "is_available": bool(provider.is_available),
        "is_phone_verified": bool(provider.is_phone_verified),
        "avg_rating": provider.avg_rating,
        "ratings_count": provider.ratings_count,
        "completed_enquiries_count": provider.completed_enquiries_count,
        "profile_image": provider.profile_image,
        "created_at": provider.created_at,
        "updated_at": provider.updated_at,
        "deletion_requested_at": provider.deletion_requested_at,
        "permanent_delete_at": provider.permanent_delete_at,
        "deletion_source": provider.deletion_source,
        "is_deleted": provider.deletion_requested_at is not None,
        "service_count": len(service_payloads),
        "offer_count": offer_count,
        "portfolio_count": portfolio_count,
        "certifications": [
            {
                "id": certification.id,
                "provider_id": certification.provider_id,
                "file_url": certification.file_url,
                "file_name": certification.file_name,
                "uploaded_at": certification.uploaded_at,
            }
            for certification in certifications
        ],
        "services": service_payloads,
    }


# ===============================
# GET ALL PROVIDERS
# ===============================
@router.get("/providers")
def get_all_providers(db: Session = Depends(get_db)):
    return (
        db.query(Provider)
        .order_by(Provider.created_at.desc(), Provider.id.desc())
        .all()
    )


# ===============================
# GET DELETED PROVIDERS
# ===============================
@router.get("/providers/deleted")
def get_deleted_providers(db: Session = Depends(get_db)):
    """Return providers deleted by admin and still in the recovery window."""
    return (
        db.query(Provider)
        .filter(Provider.deletion_requested_at.isnot(None))
        .order_by(
            Provider.deletion_requested_at.desc(),
            Provider.id.desc(),
        )
        .all()
    )


# ===============================
# GET COMPLETE PROVIDER DETAILS
# ===============================
@router.get("/providers/{provider_id}/details")
def get_complete_provider_details(
    provider_id: int,
    db: Session = Depends(get_db),
):
    provider = (
        db.query(Provider)
        .filter(Provider.id == provider_id)
        .first()
    )

    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    return _provider_details_payload(provider, db)


# ===============================
# GET BASIC PROVIDER DETAILS
# ===============================
@router.get("/providers/{provider_id}")
def get_provider_details(
    provider_id: int,
    db: Session = Depends(get_db),
):
    provider = (
        db.query(Provider)
        .filter(Provider.id == provider_id)
        .first()
    )

    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    return provider


# ===============================
# UPDATE PROVIDER AS ADMIN
# ===============================
@router.put("/providers/{provider_id}")
def update_provider_as_admin(
    provider_id: int,
    payload: AdminProviderUpdateRequest,
    db: Session = Depends(get_db),
):
    provider = (
        db.query(Provider)
        .filter(Provider.id == provider_id)
        .first()
    )

    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    clean_name = payload.full_name.strip()
    clean_phone = re.sub(r"\s+", "", payload.phone.strip())
    clean_city = payload.city.strip()

    if not clean_name:
        raise HTTPException(status_code=400, detail="Provider name is required")

    if not re.fullmatch(r"[0-9]{10,15}", clean_phone):
        raise HTTPException(
            status_code=400,
            detail="Phone number must contain 10 to 15 digits",
        )

    if not clean_city:
        raise HTTPException(status_code=400, detail="City is required")

    duplicate_phone = (
        db.query(Provider)
        .filter(
            Provider.phone == clean_phone,
            Provider.id != provider_id,
        )
        .first()
    )

    if duplicate_phone:
        raise HTTPException(
            status_code=400,
            detail="This phone number is already registered to another provider",
        )

    if payload.category_id is not None:
        category = (
            db.query(Category)
            .filter(Category.id == payload.category_id)
            .first()
        )

        if not category:
            raise HTTPException(status_code=404, detail="Category not found")

    provider.full_name = clean_name
    provider.phone = clean_phone
    provider.city = clean_city
    provider.category_id = payload.category_id

    if payload.service_id is not None:
        selected_service = (
            db.query(Service)
            .filter(
                Service.id == payload.service_id,
                Service.provider_id == provider_id,
            )
            .first()
        )

        if not selected_service:
            raise HTTPException(
                status_code=404,
                detail="The selected service does not belong to this provider",
            )
    else:
        selected_service = (
            db.query(Service)
            .filter(Service.provider_id == provider_id)
            .order_by(Service.id.asc())
            .first()
        )

    if payload.service_bio is not None:
        clean_service_bio = payload.service_bio.strip()
        provider.service_description = clean_service_bio or None

        if selected_service:
            selected_service.service_bio = clean_service_bio or None

    if selected_service and payload.category_id is not None:
        selected_service.category_id = payload.category_id

    try:
        db.commit()
        db.refresh(provider)

        return {
            "message": (
                "Provider details updated successfully. "
                "The new phone number will be used for future logins."
            ),
            "provider": _provider_details_payload(provider, db),
        }
    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to update provider details",
        ) from error


# ===============================
# APPROVE / RE-APPROVE PROVIDER
# ===============================
@router.put("/providers/{provider_id}/approve")
def approve_provider(
    provider_id: int,
    db: Session = Depends(get_db),
):
    provider = (
        db.query(Provider)
        .filter(Provider.id == provider_id)
        .first()
    )

    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    provider.status = "approved"
    provider.rejection_reason = None

    db.commit()
    db.refresh(provider)

    return {
        "message": "Provider approved successfully",
        "provider": provider,
    }
@router.put("/providers/{provider_id}/services/{service_id}/approve")
def approve_service(
    provider_id: int,
    service_id: int,
    db: Session = Depends(get_db),
):
    service = db.query(Service).filter(
        Service.id == service_id,
        Service.provider_id == provider_id
    ).first()

    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    service.approval_status = "approved"
    service.rejection_reason = None

    db.commit()
    db.refresh(service)

    return {
        "message": "Service approved successfully",
        "service_id": service.id,
        "approval_status": service.approval_status
    }


@router.put("/providers/{provider_id}/services/{service_id}/reject")
def reject_service(
    provider_id: int,
    service_id: int,
    payload: ProviderRejectRequest,
    db: Session = Depends(get_db),
):
    service = db.query(Service).filter(
        Service.id == service_id,
        Service.provider_id == provider_id
    ).first()

    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    reason = payload.reason.strip()

    if not reason:
        raise HTTPException(status_code=400, detail="Rejection reason is required")

    service.approval_status = "rejected"
    service.rejection_reason = reason

    db.commit()
    db.refresh(service)

    return {
        "message": "Service rejected successfully",
        "service_id": service.id,
        "approval_status": service.approval_status
    }

# ===============================
# REJECT PROVIDER
# ===============================
@router.put("/providers/{provider_id}/reject")
def reject_provider(
    provider_id: int,
    payload: ProviderRejectRequest,
    db: Session = Depends(get_db),
):
    provider = (
        db.query(Provider)
        .filter(Provider.id == provider_id)
        .first()
    )

    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    reason = payload.reason.strip()

    if not reason:
        raise HTTPException(status_code=400, detail="Rejection reason is required")

    provider.status = "rejected"
    provider.rejection_reason = reason

    db.commit()
    db.refresh(provider)

    return {
        "message": "Provider rejected successfully",
        "provider": provider,
    }


# ===============================
# SOFT DELETE PROVIDER
# ===============================
@router.delete("/providers/{provider_id}")
def delete_provider_and_related_data(
    provider_id: int,
    db: Session = Depends(get_db),
):
    """Hide provider immediately and retain recovery for 15 days."""
    provider = db.query(Provider).filter(Provider.id == provider_id).first()

    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    if provider.deletion_requested_at is not None:
        return {
            "message": "Provider is already scheduled for deletion.",
            "provider_id": provider.id,
            "deletion_requested_at": provider.deletion_requested_at,
            "permanent_delete_at": provider.permanent_delete_at,
            "is_deleted": True,
        }

    requested_at = utc_now_naive()
    provider.deletion_requested_at = requested_at
    provider.deletion_source = "admin"
    provider.permanent_delete_at = requested_at + timedelta(days=15)

    db.commit()
    db.refresh(provider)

    return {
        "message": (
            "Provider account deleted by admin and scheduled "
            "for permanent deletion in 15 days."
        ),
        "provider_id": provider.id,
        "deletion_requested_at": provider.deletion_requested_at,
        "permanent_delete_at": provider.permanent_delete_at,
        "deletion_source": provider.deletion_source,
        "is_deleted": True,
    }


# ===============================
# RESTORE PROVIDER
# ===============================
@router.put("/providers/{provider_id}/restore")
def restore_provider(
    provider_id: int,
    db: Session = Depends(get_db),
):
    provider = db.query(Provider).filter(Provider.id == provider_id).first()

    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    if provider.deletion_requested_at is None:
        return {
            "message": "Provider account is already active.",
            "provider": provider,
            "is_deleted": False,
        }

    if (
        provider.permanent_delete_at is not None
        and utc_now_naive() >= provider.permanent_delete_at
    ):
        raise HTTPException(
            status_code=410,
            detail="The recovery period has expired. This account can no longer be restored.",
        )

    provider.deletion_requested_at = None
    provider.permanent_delete_at = None
    provider.deletion_source = None

    db.commit()
    db.refresh(provider)

    services = db.query(Service).filter(Service.provider_id == provider.id).all()

    for service in services:
        try:
            index_service(db=db, service=service)
        except Exception as error:
            print(f"RAG restore failed for service {service.id}:", repr(error))
            db.rollback()

    return {
        "message": "Provider account restored successfully.",
        "provider": provider,
        "is_deleted": False,
    }


# ===============================
# PERMANENTLY DELETE PROVIDER
# ===============================
@router.delete("/providers/{provider_id}/permanent")
def permanently_delete_provider_from_admin(
    provider_id: int,
    db: Session = Depends(get_db),
):
    provider = db.query(Provider).filter(Provider.id == provider_id).first()

    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    try:
        permanently_delete_provider(db, provider)
    except Exception as error:
        print("Permanent provider deletion error:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Unable to permanently delete provider and related records.",
        ) from error

    return {
        "message": "Provider account and all related records were permanently deleted.",
        "provider_id": provider_id,
    }


# ===============================
# DASHBOARD STATS
# ===============================
@router.get("/stats")
def admin_stats(db: Session = Depends(get_db)):
    total_users = db.query(User).count()
    total_providers = db.query(Provider).count()

    approved_providers = (
        db.query(Provider)
        .filter(Provider.status == "approved")
        .count()
    )

    rejected_providers = (
        db.query(Provider)
        .filter(Provider.status == "rejected")
        .count()
    )

    pending_providers = (
        db.query(Provider)
        .filter(Provider.status == "pending")
        .count()
    )

    total_services = db.query(Service).count()
    total_categories = db.query(Category).count()

    return {
        "total_users": total_users,
        "total_providers": total_providers,
        "approved_providers": approved_providers,
        "rejected_providers": rejected_providers,
        "pending_providers": pending_providers,
        "total_services": total_services,
        "total_categories": total_categories,
    }


# ===============================
# GET ALL CATEGORIES
# ===============================
@router.get("/categories")
def get_all_categories(db: Session = Depends(get_db)):
    return db.query(Category).order_by(Category.name.asc()).all()


# ===============================
# ADD CATEGORY
# ===============================
@router.post("/categories")
def add_category(
    category: CategorySchema,
    db: Session = Depends(get_db),
):
    existing = (
        db.query(Category)
        .filter(Category.slug == category.slug)
        .first()
    )

    if existing:
        raise HTTPException(status_code=400, detail="Category already exists")

    new_category = Category(
        name=category.name,
        slug=category.slug,
        icon=category.icon,
        image_url=category.image_url,
        description=category.description,
    )

    db.add(new_category)
    db.commit()
    db.refresh(new_category)

    return {
        "message": "Category added successfully",
        "category": new_category,
    }


# ===============================
# UPDATE CATEGORY
# ===============================
@router.put("/categories/{category_id}")
def update_category(
    category_id: int,
    category: CategorySchema,
    db: Session = Depends(get_db),
):
    existing = (
        db.query(Category)
        .filter(Category.id == category_id)
        .first()
    )

    if not existing:
        raise HTTPException(status_code=404, detail="Category not found")

    duplicate_slug = (
        db.query(Category)
        .filter(
            Category.slug == category.slug,
            Category.id != category_id,
        )
        .first()
    )

    if duplicate_slug:
        raise HTTPException(
            status_code=400,
            detail="Another category already uses this name",
        )

    existing.name = category.name
    existing.slug = category.slug
    existing.icon = category.icon
    existing.image_url = category.image_url
    existing.description = category.description

    db.commit()
    db.refresh(existing)

    return {
        "message": "Category updated successfully",
        "category": existing,
    }


# ===============================
# DELETE CATEGORY
# ===============================
@router.delete("/categories/{category_id}")
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
):
    category = (
        db.query(Category)
        .filter(Category.id == category_id)
        .first()
    )

    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    try:
        db.query(Provider).filter(
            Provider.category_id == category_id
        ).update(
            {Provider.category_id: None},
            synchronize_session=False,
        )

        db.query(Service).filter(
            Service.category_id == category_id
        ).update(
            {Service.category_id: None},
            synchronize_session=False,
        )

        db.delete(category)
        db.commit()

        return {
            "success": True,
            "message": "Category deleted successfully",
            "category_id": category_id,
        }

    except Exception as error:
        db.rollback()
        print("Category deletion error:", str(error))

        raise HTTPException(
            status_code=500,
            detail="Unable to delete category",
        ) from error
