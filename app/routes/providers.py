from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pwdlib import PasswordHash

from app.database import get_db

from app.models.provider import Provider
from app.models.service import Service
from app.models.category import Category
from app.models.rag_document import RagDocument

from app.services.provider_deletion import utc_now_naive
from app.services.rag_index_service import index_service
from app.models.provider_certification import ProviderCertification
from app.models.notification import (
    ADMIN_NEW_PROVIDER,
    create_admin_notification,
)

from app.schemas.provider_schema import (
    ProviderRegisterSchema,
    ProviderUpdateSchema,
    ProviderCertificationCreate,
)

router = APIRouter()
password_hasher = PasswordHash.recommended()


def provider_to_dict(p: Provider) -> dict:
    return {
        "id": p.id,
        "full_name": p.full_name,
        "phone": p.phone,
        "email": p.email,
        "city": p.city,
        "pin_code": p.pin_code,
        "category_id": p.category_id,
        "bio": p.bio,
        "service_description": p.service_description,
        "id_type": str(p.id_type) if p.id_type else None,
        "id_document_url": p.id_document_url,
        "status": str(p.status) if p.status else "pending",
        "rejection_reason": p.rejection_reason,
        "is_available": bool(p.is_available) if p.is_available is not None else True,
        "is_phone_verified": bool(p.is_phone_verified) if p.is_phone_verified is not None else False,
        "avg_rating": float(p.avg_rating) if p.avg_rating is not None else 0.0,
        "ratings_count": p.ratings_count or 0,
        "completed_enquiries_count": p.completed_enquiries_count or 0,
        "profile_image": p.profile_image,
        "created_at": p.created_at.isoformat() if p.created_at and hasattr(p.created_at, 'isoformat') else (str(p.created_at) if p.created_at else None),
        "updated_at": p.updated_at.isoformat() if p.updated_at and hasattr(p.updated_at, 'isoformat') else (str(p.updated_at) if p.updated_at else None),
    }


# =========================================================
# REGISTER PROVIDER
# =========================================================

@router.post("/register")
def register_provider(
    provider: ProviderRegisterSchema,
    db: Session = Depends(get_db)
):

    # -----------------------------------------------------
    # CLEAN EMAIL
    # -----------------------------------------------------

    clean_email = str(
        provider.email
    ).strip().lower()

    # Hash the password before storing it.
    hashed_password = password_hasher.hash(provider.password)

    # -----------------------------------------------------
    # CHECK DUPLICATE EMAIL
    # -----------------------------------------------------

    existing_email = (
        db.query(Provider)
        .filter(
            Provider.email == clean_email
        )
        .first()
    )

    if provider.phone:
        clean_phone = provider.phone.strip()
    else:
        clean_phone = None

    # -----------------------------------------------------
    # CHECK CATEGORY VALIDITY
    # -----------------------------------------------------

    valid_category_id = provider.category_id
    if valid_category_id is not None:
        cat_exists = (
            db.query(Category)
            .filter(Category.id == valid_category_id)
            .first()
        )
        if not cat_exists:
            valid_category_id = None

    if existing_email:
        existing_service_count = (
            db.query(Service)
            .filter(Service.provider_id == existing_email.id)
            .count()
        )
        if existing_service_count == 0 and existing_email.status == "pending":
            existing_email.full_name = provider.full_name.strip()
            existing_email.phone = clean_phone
            existing_email.city = provider.city.strip()
            existing_email.pin_code = provider.pin_code
            existing_email.category_id = valid_category_id
            existing_email.bio = provider.bio
            existing_email.service_description = provider.service_description
            existing_email.id_type = provider.id_type
            existing_email.id_document_url = provider.id_document_url
            existing_email.profile_image = provider.profile_image
            existing_email.password_hash = hashed_password

            try:
                db.commit()
                db.refresh(existing_email)
            except Exception as exc:
                db.rollback()
                raise HTTPException(status_code=400, detail=f"Unable to update provider account: {str(exc)}")

            return {
                "success": True,
                "message": "Provider record updated successfully",
                "provider_id": existing_email.id,
                "provider": provider_to_dict(existing_email)
            }

        raise HTTPException(
            status_code=400,
            detail="Email already registered."
        )

    if clean_phone:
        existing_phone = (
            db.query(Provider)
            .filter(
                Provider.phone == clean_phone
            )
            .first()
        )

        if existing_phone:
            raise HTTPException(
                status_code=400,
                detail="Phone number already registered."
            )

    # -----------------------------------------------------
    # CREATE NEW PROVIDER
    # -----------------------------------------------------

    new_provider = Provider(

        full_name=provider.full_name.strip(),

        phone=clean_phone,

        email=clean_email,

        password_hash=hashed_password,

        city=provider.city.strip(),

        pin_code=provider.pin_code,

        category_id=valid_category_id,

        bio=provider.bio,

        service_description=provider.service_description,

        id_type=provider.id_type,

        id_document_url=provider.id_document_url,

        profile_image=provider.profile_image,

        status="pending"
    )

    try:
        db.add(new_provider)
        db.commit()
        db.refresh(new_provider)
    except Exception as exc:
        db.rollback()
        print("Provider registration commit error:", repr(exc))
        raise HTTPException(
            status_code=400,
            detail=f"Unable to register provider account: {str(exc)}"
        )

    # Tell the admin a new provider is waiting for review.
    create_admin_notification(
        db,
        base_type=ADMIN_NEW_PROVIDER,
        title="New provider registered",
        message=(
            f"{new_provider.full_name} from {new_provider.city} has "
            "registered and is waiting for approval."
        ),
        provider_id=new_provider.id,
    )

    # No RAG indexing here because provider has no service yet.
    # RAG indexing happens when the service is created.

    return {
        "success": True,
        "message": "Provider registered successfully",
        "provider_id": new_provider.id,
        "provider": provider_to_dict(new_provider)
    }


