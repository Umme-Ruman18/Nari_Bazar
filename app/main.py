from app.routes.availability import router as availability_router
from app.routes.notifications import router as notification_router
from app.routes.bookings import router as booking_router
from app.routes.recommendations import router as recommendations_router
from app.routes.chat import router as chat_router
from app.routes.favorite import router as favorite_router
from app.routes.offers import router as offer_router
from app.routes.review import router as review_router
from app.routes.admin import router as admin_router
from app.routes.services import router as service_router
from app.routes.portfolio import router as portfolio_router
from app.routes.enquiry import router as enquiry_router
from app.routes.categories import router as category_router
from app.routes.providers import router as provider_router
from app.routes.users import router as user_router
from app.routes.auth import router as auth_router
from app.routes.upload import router as upload_router
from app.routes.subcategories import router as subcategory_router
from app.models.provider_certification import ProviderCertification
from app.services.provider_deletion import purge_expired_provider_accounts
from app.models.rag_document import RagDocument
from app.models.notification import Notification
from app.models.booking import Booking
from app.models.chat_message import ChatMessage
from app.models.otp import OTPToken
from app.models.review_image import ReviewImage
from app.models.user_profile import UserProfile
from app.models.user import User
from app.models.favorite import Favorite
from app.models.offer import Offer
from app.models.review import Review
from app.models.service import Service
from app.models.portfolio import Portfolio
from app.models.enquiry import Enquiry
from app.models.category import Category
from app.models.provider import Provider
from app.routes.rag import router as rag_router
from app.database import Base, SessionLocal, engine
from sqlalchemy import inspect, text
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI
from pathlib import Path
from contextlib import suppress
import asyncio


# ---------------------------------------------------------
# Import models so SQLAlchemy knows about every table
# ---------------------------------------------------------


# ---------------------------------------------------------
# Import routers
# ---------------------------------------------------------


# ---------------------------------------------------------
# PostgreSQL must be running for database operations
# ---------------------------------------------------------


# ---------------------------------------------------------
# Create database tables
# ---------------------------------------------------------
#
# IMPORTANT:
# All models must be imported BEFORE create_all().
#
# This will create tables that do not already exist.
# It will NOT delete or replace your existing tables/data.
#
# This is also what creates the new rag_documents table.
# ---------------------------------------------------------

Base.metadata.create_all(bind=engine)

Booking.__table__.create(bind=engine, checkfirst=True)


# ---------------------------------------------------------
# Provider deletion columns
# ---------------------------------------------------------

def ensure_provider_deletion_columns():
    """Add the 30-day deletion columns to an existing providers table."""

    inspector = inspect(engine)

    if "providers" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("providers")
    }

    statements = []

    if "deletion_requested_at" not in existing_columns:
        statements.append(
            "ALTER TABLE providers "
            "ADD COLUMN deletion_requested_at TIMESTAMP NULL"
        )

    if "permanent_delete_at" not in existing_columns:
        statements.append(
            "ALTER TABLE providers "
            "ADD COLUMN permanent_delete_at TIMESTAMP NULL"
        )

    if not statements:
        return

    with engine.begin() as connection:
        for statement in statements:
            connection.execute(text(statement))


# create_all() does not ALTER an existing table, so add the two columns once
# for databases that were created before this feature existed.
ensure_provider_deletion_columns()


# ---------------------------------------------------------
# Enquiry service column
# ---------------------------------------------------------

def ensure_enquiry_service_column():
    """Add service_id to older enquiries tables for service-wise enquiries."""

    inspector = inspect(engine)

    if "enquiries" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("enquiries")
    }

    if "service_id" in existing_columns:
        return

    with engine.begin() as connection:
        connection.execute(
            text(
                "ALTER TABLE enquiries "
                "ADD COLUMN service_id INTEGER NULL"
            )
        )


ensure_enquiry_service_column()


# ---------------------------------------------------------
# Service subcategory list column
# ---------------------------------------------------------

def ensure_service_subcategories_column():
    """Add the JSON subcategory list used by provider registration/dashboard."""

    inspector = inspect(engine)

    if "services" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("services")
    }

    if "sub_categories" in existing_columns:
        return

    with engine.begin() as connection:
        connection.execute(
            text(
                "ALTER TABLE services "
                "ADD COLUMN sub_categories JSON NULL"
            )
        )


ensure_service_subcategories_column()


# ---------------------------------------------------------
# Service certificates column
# ---------------------------------------------------------

def ensure_service_certificates_column():
    """Add the optional JSON list of service certificate image URLs."""

    inspector = inspect(engine)

    if "services" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("services")
    }

    if "certificates" in existing_columns:
        return

    with engine.begin() as connection:
        connection.execute(
            text(
                "ALTER TABLE services "
                "ADD COLUMN certificates JSON NULL"
            )
        )


ensure_service_certificates_column()


# ---------------------------------------------------------
# Booking group id column (multi-slot bookings)
# ---------------------------------------------------------

def ensure_booking_group_column():
    """Add booking_group_id to older bookings tables.

    Rows created before this feature existed will simply have a NULL
    group id, which the frontend treats as "a group of one".
    """

    inspector = inspect(engine)

    if "bookings" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("bookings")
    }

    if "booking_group_id" in existing_columns:
        return

    with engine.begin() as connection:
        connection.execute(
            text(
                "ALTER TABLE bookings "
                "ADD COLUMN booking_group_id VARCHAR(64) NULL"
            )
        )


ensure_booking_group_column()


