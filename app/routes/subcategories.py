from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.category import Category
from app.models.subcategory import Subcategory


router = APIRouter()


@router.get("/")
def get_all_subcategories(db: Session = Depends(get_db)):
    return (
        db.query(Subcategory)
        .order_by(Subcategory.category_id.asc(), Subcategory.name.asc())
        .all()
    )


@router.get("/category/{category_id}")
def get_subcategories_by_category(
    category_id: int,
    db: Session = Depends(get_db),
):
    category = (
        db.query(Category)
        .filter(Category.id == category_id)
        .first()
    )

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found",
        )

    return (
        db.query(Subcategory)
        .filter(Subcategory.category_id == category_id)
        .order_by(Subcategory.name.asc())
        .all()
    )


@router.get("/{subcategory_id}")
def get_subcategory(
    subcategory_id: int,
    db: Session = Depends(get_db),
):
    subcategory = (
        db.query(Subcategory)
        .filter(Subcategory.id == subcategory_id)
        .first()
    )

    if not subcategory:
        raise HTTPException(
            status_code=404,
            detail="Subcategory not found",
        )

    return subcategory
