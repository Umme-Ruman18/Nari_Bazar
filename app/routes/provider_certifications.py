from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.provider import Provider
from app.models.provider_certification import ProviderCertification

router = APIRouter()


def serialize_certification(certification):
    return {
        "id": certification.id,
        "provider_id": certification.provider_id,
        "file_url": certification.file_url,
        "file_name": certification.file_name,
        "uploaded_at": certification.uploaded_at,
    }


# List a provider's certificates.
# Adding a certificate remains available through POST /providers/{id}/certifications.
@router.get("/provider/{provider_id}")
def list_provider_certifications(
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
        raise HTTPException(status_code=404, detail="Provider not found")

    certifications = (
        db.query(ProviderCertification)
        .filter(ProviderCertification.provider_id == provider_id)
        .order_by(ProviderCertification.id.asc())
        .all()
    )

    return {"data": [serialize_certification(item) for item in certifications]}


# Remove one certificate.
@router.delete("/{certification_id}")
def delete_provider_certification(
    certification_id: int,
    provider_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    certification = (
        db.query(ProviderCertification)
        .filter(ProviderCertification.id == certification_id)
        .first()
    )

    if not certification:
        raise HTTPException(status_code=404, detail="Certificate not found")

    if provider_id is not None and certification.provider_id != provider_id:
        raise HTTPException(
            status_code=403,
            detail="This certificate belongs to a different provider.",
        )

    db.delete(certification)
    db.commit()

    return {"message": "Certificate removed successfully"}
