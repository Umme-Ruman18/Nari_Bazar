from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.portfolio import Portfolio
from app.models.service import Service
from app.schemas.portfolio_schema import PortfolioUploadSchema, PortfolioUpdateSchema

router = APIRouter()


# ----------------------------
# Upload Portfolio Image
# ----------------------------
@router.post("/upload")
def upload_portfolio(
    data: PortfolioUploadSchema,
    db: Session = Depends(get_db)
):
    service = db.query(Service).filter(
        Service.id == data.service_id
    ).first()

    if not service:
        raise HTTPException(
            status_code=404,
            detail="Service not found"
        )

    portfolio = Portfolio(
        service_id=data.service_id,
        image_url=data.image_url,
        sort_order=data.sort_order
    )

    db.add(portfolio)
    db.commit()
    db.refresh(portfolio)

    return {
        "success": True,
        "message": "Portfolio uploaded successfully",
        "data": {
            "id": portfolio.id,
            "service_id": portfolio.service_id,
            "image_url": portfolio.image_url,
            "sort_order": portfolio.sort_order,
        }
    }


# ----------------------------
# Get Portfolio Images by Service
# (used by Provider Dashboard — each service card shows only its own
# portfolio samples)
# ----------------------------
@router.get("/service/{service_id}")
def get_service_portfolio(
    service_id: int,
    db: Session = Depends(get_db)
):
    images = (
        db.query(Portfolio)
        .filter(Portfolio.service_id == service_id)
        .order_by(Portfolio.sort_order)
        .all()
    )

    data = [
        {
            "id": img.id,
            "service_id": img.service_id,
            "image_url": img.image_url,
            "sort_order": img.sort_order,
        }
        for img in images
    ]

    return {"success": True, "data": data}


# ----------------------------
# Get Portfolio Images for MULTIPLE Services at once
# (used by Explore / Provider Profile so that loading a page of many
# service cards doesn't fire one /portfolio/service/{id} request per
# card. Pass a comma-separated list of service IDs.)
# ----------------------------
@router.get("/bulk")
def get_portfolio_bulk(
    service_ids: str = Query(
        ...,
        description="Comma-separated list of service IDs",
    ),
    db: Session = Depends(get_db)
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

    images = (
        db.query(Portfolio)
        .filter(Portfolio.service_id.in_(ids))
        .order_by(Portfolio.service_id, Portfolio.sort_order)
        .all()
    )

    grouped = {}

    for img in images:
        key = str(img.service_id)

        grouped.setdefault(key, []).append({
            "id": img.id,
            "service_id": img.service_id,
            "image_url": img.image_url,
            "sort_order": img.sort_order,
        })

    return {"success": True, "data": grouped}


# ----------------------------
# Get Portfolio Images by Provider
# (used by public Provider Profile page — combines images across all of
# that provider's services)
# ----------------------------
@router.get("/provider/{provider_id}")
def get_provider_portfolio(
    provider_id: int,
    db: Session = Depends(get_db)
):
    services = db.query(Service).filter(
        Service.provider_id == provider_id
    ).all()

    if not services:
        return {"success": True, "data": []}

    service_ids = [s.id for s in services]

    images = (
        db.query(Portfolio)
        .filter(Portfolio.service_id.in_(service_ids))
        .order_by(Portfolio.service_id, Portfolio.sort_order)
        .all()
    )

    data = [
        {
            "id": img.id,
            "service_id": img.service_id,
            "image_url": img.image_url,
            "sort_order": img.sort_order,
        }
        for img in images
    ]

    return {"success": True, "data": data}


# ----------------------------
# Update Portfolio Image (re-order and/or swap the file on an existing
# row). Used by the Provider Dashboard's service edit form so that
# reordering / keeping an existing portfolio image updates it in place
# instead of the old approach, which could only ever ADD new images and
# silently dropped any edit (remove/reorder) a provider made to images
# that were already saved.
# ----------------------------
@router.put("/{image_id}")
def update_portfolio(
    image_id: int,
    data: PortfolioUpdateSchema,
    db: Session = Depends(get_db)
):
    image = db.query(Portfolio).filter(
        Portfolio.id == image_id
    ).first()

    if not image:
        raise HTTPException(
            status_code=404,
            detail="Portfolio image not found"
        )

    if data.image_url is not None:
        image.image_url = data.image_url
    if data.sort_order is not None:
        image.sort_order = data.sort_order

    db.commit()
    db.refresh(image)

    return {
        "success": True,
        "message": "Portfolio image updated successfully",
        "data": {
            "id": image.id,
            "service_id": image.service_id,
            "image_url": image.image_url,
            "sort_order": image.sort_order,
        }
    }


# ----------------------------
# Delete Portfolio Image
# ----------------------------
@router.delete("/{image_id}")
def delete_portfolio(
    image_id: int,
    db: Session = Depends(get_db)
):
    image = db.query(Portfolio).filter(
        Portfolio.id == image_id
    ).first()

    if not image:
        raise HTTPException(
            status_code=404,
            detail="Portfolio image not found"
        )

    db.delete(image)
    db.commit()

    return {
        "success": True,
        "message": "Portfolio image deleted successfully"
    }