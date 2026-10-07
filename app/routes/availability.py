from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.booking_availability import compute_busy_hours_map


router = APIRouter()


@router.get("/provider/{provider_id}")
def get_provider_availability(
    provider_id: int,
    db: Session = Depends(get_db),
):
    """
    Return currently busy booking hours for a provider.

    Response format:
    {
        "data": {
            "2026-09-30": [10, 11, 15],
            "2026-10-01": [9, 14]
        }
    }
    """

    busy_hours = compute_busy_hours_map(
        db=db,
        provider_id=provider_id,
    )

    return {
        "data": busy_hours
    }
