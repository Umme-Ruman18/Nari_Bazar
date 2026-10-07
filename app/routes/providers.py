from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db

from app.models.provider import Provider
from app.models.service import Service
from app.models.rag_document import RagDocument

from app.services.provider_deletion import utc_now_naive
from app.services.rag_index_service import index_service
from app.models.provider_certification import ProviderCertification

from app.schemas.provider_schema import (
    ProviderRegisterSchema,
    ProviderUpdateSchema,
    ProviderCertificationCreate,
)

router = APIRouter()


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

    if existing_email:
        raise HTTPException(
            status_code=400,
            detail="Email already registered."
        )

    # -----------------------------------------------------
    # CHECK DUPLICATE PHONE
    # ONLY IF PHONE WAS PROVIDED
    # -----------------------------------------------------

    if provider.phone:

        clean_phone = provider.phone.strip()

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

    else:
        clean_phone = None

    # -----------------------------------------------------
    # CREATE NEW PROVIDER
    # -----------------------------------------------------

    new_provider = Provider(

        full_name=provider.full_name.strip(),

        phone=clean_phone,

        email=clean_email,

        city=provider.city.strip(),

        pin_code=provider.pin_code,

        category_id=provider.category_id,

        bio=provider.bio,

        service_description=provider.service_description,

        id_type=provider.id_type,

        id_document_url=provider.id_document_url,

        profile_image=provider.profile_image,

        status="pending"
    )

    db.add(new_provider)
    db.commit()
    db.refresh(new_provider)

    # No RAG indexing here because provider has no service yet.
    # RAG indexing happens when the service is created.

    return {
        "success": True,
        "message": "Provider registered successfully",
        "provider_id": new_provider.id,
        "provider": new_provider
    }


# =========================================================
# ADD PROVIDER CERTIFICATION
# =========================================================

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
        "provider": existing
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