# ---------------------------------------------------------
# Booking rejection reason column
# ---------------------------------------------------------

def ensure_booking_rejection_reason_column():
    """Add rejection_reason to older bookings tables so a provider's
    decline reason can be stored and shown back to the customer."""

    inspector = inspect(engine)

    if "bookings" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("bookings")
    }

    if "rejection_reason" in existing_columns:
        return

    with engine.begin() as connection:
        connection.execute(
            text(
                "ALTER TABLE bookings "
                "ADD COLUMN rejection_reason TEXT NULL"
            )
        )


ensure_booking_rejection_reason_column()


# ---------------------------------------------------------
# Booking reschedule-request columns
# ---------------------------------------------------------

def ensure_booking_reschedule_columns():
    """Add the columns that back a customer's "change slot" request on an
    already-confirmed booking, so it can await the provider's approval."""

    inspector = inspect(engine)

    if "bookings" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("bookings")
    }

    with engine.begin() as connection:
        if "reschedule_requested_date" not in existing_columns:
            connection.execute(
                text(
                    "ALTER TABLE bookings "
                    "ADD COLUMN reschedule_requested_date DATE NULL"
                )
            )

        if "reschedule_requested_time" not in existing_columns:
            connection.execute(
                text(
                    "ALTER TABLE bookings "
                    "ADD COLUMN reschedule_requested_time TIME NULL"
                )
            )

        if "reschedule_status" not in existing_columns:
            connection.execute(
                text(
                    "ALTER TABLE bookings "
                    "ADD COLUMN reschedule_status VARCHAR(20) NULL"
                )
            )


ensure_booking_reschedule_columns()


# ---------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------

app = FastAPI(
    title="Nari Bazar API",
    description="Backend APIs for the Nari Bazar platform",
    version="1.0.0",
)


# ---------------------------------------------------------
# CORS
# ---------------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------
# 30-day provider deletion cleanup
# ---------------------------------------------------------

_provider_cleanup_task = None


async def cleanup_expired_provider_accounts_loop():
    while True:
        db = SessionLocal()

        try:
            deleted_count = purge_expired_provider_accounts(db)

            if deleted_count:
                print(
                    f"Permanently deleted {deleted_count} "
                    "expired provider account(s)."
                )

        except Exception as error:
            print(
                "Provider deletion cleanup failed:",
                repr(error),
            )

        finally:
            db.close()

        await asyncio.sleep(60 * 60)


@app.on_event("startup")
async def start_provider_deletion_cleanup():
    global _provider_cleanup_task

    _provider_cleanup_task = asyncio.create_task(
        cleanup_expired_provider_accounts_loop()
    )


@app.on_event("shutdown")
async def stop_provider_deletion_cleanup():
    global _provider_cleanup_task

    if _provider_cleanup_task is None:
        return

    _provider_cleanup_task.cancel()

    with suppress(asyncio.CancelledError):
        await _provider_cleanup_task


# ---------------------------------------------------------
# Static files used by existing public assets. User/provider/admin
# uploads are handled by app.routes.upload and stored in Cloudinary.
# ---------------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent

app.mount(
    "/static",
    StaticFiles(directory=str(BASE_DIR / "static")),
    name="static",
)


# ---------------------------------------------------------
# API routers
# ---------------------------------------------------------

app.include_router(
    auth_router,
    prefix="/api/v1/auth",
    tags=["Authentication"],
)

app.include_router(
    upload_router,
    prefix="/api/v1/upload",
    tags=["Upload"],
)

# Subcategories (the dashboard service form loads these per category).
app.include_router(
    subcategory_router,
    prefix="/api/v1/subcategories",
    tags=["Subcategories"],
)

app.include_router(
    user_router,
    prefix="/api/v1/users",
    tags=["Users"],
)

app.include_router(
    provider_router,
    prefix="/api/v1/providers",
    tags=["Providers"],
)

app.include_router(
    category_router,
    prefix="/api/v1/categories",
    tags=["Categories"],
)

app.include_router(
    enquiry_router,
    prefix="/api/v1/enquiries",
    tags=["Enquiries"],
)

app.include_router(
    portfolio_router,
    prefix="/api/v1/portfolio",
    tags=["Portfolio"],
)

app.include_router(
    service_router,
    prefix="/api/v1/services",
    tags=["Services"],
)

app.include_router(
    admin_router,
    prefix="/api/v1/admin",
    tags=["Admin"],
)

app.include_router(
    review_router,
    prefix="/api/v1/reviews",
    tags=["Reviews"],
)

app.include_router(
    recommendations_router,
    prefix="/api/v1/recommendations",
    tags=["Recommendations"],
)


# offer_router already has prefix="/offers".
# Therefore adding "/api/v1" here creates "/api/v1/offers".
app.include_router(
    offer_router,
    prefix="/api/v1",
)


app.include_router(
    favorite_router,
    prefix="/api/v1/favorites",
    tags=["Favorites"],
)

app.include_router(
    rag_router,
    prefix="/api/v1/rag",
    tags=["RAG"]
)


app.include_router(
    chat_router,
    prefix="/api/v1/chat",
    tags=["Chat"],
)

app.include_router(
    booking_router,
    prefix="/api/v1/bookings",
    tags=["Bookings"],
)

app.include_router(
    notification_router,
    prefix="/api/v1/notifications",
    tags=["Notifications"],
)

app.include_router(
    availability_router,
    prefix="/api/v1/availability",
    tags=["Availability"],
)


# ---------------------------------------------------------
# Root
# ---------------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "NaariBazar Backend Running",
    }