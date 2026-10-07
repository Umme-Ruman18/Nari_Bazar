from sqlalchemy.orm import Session

from app.models.provider import Provider
from app.models.service import Service
from app.models.category import Category
from app.models.offer import Offer
from app.models.rag_document import RagDocument
from app.services.embedding_service import create_embedding


def build_service_document(
    provider: Provider,
    service: Service,
    category: Category | None,
    offers: list[Offer],
) -> str:

    category_name = category.name if category else "Not specified"

    offer_lines = []

    for offer in offers:
        offer_lines.append(
            f"- {offer.offer_name}: "
            f"₹{offer.price_min} to ₹{offer.price_max}"
        )

    offers_text = (
        "\n".join(offer_lines)
        if offer_lines
        else "No offers available"
    )

    provider_available = (
        "Yes"
        if provider.is_available
        else "No"
    )

    service_available = (
        "Yes"
        if service.is_item_available
        else "No"
    )

    service_mode = (
        service.service_mode
        if service.service_mode
        else "Not specified"
    )

    document = f"""
Provider Name: {provider.full_name}
Provider City: {provider.city}
Provider Pin Code: {provider.pin_code or "Not specified"}

Category: {category_name}

Service Name: {service.service_name}
Custom Service Title: {service.custom_service_title or "Not specified"}

Provider Bio:
{provider.bio or "Not available"}

Provider Service Description:
{provider.service_description or "Not available"}

Service Bio:
{service.service_bio or "Not available"}

Experience in this field:
{service.experience or "Not provided"}

Service Mode: {service_mode}

Provider Available: {provider_available}
Service Available: {service_available}

Offers / Packages:
{offers_text}
"""

    return document.strip()


def index_service(
    db: Session,
    service: Service,
):
    provider = (
        db.query(Provider)
        .filter(
            Provider.id == service.provider_id
        )
        .first()
    )

    if not provider:
        return None

    category = None

    if service.category_id:
        category = (
            db.query(Category)
            .filter(
                Category.id == service.category_id
            )
            .first()
        )

    offers = (
        db.query(Offer)
        .filter(
            Offer.service_id == service.id
        )
        .all()
    )

    content = build_service_document(
        provider=provider,
        service=service,
        category=category,
        offers=offers,
    )

    embedding = create_embedding(content)

    existing_document = (
        db.query(RagDocument)
        .filter(
            RagDocument.document_type == "service",
            RagDocument.source_id == service.id,
        )
        .first()
    )

    if existing_document:
        existing_document.content = content
        existing_document.embedding = embedding

        db.commit()
        db.refresh(existing_document)

        return existing_document

    new_document = RagDocument(
        document_type="service",
        source_id=service.id,
        content=content,
        embedding=embedding,
    )

    db.add(new_document)
    db.commit()
    db.refresh(new_document)

    return new_document


def index_all_services(db: Session):
    services = db.query(Service).all()

    indexed_count = 0

    for service in services:
        try:
            document = index_service(
                db=db,
                service=service,
            )

            if document:
                indexed_count += 1

        except Exception as error:
            db.rollback()

            print(
                f"Failed to index service "
                f"{service.id}:",
                repr(error)
            )

    return indexed_count