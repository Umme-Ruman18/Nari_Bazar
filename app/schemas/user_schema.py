from pydantic import BaseModel, EmailStr, Field


class UserRegisterSchema(BaseModel):
    full_name: str
    phone: str
    email: EmailStr
    password: str = Field(min_length=8)
