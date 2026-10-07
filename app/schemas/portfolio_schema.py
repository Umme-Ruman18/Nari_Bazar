from pydantic import BaseModel
from typing import Optional


class PortfolioUploadSchema(BaseModel):
    service_id: int
    image_url: str
    sort_order: Optional[int] = 0


class PortfolioUpdateSchema(BaseModel):
    # Both optional — the edit form uses this to re-order an existing
    # image (sort_order) and/or, in future, swap its file (image_url)
    # without deleting + recreating the row.
    image_url: Optional[str] = None
    sort_order: Optional[int] = None


class PortfolioResponse(BaseModel):
    id: int
    service_id: int
    image_url: str
    sort_order: int

    class Config:
        from_attributes = True