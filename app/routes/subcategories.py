from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.category import Category
from app.models.subcategory import Subcategory

router = APIRouter()


class SubcategoryCreate(BaseModel):
    category_id: int
    name: str = Field(min_length=1, max_length=150)


def _clean_name(name: str) -> str:
    return " ".join(name.split()).strip()


@router.get("/")
def get_all_subcategories(db: Session = Depends(get_db)):
    return db.query(Subcategory).order_by(Subcategory.category_id.asc(), Subcategory.name.asc()).all()


@router.get("/category/{category_id}")
def get_subcategories_by_category(category_id: int, db: Session = Depends(get_db)):
    category = db.query(Category).filter(Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    return db.query(Subcategory).filter(
        Subcategory.category_id == category_id
    ).order_by(Subcategory.name.asc()).all()


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_subcategory(payload: SubcategoryCreate, db: Session = Depends(get_db)):
    name = _clean_name(payload.name)
    if not name:
        raise HTTPException(status_code=400, detail="Subcategory name is required")
    category = db.query(Category).filter(Category.id == payload.category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    existing = db.query(Subcategory).filter(Subcategory.category_id == payload.category_id).all()
    if any(item.name.strip().casefold() == name.casefold() for item in existing):
        raise HTTPException(status_code=400, detail="Subcategory already exists for this category")
    item = Subcategory(category_id=payload.category_id, name=name)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/{subcategory_id}")
def update_subcategory(subcategory_id: int, payload: SubcategoryCreate, db: Session = Depends(get_db)):
    item = db.query(Subcategory).filter(Subcategory.id == subcategory_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Subcategory not found")
    if not db.query(Category).filter(Category.id == payload.category_id).first():
        raise HTTPException(status_code=404, detail="Category not found")
    name = _clean_name(payload.name)
    if not name:
        raise HTTPException(status_code=400, detail="Subcategory name is required")
    others = db.query(Subcategory).filter(
        Subcategory.category_id == payload.category_id,
        Subcategory.id != subcategory_id,
    ).all()
    if any(other.name.strip().casefold() == name.casefold() for other in others):
        raise HTTPException(status_code=400, detail="Subcategory already exists for this category")
    item.category_id = payload.category_id
    item.name = name
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{subcategory_id}")
def delete_subcategory(subcategory_id: int, db: Session = Depends(get_db)):
    item = db.query(Subcategory).filter(Subcategory.id == subcategory_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Subcategory not found")
    db.delete(item)
    db.commit()
    return {"message": "Subcategory deleted successfully"}


@router.get("/{subcategory_id}")
def get_subcategory(subcategory_id: int, db: Session = Depends(get_db)):
    item = db.query(Subcategory).filter(Subcategory.id == subcategory_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Subcategory not found")
    return item