# =========================================================
# ADD PROVIDER CERTIFICATION
# =========================================================

@router.get("/check-phone")
def check_provider_phone(
    phone: str,
    email: str | None = None,
    db: Session = Depends(get_db)
):
    """Lets the registration form detect a duplicate phone number early
    (step 1) instead of failing at the final submit."""
    clean_phone = phone.strip()

    if not clean_phone:
        return {"exists": False}

    existing = (
        db.query(Provider)
        .filter(Provider.phone == clean_phone)
        .first()
    )

    if existing and email:
        # Same email re-registering (update path) is not a conflict.
        if (existing.email or "").strip().lower() == email.strip().lower():
            return {"exists": False}

    return {"exists": existing is not None}


@router.post("/{provider_id}/certifications")
def add_provider_certification(
    provider_id: int,
    certification: ProviderCertificationCreate,
    db: Session = Depends(get_db),
):
    """
    Save a certification URL that has already been uploaded to Cloudinary.

    The actual file upload is handled by:
        POST /api/v1/upload

    This endpoint only stores the returned Cloudinary secure URL
    against the provider.
    """

    provider = (
        db.query(Provider)
        .filter(Provider.id == provider_id)
        .first()
    )

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Provider not found",
        )

    file_url = str(
        certification.file_url or ""
    ).strip()

    if not file_url:
        raise HTTPException(
            status_code=400,
            detail="Certification file URL is required.",
        )

    file_name = None

    if certification.file_name:
        file_name = str(
            certification.file_name
        ).strip() or None

    new_certification = ProviderCertification(
        provider_id=provider_id,
        file_url=file_url,
        file_name=file_name,
    )

    db.add(new_certification)
    db.commit()
    db.refresh(new_certification)

    return {
        "success": True,
        "message": "Certification saved successfully",
        "data": {
            "id": new_certification.id,
            "provider_id": new_certification.provider_id,
            "file_url": new_certification.file_url,
            "file_name": new_certification.file_name,
            "uploaded_at": new_certification.uploaded_at,
        },
    }


# =========================================================
# GET PROVIDER CERTIFICATIONS
# =========================================================

@router.get("/{provider_id}/certifications")
def get_provider_certifications(
    provider_id: int,
    db: Session = Depends(get_db),
):
    """
    Return all certification files saved for one provider.
    """

    provider = (
        db.query(Provider)
        .filter(Provider.id == provider_id)
        .first()
    )

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Provider not found",
        )

    certifications = (
        db.query(ProviderCertification)
        .filter(
            ProviderCertification.provider_id == provider_id
        )
        .order_by(ProviderCertification.id.asc())
        .all()
    )

    return {
        "success": True,
        "data": [
            {
                "id": certification.id,
                "provider_id": certification.provider_id,
                "file_url": certification.file_url,
                "file_name": certification.file_name,
                "uploaded_at": certification.uploaded_at,
            }
            for certification in certifications
        ],
    }


# =========================================================
# GET PROVIDER ACCOUNT
# INCLUDING SOFT-DELETED ACCOUNTS
# =========================================================

@router.get("/account/{provider_id}")
def get_provider_account(
    provider_id: int,
    db: Session = Depends(get_db),
):
    provider = db.query(
        Provider
    ).filter(
        Provider.id == provider_id
    ).first()

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Provider account not found"
        )

    return provider


# =========================================================
# GET PROVIDERS
# =========================================================

