from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db

from app.models.offer import Offer
from app.models.service import Service

from app.schemas.offer_schema import (
    OfferCreate,
    OfferResponse,
    OfferUpdate,
)

from app.services.rag_index_service import index_service


router = APIRouter(
    prefix="/offers",
    tags=["Offers"],
)


# ---------------------------------------------------------
# Create Offer
# ---------------------------------------------------------
@router.post(
    "/",
    status_code=status.HTTP_201_CREATED,
)
def create_offer(
    offer: OfferCreate,
    db: Session = Depends(get_db),
):

    # Check whether service exists
    service = (
        db.query(Service)
        .filter(
            Service.id == offer.service_id
        )
        .first()
    )

    if service is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service not found",
        )

    new_offer = Offer(
        **offer.model_dump()
    )

    try:
        db.add(new_offer)
        db.commit()
        db.refresh(new_offer)

    except Exception:
        db.rollback()
        raise

    # -----------------------------------------------------
    # Refresh RAG document after adding offer
    # -----------------------------------------------------
    try:
        index_service(
            db=db,
            service=service
        )

        print(
            f"RAG document refreshed after "
            f"offer creation for service {service.id}"
        )

    except Exception as error:
        db.rollback()

        print(
            f"RAG refresh failed after offer creation "
            f"for service {service.id}:",
            repr(error)
        )

    return {
        "success": True,
        "message": "Offer created successfully",
        "data": OfferResponse.model_validate(
            new_offer
        ),
    }


# ---------------------------------------------------------
# Get Offers By Service
# ---------------------------------------------------------
@router.get("/bulk")
def get_offers_bulk(
    service_ids: str = Query(
        ...,
        description="Comma-separated list of service IDs",
    ),
    db: Session = Depends(get_db),
):
    try:
        ids = [
            int(raw_id)
            for raw_id in service_ids.split(",")
            if raw_id.strip() != ""
        ]
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="service_ids must be a comma-separated list of integers"
        )

    if not ids:
        return {"success": True, "data": {}}

    offers = (
        db.query(Offer)
        .filter(Offer.service_id.in_(ids))
        .order_by(Offer.service_id, Offer.id.asc())
        .all()
    )

    grouped = {}

    for offer in offers:
        key = str(offer.service_id)

        grouped.setdefault(key, []).append(
            OfferResponse.model_validate(offer).model_dump(mode="json")
        )

    return {"success": True, "data": grouped}


@router.get("/service/{service_id}")
def get_service_offers(
    service_id: int,
    db: Session = Depends(get_db),
):

    offers = (
        db.query(Offer)
        .filter(
            Offer.service_id == service_id
        )
        .order_by(
            Offer.id.asc()
        )
        .all()
    )

    return {
        "success": True,
        "data": [
            OfferResponse.model_validate(offer)
            for offer in offers
        ],
    }


# ---------------------------------------------------------
# Update Offer
# ---------------------------------------------------------
@router.put("/{offer_id}")
def update_offer(
    offer_id: int,
    offer: OfferUpdate,
    db: Session = Depends(get_db),
):

    existing_offer = (
        db.query(Offer)
        .filter(
            Offer.id == offer_id
        )
        .first()
    )

    if existing_offer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Offer not found",
        )

    # Keep service id
    service_id = existing_offer.service_id

    update_data = offer.model_dump(
        exclude_unset=True
    )

    next_min = update_data.get(
        "price_min",
        existing_offer.price_min,
    )

    next_max = update_data.get(
        "price_max",
        existing_offer.price_max,
    )

    # Validate price range
    if next_max < next_min:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "price_max must be greater than or equal "
                "to price_min"
            ),
        )

    # Update fields
    for key, value in update_data.items():
        setattr(
            existing_offer,
            key,
            value
        )

    try:
        db.commit()
        db.refresh(existing_offer)

    except Exception:
        db.rollback()
        raise

    # -----------------------------------------------------
    # Find related service
    # -----------------------------------------------------
    service = (
        db.query(Service)
        .filter(
            Service.id == service_id
        )
        .first()
    )

    # -----------------------------------------------------
    # Refresh RAG after offer update
    # -----------------------------------------------------
    if service:

        try:
            index_service(
                db=db,
                service=service
            )

            print(
                f"RAG document refreshed after "
                f"offer update for service {service.id}"
            )

        except Exception as error:
            db.rollback()

            print(
                f"RAG refresh failed after offer update "
                f"for service {service.id}:",
                repr(error)
            )

    return {
        "success": True,
        "message": "Offer updated successfully",
        "data": OfferResponse.model_validate(
            existing_offer
        ),
    }


# ---------------------------------------------------------
# Delete Offer
# ---------------------------------------------------------
@router.delete("/{offer_id}")
def delete_offer(
    offer_id: int,
    db: Session = Depends(get_db),
):

    existing_offer = (
        db.query(Offer)
        .filter(
            Offer.id == offer_id
        )
        .first()
    )

    if existing_offer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Offer not found",
        )

    # Save service ID before deleting the offer
    service_id = existing_offer.service_id

    try:
        db.delete(existing_offer)
        db.commit()

    except Exception:
        db.rollback()
        raise

    # -----------------------------------------------------
    # Find service after offer deletion
    # -----------------------------------------------------
    service = (
        db.query(Service)
        .filter(
            Service.id == service_id
        )
        .first()
    )

    # -----------------------------------------------------
    # Refresh RAG so deleted offer is also removed
    # from the RAG document
    # -----------------------------------------------------
    if service:

        try:
            index_service(
                db=db,
                service=service
            )

            print(
                f"RAG document refreshed after "
                f"offer deletion for service {service.id}"
            )

        except Exception as error:
            db.rollback()

            print(
                f"RAG refresh failed after offer deletion "
                f"for service {service.id}:",
                repr(error)
            )

    return {
        "success": True,
        "message": "Offer deleted successfully",
    }