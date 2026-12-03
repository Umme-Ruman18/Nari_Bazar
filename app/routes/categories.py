from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db

from app.models.category import Category
from app.models.subcategory import Subcategory
from app.models.service import Service

from app.schemas.category_schema import CategorySchema

from app.services.rag_index_service import index_service


router = APIRouter()


# ---------------------------------------------------------
# Create Category
# ---------------------------------------------------------
@router.post("/")
def create_category(
    category: CategorySchema,
    db: Session = Depends(get_db)
):

    existing_category = (
        db.query(Category)
        .filter(
            Category.name == category.name
        )
        .first()
    )

    if existing_category:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Category already exists"
        )

    new_category = Category(
        name=category.name,
        slug=category.slug,
        icon=category.icon,
        image_url=category.image_url,
        description=category.description
    )

    db.add(new_category)
    db.commit()
    db.refresh(new_category)

    return {
        "message": "Category created successfully",
        "category": new_category
    }


# ---------------------------------------------------------
# Get All Categories
# ---------------------------------------------------------
@router.get("/")
def get_categories(db: Session = Depends(get_db)):
    return (
        db.query(Category)
        .filter(Category.is_active == True)
        .order_by(Category.id.asc())
        .all()
    )

# ---------------------------------------------------------
# Update Category
# ---------------------------------------------------------
@router.put("/{category_id}")
def update_category(
    category_id: int,
    category: CategorySchema,
    db: Session = Depends(get_db)
):

    existing_category = (
        db.query(Category)
        .filter(
            Category.id == category_id
        )
        .first()
    )

    if not existing_category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found"
        )

    existing_category.name = category.name
    existing_category.slug = category.slug
    existing_category.icon = category.icon
    existing_category.image_url = category.image_url
    existing_category.description = category.description

    db.commit()
    db.refresh(existing_category)

    # -----------------------------------------------------
    # Refresh all RAG documents under this category
    # -----------------------------------------------------
    services = (
        db.query(Service)
        .filter(
            Service.category_id == category_id
        )
        .all()
    )

    for service in services:
        try:
            index_service(
                db=db,
                service=service
            )

        except Exception as error:
            db.rollback()

            print(
                f"RAG refresh failed for service "
                f"{service.id} after category update:",
                repr(error)
            )

    return {
        "message": "Category updated successfully",
        "category": existing_category
    }


# ---------------------------------------------------------
# Delete Category
# ---------------------------------------------------------
@router.delete("/{category_id}")
def delete_category(
    category_id: int,
    db: Session = Depends(get_db)
):

    category = (
        db.query(Category)
        .filter(
            Category.id == category_id
        )
        .first()
    )

    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found"
        )

    # Remove subcategories first because each one references this category.
    db.query(Subcategory).filter(
        Subcategory.category_id == category_id
    ).delete(synchronize_session=False)

    # Get services using this category
    services = (
        db.query(Service)
        .filter(
            Service.category_id == category_id
        )
        .all()
    )

    # Remove category reference before deleting category
    for service in services:
        service.category_id = None

    db.delete(category)
    db.commit()

    # -----------------------------------------------------
    # Refresh affected RAG documents
    # -----------------------------------------------------
    for service in services:
        try:
            index_service(
                db=db,
                service=service
            )

        except Exception as error:
            db.rollback()

            print(
                f"RAG refresh failed for service "
                f"{service.id} after category deletion:",
                repr(error)
            )

    return {
        "message": "Category deleted successfully"
    }