from pydantic import BaseModel, EmailStr, Field
from typing import Optional


# =========================================================
# PROVIDER REGISTER SCHEMA
# =========================================================

class ProviderRegisterSchema(BaseModel):
    full_name: str

    # Phone is optional because login/verification is email-based.
    phone: Optional[str] = None

    # Email is mandatory for provider registration.
    email: EmailStr

    # Password for email/password login (minimum 8 characters).
    password: str = Field(min_length=8)

    city: str
    pin_code: str

    category_id: int

    bio: Optional[str] = None
    service_description: Optional[str] = None

    id_type: Optional[str] = None
    id_document_url: Optional[str] = None

    # Provider profile/service image uploaded during registration.
    profile_image: Optional[str] = None


# =========================================================
# PROVIDER UPDATE SCHEMA
# =========================================================

class ProviderUpdateSchema(BaseModel):
    full_name: Optional[str] = None

    email: Optional[EmailStr] = None

    category_id: Optional[int] = None

    city: Optional[str] = None
    pin_code: Optional[str] = None

    bio: Optional[str] = None
    service_description: Optional[str] = None

    is_available: Optional[bool] = None

    profile_image: Optional[str] = None


# =========================================================
# PROVIDER CERTIFICATION CREATE SCHEMA
# =========================================================

class ProviderCertificationCreate(BaseModel):
    file_url: str
    file_name: Optional[str] = None
