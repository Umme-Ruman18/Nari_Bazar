from typing import List, Optional

from pydantic import BaseModel, Field

class ServiceCreateSchema(BaseModel):
    provider_id: int
    category_id: Optional[int] = None
    subcategory_id: Optional[int] = None
    sub_categories: List[str] = Field(default_factory=list)

    service_name: str
    custom_service_title: Optional[str] = None
    service_bio: Optional[str] = None
    experience: Optional[str] = None
    service_profile_image: Optional[str] = None
    is_item_available: bool = True
    service_mode: Optional[str] = None
    certificates: List[str] = Field(default_factory=list)


class ServiceUpdateSchema(BaseModel):
    category_id: Optional[int] = None
    subcategory_id: Optional[int] = None
    sub_categories: Optional[List[str]] = None

    service_name: str
    custom_service_title: Optional[str] = None
    service_bio: Optional[str] = None
    experience: Optional[str] = None
    service_profile_image: Optional[str] = None
    is_item_available: bool = True
    service_mode: Optional[str] = None
    # Omitted (None) = keep the certificates already saved on the service.
    certificates: Optional[List[str]] = None