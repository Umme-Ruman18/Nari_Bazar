from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db

from app.models.service import Service
from app.models.provider import Provider
from app.models.category import Category
from app.models.subcategory import Subcategory
from app.models.rag_document import RagDocument
from app.models.notification import (
    ADMIN_NEW_SERVICE,
    create_admin_notification,
)

from app.models.favorite import Favorite
from app.models.offer import Offer
from app.models.portfolio import Portfolio
from app.models.review import Review
from app.models.enquiry import Enquiry

from app.schemas.service_schema import (
    ServiceCreateSchema,
    ServiceUpdateSchema,
)

from app.services.rag_index_service import index_service


router = APIRouter()


def normalize_subcategory_names(values):
    if not values:
        return []

    result = []
    for value in values:
        name = str(value or "").strip()
        if name and name not in result:
            result.append(name)
    return result


def normalize_certificate_urls(values):
    """Clean the optional list of service certificate image URLs."""
    if not values:
        return []

    result = []
    for value in values:
        url = str(value or "").strip()
        if url and url not in result:
            result.append(url)
    return result[:10]


def attach_subcategory_name(service):
    if service is None:
        return service

    primary_name = None
    if service.subcategory_id is not None:
        subcategory = getattr(service, "subcategory", None)
        if subcategory is not None:
            primary_name = subcategory.name

    stored_names = normalize_subcategory_names(
        getattr(service, "sub_categories", None)
    )

    # Older rows only have subcategory_id. Expose that value in the same
    # array shape used by registration so the dashboard can edit old data too.
    if not stored_names and primary_name:
        stored_names = [primary_name]

    service.subcategory_name = primary_name
    service.sub_categories = stored_names
    service.certificates = normalize_certificate_urls(
        getattr(service, "certificates", None)
    )
    return service


def resolve_subcategory_data(db, category_id, requested_names, fallback_id=None):
    names = normalize_subcategory_names(requested_names)
    selected_id = fallback_id

    if names:
        # Validate every named subcategory that already exists under the
        # selected category. Custom registration names remain valid and are
        # stored even when there is no matching master row yet.
        rows = []
        if category_id is not None:
            rows = (
                db.query(Subcategory)
                .filter(Subcategory.category_id == category_id)
                .all()
            )

        by_name = {
            str(row.name).strip().lower(): row
            for row in rows
            if row.name
        }

        matched_ids = [
            by_name[name.lower()].id
            for name in names
            if name.lower() in by_name
        ]

        if matched_ids:
            selected_id = matched_ids[0]

        return names, selected_id

    if selected_id is not None:
        subcategory = (
            db.query(Subcategory)
            .filter(Subcategory.id == selected_id)
            .first()
        )
        if not subcategory:
            raise HTTPException(
                status_code=404,
                detail="Subcategory not found",
            )
        if category_id is not None and subcategory.category_id != category_id:
            raise HTTPException(
                status_code=400,
                detail="Selected subcategory does not belong to the selected category.",
            )
        return [subcategory.name], selected_id

    return [], None


# ---------------------------------------------------------
# Create Service
# ---------------------------------------------------------
@router.post("/")
def create_service(
    service: ServiceCreateSchema,
    db: Session = Depends(get_db),
):
    provider = (
        db.query(Provider)
        .filter(
            Provider.id == service.provider_id,
            Provider.deletion_requested_at.is_(None),
        )
        .first()
    )

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Provider not found",
        )

    if service.category_id is not None:
        category = (
            db.query(Category)
            .filter(Category.id == service.category_id)
            .first()
        )

        if not category:
            raise HTTPException(
                status_code=404,
                detail="Category not found",
            )

    subcategory_names, primary_subcategory_id = resolve_subcategory_data(
        db,
        service.category_id,
        service.sub_categories,
        service.subcategory_id,
    )

    new_service = Service(
        provider_id=service.provider_id,
        category_id=service.category_id,
        subcategory_id=primary_subcategory_id,
        sub_categories=subcategory_names,
        service_name=service.service_name,
        custom_service_title=service.custom_service_title,
        service_bio=service.service_bio,
        experience=service.experience,
        service_profile_image=service.service_profile_image,
        is_item_available=service.is_item_available,
        service_mode=service.service_mode,
        certificates=normalize_certificate_urls(service.certificates),
    )

    db.add(new_service)
    db.commit()
    db.refresh(new_service)

    # Tell the admin when an EXISTING (approved) provider adds a service.
    # Services added while the provider is still pending belong to the
    # registration, which the admin is already notified about.
    if str(provider.status or "").strip().lower() == "approved":
        service_label = (
            new_service.custom_service_title or new_service.service_name
        )
        create_admin_notification(
            db,
            base_type=ADMIN_NEW_SERVICE,
            title="New service added",
            message=(
                f"{provider.full_name} added a new service: {service_label}."
            ),
            provider_id=provider.id,
            service_id=new_service.id,
        )

    try:
        index_service(
            db=db,
            service=new_service,
        )
        print(f"RAG document created for service {new_service.id}")
    except Exception as error:
        db.rollback()
        print(
            f"RAG indexing failed for service {new_service.id}:",
            repr(error),
        )

    return {
        "message": "Service Added Successfully",
        "data": attach_subcategory_name(new_service),
    }


# ---------------------------------------------------------
# Get All Services
# ---------------------------------------------------------
@router.get("/")
def get_all_services(
    db: Session = Depends(get_db),
):
    services = (
        db.query(Service)
        .join(
            Provider,
            Provider.id == Service.provider_id,
        )
        .filter(
            Provider.deletion_requested_at.is_(None)
        )
        .all()
    )

    return [attach_subcategory_name(service) for service in services]


