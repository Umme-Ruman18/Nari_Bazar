from pydantic import BaseModel


class SubcategoryResponseSchema(BaseModel):
    id: int
    category_id: int
    name: str

    class Config:
        from_attributes = True