@router.get("/")
def get_providers(
    city: str = None,
    category_id: int = None,
    db: Session = Depends(get_db)
):

    query = db.query(Provider).filter(
        Provider.deletion_requested_at.is_(None)
    )

    if city:
        query = query.filter(
            Provider.city == city
        )

    if category_id:
        query = query.filter(
            Provider.category_id == category_id
        )

    return query.all()


# =========================================================
# FEATURED PROVIDERS
# =========================================================

@router.get("/featured")
def get_featured_providers(
    db: Session = Depends(get_db)
):

    return (
        db.query(Provider)
        .filter(
            Provider.status == "approved",
            Provider.deletion_requested_at.is_(None),
        )
        .limit(6)
        .all()
    )


# =========================================================
# GET PROVIDER BY ID
# =========================================================

@router.get("/{provider_id}")
def get_provider(
    provider_id: int,
    db: Session = Depends(get_db)
):

    provider = (
        db.query(Provider)
        .filter(
            Provider.id == provider_id,
            Provider.deletion_requested_at.is_(None),
        )
        .first()
    )

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Provider not found"
        )

    return provider


# =========================================================
# UPDATE PROVIDER
# =========================================================

@router.put("/{provider_id}")
def update_provider(
    provider_id: int,
    provider: ProviderUpdateSchema,
    db: Session = Depends(get_db)
):

    existing = (
        db.query(Provider)
        .filter(
            Provider.id == provider_id,
            Provider.deletion_requested_at.is_(None),
        )
        .first()
    )

    if not existing:
        raise HTTPException(
            status_code=404,
            detail="Provider not found"
        )

    update_data = provider.model_dump(
        exclude_unset=True
    )

    # -----------------------------------------------------
    # NORMALIZE EMAIL
    # -----------------------------------------------------

    if (
        "email" in update_data
        and update_data["email"] is not None
    ):

        clean_email = str(
            update_data["email"]
        ).strip().lower()

        duplicate_email = (
            db.query(Provider)
            .filter(
                Provider.email == clean_email,
                Provider.id != provider_id
            )
            .first()
        )

        if duplicate_email:
            raise HTTPException(
                status_code=400,
                detail="Email already registered."
            )

        update_data["email"] = clean_email

    # -----------------------------------------------------
    # UPDATE PROVIDER FIELDS
    # -----------------------------------------------------

    for field, value in update_data.items():
        setattr(
            existing,
            field,
            value
        )

    db.commit()
    db.refresh(existing)

    # -----------------------------------------------------
    # REFRESH ALL RAG DOCUMENTS FOR THIS PROVIDER
    # -----------------------------------------------------

    services = (
        db.query(Service)
        .filter(
            Service.provider_id == provider_id
        )
        .all()
    )

    for service in services:

        try:
            index_service(
                db=db,
                service=service
            )

            print(
                f"RAG document refreshed for service "
                f"{service.id} after provider update"
            )

        except Exception as error:

            db.rollback()

            print(
                f"RAG refresh failed for service "
                f"{service.id} after provider update:",
                repr(error)
            )

    return {
        "success": True,
        "message": "Provider updated successfully",
        "provider": provider_to_dict(existing)
    }


# =========================================================
# DELETE PROVIDER
# =========================================================

@router.delete("/{provider_id}")
def delete_provider(
    provider_id: int,
    db: Session = Depends(get_db)
):

    provider = (
        db.query(Provider)
        .filter(
            Provider.id == provider_id
        )
        .first()
    )

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Provider not found"
        )

    # -----------------------------------------------------
    # SOFT DELETE PROVIDER
    # -----------------------------------------------------

    if provider.deletion_requested_at is None:

        requested_at = utc_now_naive()

        provider.deletion_requested_at = requested_at
        provider.deletion_source = "provider"

        provider.permanent_delete_at = (
            requested_at
            + timedelta(days=30)
        )

        # -------------------------------------------------
        # REMOVE PROVIDER'S SERVICES FROM RAG IMMEDIATELY
        # -------------------------------------------------

        service_ids = [
            row[0]
            for row in (
                db.query(Service.id)
                .filter(
                    Service.provider_id == provider_id
                )
                .all()
            )
        ]

        if service_ids:

            db.query(RagDocument).filter(
                RagDocument.document_type == "service",
                RagDocument.source_id.in_(service_ids)
            ).delete(
                synchronize_session=False
            )

        db.commit()
        db.refresh(provider)

    return {
        "success": True,
        "message": (
            "Provider account scheduled for "
            "permanent deletion in 30 days"
        ),
        "provider_id": provider.id,
        "deletion_requested_at": (
            provider.deletion_requested_at
        ),
        "permanent_delete_at": (
            provider.permanent_delete_at
        ),
    }