# ---------------------------------------------------------
# Get Services By Provider
# ---------------------------------------------------------
@router.get("/provider/{provider_id}")
def get_services_by_provider(
    provider_id: int,
    db: Session = Depends(get_db),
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
            detail="Provider not found",
        )

    services = (
        db.query(Service)
        .filter(
            Service.provider_id == provider_id
        )
        .all()
    )

    return [attach_subcategory_name(service) for service in services]


# ---------------------------------------------------------
# Get Single Service
# ---------------------------------------------------------
@router.get("/{service_id}")
def get_service(
    service_id: int,
    db: Session = Depends(get_db),
):
    service = (
        db.query(Service)
        .join(
            Provider,
            Provider.id == Service.provider_id,
        )
        .filter(
            Service.id == service_id,
            Provider.deletion_requested_at.is_(None),
        )
        .first()
    )

    if not service:
        raise HTTPException(
            status_code=404,
            detail="Service not found",
        )

    return attach_subcategory_name(service)


# ---------------------------------------------------------
# Update Service
# ---------------------------------------------------------
@router.put("/{service_id}")
def update_service(
    service_id: int,
    service: ServiceUpdateSchema,
    db: Session = Depends(get_db),
):
    db_service = (
        db.query(Service)
        .join(
            Provider,
            Provider.id == Service.provider_id,
        )
        .filter(
            Service.id == service_id,
            Provider.deletion_requested_at.is_(None),
        )
        .first()
    )

    if not db_service:
        raise HTTPException(
            status_code=404,
            detail="Service not found",
        )

    if service.category_id is not None:
        category = (
            db.query(Category)
            .filter(Category.id == service.category_id)
            .first()
        )

        if not category:
            raise HTTPException(
                status_code=404,
                detail="Category not found",
            )

        db_service.category_id = service.category_id

    requested_subcategory_names = service.sub_categories
    if requested_subcategory_names is not None:
        subcategory_names, primary_subcategory_id = resolve_subcategory_data(
            db,
            service.category_id if service.category_id is not None else db_service.category_id,
            requested_subcategory_names,
            service.subcategory_id,
        )
        db_service.sub_categories = subcategory_names
        db_service.subcategory_id = primary_subcategory_id
    elif service.subcategory_id is not None:
        subcategory_names, primary_subcategory_id = resolve_subcategory_data(
            db,
            service.category_id if service.category_id is not None else db_service.category_id,
            [],
            service.subcategory_id,
        )
        db_service.sub_categories = subcategory_names
        db_service.subcategory_id = primary_subcategory_id
    elif "subcategory_id" in service.model_fields_set:
        db_service.subcategory_id = None
        db_service.sub_categories = []

    db_service.service_name = service.service_name
    db_service.custom_service_title = service.custom_service_title
    db_service.service_bio = service.service_bio
    db_service.experience = service.experience
    db_service.service_profile_image = service.service_profile_image
    db_service.is_item_available = service.is_item_available
    db_service.service_mode = service.service_mode

    # Certificates are optional. Only touch them when the request actually
    # sends the field, so availability toggles etc. never wipe them.
    if "certificates" in service.model_fields_set and service.certificates is not None:
        db_service.certificates = normalize_certificate_urls(service.certificates)

    db.commit()
    db.refresh(db_service)

    try:
        index_service(
            db=db,
            service=db_service,
        )
        print(f"RAG document updated for service {db_service.id}")
    except Exception as error:
        db.rollback()
        print(
            f"RAG update failed for service {db_service.id}:",
            repr(error),
        )

    return {
        "message": "Service Updated Successfully",
        "data": attach_subcategory_name(db_service),
    }


# ---------------------------------------------------------
# Delete Service
# ---------------------------------------------------------
@router.delete("/{service_id}")
def delete_service(
    service_id: int,
    db: Session = Depends(get_db),
):
    service = (
        db.query(Service)
        .join(
            Provider,
            Provider.id == Service.provider_id,
        )
        .filter(
            Service.id == service_id,
            Provider.deletion_requested_at.is_(None),
        )
        .first()
    )

    if not service:
        raise HTTPException(
            status_code=404,
            detail="Service not found",
        )

    deleted_service_id = service.id

    try:
        db.query(Favorite).filter(
            Favorite.service_id == deleted_service_id
        ).delete(
            synchronize_session=False
        )

        db.query(Offer).filter(
            Offer.service_id == deleted_service_id
        ).delete(
            synchronize_session=False
        )

        db.query(Portfolio).filter(
            Portfolio.service_id == deleted_service_id
        ).delete(
            synchronize_session=False
        )

        db.query(Review).filter(
            Review.service_id == deleted_service_id
        ).delete(
            synchronize_session=False
        )

        db.query(Enquiry).filter(
            Enquiry.service_id == deleted_service_id
        ).delete(
            synchronize_session=False
        )

        db.query(RagDocument).filter(
            RagDocument.document_type == "service",
            RagDocument.source_id == deleted_service_id
        ).delete(
            synchronize_session=False
        )

        db.delete(service)
        db.commit()

        print(
            f"Service {deleted_service_id} and all related records deleted successfully"
        )

        return {
            "message": "Service Deleted Successfully"
        }

    except Exception as error:
        db.rollback()

        print(
            f"Failed to delete service {deleted_service_id}:",
            repr(error)
        )

        raise HTTPException(
            status_code=500,
            detail="Failed to delete service"
        )