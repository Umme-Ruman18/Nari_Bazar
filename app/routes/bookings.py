from datetime import datetime, timedelta, timezone

from uuid import uuid4


from fastapi import APIRouter, Depends, HTTPException

from sqlalchemy.exc import SQLAlchemyError

from sqlalchemy.orm import Session


from app.database import get_db

from app.models.booking import Booking

from app.models.notification import Notification

from app.models.category import Category

from app.models.provider import Provider

from app.models.service import Service

from app.models.user import User

from app.schemas.booking_schema import (

    BookingCreate,

    BookingGroupRescheduleDecision,

    BookingGroupRescheduleRequest,

    BookingRescheduleDecision,

    BookingRescheduleRequest,

    BookingStatusUpdate,

    BookingUserActionRequest,

)

from app.services.booking_availability import ACTIVE_BOOKING_STATUSES

from app.services.email_notification_service import (

    send_provider_booking_email,

    send_user_booking_status_email,

)


router = APIRouter()


# ============================================================================

# TIME / BOOKING RULES

# ============================================================================


# Bookings are entered/displayed in IST throughout the app.

# The server may run in UTC, so all time-based booking rules use IST.

def _now_ist() -> datetime:

    return (

        datetime.now(timezone.utc).replace(tzinfo=None)

        + timedelta(hours=5, minutes=30)

    )


# A slot can only be booked/rescheduled if it starts at least
# 24 hours in the future.
MIN_BOOKING_LEAD_TIME = timedelta(hours=24)


def _assert_slot_lead_time(

    booking_date,

    booking_time,

    label: str = "slot",

):
    """Raise 400 if the slot is less than 24 hours from now."""

    slot_datetime = datetime.combine(booking_date, booking_time)

    if slot_datetime - _now_ist() < MIN_BOOKING_LEAD_TIME:

        raise HTTPException(

            status_code=400,

            detail=(

                f"The {label} at {booking_time.strftime('%H:%M')} "

                f"on {booking_date} is too soon — bookings must be made "

                "at least 24 hours in advance."

            ),

        )


# Statuses that can permanently be removed from the customer's dashboard.
TERMINAL_BOOKING_STATUSES = (

    "rejected",

    "completed",

    "cancelled",

)


ACTION_STATUS_MAP = {

    "confirm": "confirmed",

    "complete": "completed",

    "cancel": "cancelled",

    # Provider-initiated decline.

    "reject": "rejected",

}


# ============================================================================

# SERIALIZATION

# ============================================================================


def _serialize_booking(

    booking: Booking,

    db: Session,

) -> dict:
    """

    Flatten a Booking row together with related service/provider/user

    information expected by the frontend.

    """

    service = (

        db.query(Service)

        .filter(Service.id == booking.service_id)

        .first()

    )

    provider = (

        db.query(Provider)

        .filter(Provider.id == booking.provider_id)

        .first()

    )

    user = (

        db.query(User)

        .filter(User.id == booking.user_id)

        .first()

    )

    # Category

    category_name = None

    if service and service.category_id:

        category = (

            db.query(Category)

            .filter(Category.id == service.category_id)

            .first()

        )

        if category:

            category_name = category.name

    # Service name

    service_name = None

    if service:

        service_name = (

            service.custom_service_title

            or service.service_name

        )

    # Image

    image = None

    if service and getattr(service, "service_profile_image", None):

        image = service.service_profile_image

    elif provider and getattr(provider, "profile_image", None):

        image = provider.profile_image

    return {

        "id": booking.id,

        "user_id": booking.user_id,

        "provider_id": booking.provider_id,

        "service_id": booking.service_id,



        "booking_date": booking.booking_date,

        "booking_time": booking.booking_time,



        "booking_status": booking.booking_status,

        "booking_group_id": booking.booking_group_id,



        # Compatibility field

        "status": booking.booking_status,



        "amount": booking.amount,

        "price_min": booking.amount,



        "rejection_reason": booking.rejection_reason,



        # Reschedule information

        "reschedule_requested_date": booking.reschedule_requested_date,

        "reschedule_requested_time": booking.reschedule_requested_time,

        "reschedule_status": booking.reschedule_status,



        "created_at": booking.created_at,

        "updated_at": booking.updated_at,

        "completed_at": booking.completed_at,



        "service_name": service_name,

        "category_name": category_name,



        "provider_name": (

            provider.full_name

            if provider

            else None

        ),



        # Provider contact details

        "provider_phone": (

            provider.phone

            if provider

            else None

        ),



        "provider_email": (

            provider.email

            if provider

            else None

        ),



        "city": (

            provider.city

            if provider

            else None

        ),



        "image": image,



        # Customer details

        "customer_name": (

            user.full_name

            if user

            else None

        ),



        "customer_phone": (

            user.phone

            if user

            else None

        ),



        "customer_email": (

            user.email

            if user

            else None

        ),

    }


# ============================================================================

# CREATE BOOKING

# ============================================================================


@router.post("/")
def create_booking(

    booking: BookingCreate,

    db: Session = Depends(get_db),

):

    user = (

        db.query(User)

        .filter(User.id == booking.user_id)

        .first()

    )

    if not user:

        raise HTTPException(

            status_code=404,

            detail="User not found",

        )

    provider = (

        db.query(Provider)

        .filter(Provider.id == booking.provider_id)

        .first()

    )

    if not provider:

        raise HTTPException(

            status_code=404,

            detail="Provider not found",

        )

    service = (

        db.query(Service)

        .filter(Service.id == booking.service_id)

        .first()

    )

    if not service:

        raise HTTPException(

            status_code=404,

            detail="Service not found",

        )

    # ------------------------------------------------------------------------

    # Support both legacy booking_time and new booking_times.

    # ------------------------------------------------------------------------

    requested_times = list(

        booking.booking_times or []

    )

    if (

        booking.booking_time is not None

        and booking.booking_time not in requested_times

    ):

        requested_times.append(

            booking.booking_time

        )

    # Deduplicate while preserving order.

    seen = set()

    unique_times = []

    for slot_time in requested_times:

        if slot_time not in seen:

            seen.add(slot_time)

            unique_times.append(slot_time)

    if not unique_times:

        raise HTTPException(

            status_code=400,

            detail="Please select at least one time slot.",

        )

    # ------------------------------------------------------------------------

    # 24-hour booking restriction.

    # ------------------------------------------------------------------------

    for slot_time in unique_times:

        _assert_slot_lead_time(

            booking.booking_date,

            slot_time,

        )

    # ------------------------------------------------------------------------

    # Prevent double booking.

    # ------------------------------------------------------------------------

    conflicting = (

        db.query(Booking)

        .filter(

            Booking.provider_id == booking.provider_id,

            Booking.booking_date == booking.booking_date,

            Booking.booking_time.in_(unique_times),

            Booking.booking_status.in_(

                ACTIVE_BOOKING_STATUSES

            ),

        )

        .all()

    )

    if conflicting:

        conflicting_labels = sorted(

            {

                b.booking_time.strftime("%H:%M")

                for b in conflicting

            }

        )

        raise HTTPException(

            status_code=409,

            detail=(

                "These slots were just booked by someone else: "

                f"{', '.join(conflicting_labels)}. "

                "Please choose different slots."

            ),

        )

    # ------------------------------------------------------------------------

    # Create shared group ID.

    # ------------------------------------------------------------------------

    group_id = uuid4().hex

    new_bookings = [

        Booking(

            user_id=booking.user_id,

            provider_id=booking.provider_id,

            service_id=booking.service_id,

            booking_date=booking.booking_date,

            booking_time=slot_time,

            amount=booking.amount,

            booking_status="pending",

            booking_group_id=group_id,

        )

        for slot_time in unique_times

    ]

    # ------------------------------------------------------------------------

    # Save booking.

    # ------------------------------------------------------------------------

    try:

        db.add_all(new_bookings)

        db.commit()

        for row in new_bookings:

            db.refresh(row)

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while creating booking:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to create booking",

        )

    # ------------------------------------------------------------------------

    # PROVIDER EMAIL NOTIFICATION

    #

    # Important:

    # Email failure must NOT cancel the booking.

    # ------------------------------------------------------------------------

    try:

        send_provider_booking_email(

            provider_email=provider.email,

            provider_name=(

                provider.full_name

                or "Provider"

            ),

            customer_name=(

                user.full_name

                or "Customer"

            ),

            service_name=(

                service.custom_service_title

                or service.service_name

                or "Service"

            ),

            booking_date=str(

                booking.booking_date

            ),

            booking_time=(

                unique_times[0].strftime("%I:%M %p")

                if unique_times

                else "Not specified"

            ),

        )

    except Exception as error:

        print(

            "Non-blocking booking email error:",

            error,

        )

    # ------------------------------------------------------------------------

    # PROVIDER IN-APP NOTIFICATION

    # ------------------------------------------------------------------------

    try:

        notification = Notification(

            provider_id=provider.id,

            booking_id=new_bookings[0].id,

            type="NEW_BOOKING",

            title="New Booking Request",

            message=(

                f"{user.full_name} requested "

                f"{service.custom_service_title or service.service_name} "

                f"for {booking.booking_date}."

            ),

            is_read=False,

        )

        db.add(notification)

        db.commit()

    except Exception as error:

        db.rollback()

        print(

            "Non-blocking booking notification error:",

            error,

        )

    # ------------------------------------------------------------------------

    # Serialize response.

    # ------------------------------------------------------------------------

    serialized = [

        _serialize_booking(row, db)

        for row in new_bookings

    ]

    return {

        "booking_group_id": group_id,

        "bookings": serialized,



        # Compatibility with older frontend code expecting

        # a single booking object.

        **serialized[0],

    }


# ============================================================================

# GET USER BOOKINGS

# ============================================================================


@router.get("/user/{user_id}")
def get_user_bookings(

    user_id: int,

    db: Session = Depends(get_db),

):

    bookings = (

        db.query(Booking)

        .filter(Booking.user_id == user_id)

        .order_by(

            Booking.updated_at.desc(),

            Booking.created_at.desc(),

        )

        .all()

    )

    return [

        _serialize_booking(booking, db)

        for booking in bookings

    ]


# ============================================================================

# GET PROVIDER BOOKINGS

# ============================================================================


@router.get("/provider/{provider_id}")
def get_provider_bookings(

    provider_id: int,

    db: Session = Depends(get_db),

):

    bookings = (

        db.query(Booking)

        .filter(Booking.provider_id == provider_id)

        .order_by(

            Booking.updated_at.desc(),

            Booking.created_at.desc(),

        )

        .all()

    )

    return [

        _serialize_booking(booking, db)

        for booking in bookings

    ]


# ============================================================================

# PROVIDER / ADMIN DELETE SINGLE BOOKING

# ============================================================================


@router.delete("/{booking_id}")
def delete_booking(

    booking_id: int,

    provider_id: int,

    db: Session = Depends(get_db),

):
    """

    Permanently remove a single booking row.



    This is the only way a booking disappears from the provider dashboard.

    Nothing auto-expires or auto-clears it.

    """

    booking = (

        db.query(Booking)

        .filter(Booking.id == booking_id)

        .first()

    )

    if not booking:

        raise HTTPException(

            status_code=404,

            detail="Booking not found",

        )

    if booking.provider_id != provider_id:

        raise HTTPException(

            status_code=403,

            detail="This booking does not belong to this provider",

        )

    try:

        db.delete(booking)

        db.commit()

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while deleting booking:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to delete booking",

        )

    return {

        "success": True,

        "id": booking_id,

    }


# ============================================================================

# PROVIDER DELETE BOOKING GROUP

# ============================================================================


@router.delete("/group/{group_id}")
def delete_booking_group(

    group_id: str,

    provider_id: int,

    db: Session = Depends(get_db),

):
    """

    Delete every slot belonging to a multi-slot booking group.

    """

    bookings = (

        db.query(Booking)

        .filter(

            Booking.booking_group_id == group_id,

            Booking.provider_id == provider_id,

        )

        .all()

    )

    if not bookings:

        raise HTTPException(

            status_code=404,

            detail="Booking group not found",

        )

    deleted_ids = [

        booking.id

        for booking in bookings

    ]

    try:

        for row in bookings:

            db.delete(row)

        db.commit()

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while deleting booking group:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to delete booking group",

        )

    return {

        "success": True,

        "ids": deleted_ids,

    }


# ============================================================================

# CUSTOMER DELETE SINGLE TERMINAL BOOKING

# ============================================================================


@router.delete("/{booking_id}/by-user/{user_id}")
def delete_booking_by_user(

    booking_id: int,

    user_id: int,

    db: Session = Depends(get_db),

):
    """

    Customer can permanently delete only terminal bookings:

    rejected, completed or cancelled.

    """

    booking = (

        db.query(Booking)

        .filter(Booking.id == booking_id)

        .first()

    )

    if not booking:

        raise HTTPException(

            status_code=404,

            detail="Booking not found",

        )

    if booking.user_id != user_id:

        raise HTTPException(

            status_code=403,

            detail="This booking does not belong to this user",

        )

    if booking.booking_status not in TERMINAL_BOOKING_STATUSES:

        raise HTTPException(

            status_code=400,

            detail=(

                "Only a rejected, completed, or cancelled "

                "booking can be deleted."

            ),

        )

    try:

        db.delete(booking)

        db.commit()

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while deleting booking:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to delete this booking",

        )

    return {

        "success": True,

        "id": booking_id,

    }


# ============================================================================

# CUSTOMER DELETE BOOKING GROUP

# ============================================================================


@router.delete("/group/{group_id}/by-user/{user_id}")
def delete_booking_group_by_user(

    group_id: str,

    user_id: int,

    db: Session = Depends(get_db),

):
    """

    Delete every booking row in a group once every row is terminal.

    """

    bookings = (

        db.query(Booking)

        .filter(

            Booking.booking_group_id == group_id

        )

        .all()

    )

    if not bookings:

        raise HTTPException(

            status_code=404,

            detail="Booking group not found",

        )

    for booking in bookings:

        if booking.user_id != user_id:

            raise HTTPException(

                status_code=403,

                detail=(

                    "This booking does not belong "

                    "to this user"

                ),

            )

    if any(

        booking.booking_status

        not in TERMINAL_BOOKING_STATUSES

        for booking in bookings

    ):

        raise HTTPException(

            status_code=400,

            detail=(

                "This booking still has active slots "

                "and can't be deleted yet."

            ),

        )

    deleted_ids = [

        booking.id

        for booking in bookings

    ]

    try:

        for row in bookings:

            db.delete(row)

        db.commit()

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while deleting booking:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to delete this booking",

        )

    return {

        "success": True,

        "ids": deleted_ids,

    }


# ============================================================================

# SINGLE BOOKING RESCHEDULE REQUEST

# ============================================================================


def _check_slot_conflict(

    db: Session,

    booking: Booking,

    new_date,

    new_time,

):
    """

    Raise 409 if another active booking already holds

    the provider's requested slot.

    """

    conflict = (

        db.query(Booking)

        .filter(

            Booking.provider_id == booking.provider_id,

            Booking.booking_date == new_date,

            Booking.booking_time == new_time,

            Booking.booking_status.in_(

                ACTIVE_BOOKING_STATUSES

            ),

            Booking.id != booking.id,

        )

        .first()

    )

    if conflict:

        raise HTTPException(

            status_code=409,

            detail=(

                "That slot is already booked. "

                "Please choose a different one."

            ),

        )


@router.patch("/{booking_id}/reschedule-request")
def request_booking_reschedule(

    booking_id: int,

    payload: BookingRescheduleRequest,

    db: Session = Depends(get_db),

):
    """

    Customer requests a new date/time.



    Pending:

        Change applies immediately.



    Confirmed:

        Change waits for provider approval.

    """

    booking = (

        db.query(Booking)

        .filter(Booking.id == booking_id)

        .first()

    )

    if not booking:

        raise HTTPException(

            status_code=404,

            detail="Booking not found",

        )

    if booking.user_id != payload.user_id:

        raise HTTPException(

            status_code=403,

            detail="This booking does not belong to this user",

        )

    status = booking.booking_status

    if status not in ("pending", "confirmed"):

        raise HTTPException(

            status_code=400,

            detail=(

                "Only a pending or confirmed "

                "booking can be rescheduled."

            ),

        )

    _assert_slot_lead_time(

        payload.new_date,

        payload.new_time,

    )

    _check_slot_conflict(

        db,

        booking,

        payload.new_date,

        payload.new_time,

    )

    auto_applied = status == "pending"

    try:

        if auto_applied:

            booking.booking_date = payload.new_date

            booking.booking_time = payload.new_time

            booking.reschedule_requested_date = None

            booking.reschedule_requested_time = None

            booking.reschedule_status = None

        else:

            booking.reschedule_requested_date = payload.new_date

            booking.reschedule_requested_time = payload.new_time

            booking.reschedule_status = "pending"

        db.commit()

        db.refresh(booking)

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while requesting reschedule:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to request this slot change",

        )

    return {

        "auto_applied": auto_applied,

        **_serialize_booking(booking, db),

    }


# ============================================================================

# SINGLE BOOKING RESCHEDULE DECISION

# ============================================================================


@router.patch("/{booking_id}/reschedule-decision")
def decide_booking_reschedule(

    booking_id: int,

    payload: BookingRescheduleDecision,

    db: Session = Depends(get_db),

):
    """

    Provider approves or declines a pending reschedule request.

    """

    decision = (

        payload.decision or ""

    ).strip().lower()

    if decision not in ("approve", "decline"):

        raise HTTPException(

            status_code=400,

            detail=(

                "decision must be "

                "'approve' or 'decline'"

            ),

        )

    booking = (

        db.query(Booking)

        .filter(Booking.id == booking_id)

        .first()

    )

    if not booking:

        raise HTTPException(

            status_code=404,

            detail="Booking not found",

        )

    if booking.provider_id != payload.provider_id:

        raise HTTPException(

            status_code=403,

            detail="This booking does not belong to this provider",

        )

    if booking.reschedule_status != "pending":

        raise HTTPException(

            status_code=400,

            detail=(

                "There is no pending slot-change "

                "request on this booking."

            ),

        )

    try:

        if decision == "approve":

            _check_slot_conflict(

                db,

                booking,

                booking.reschedule_requested_date,

                booking.reschedule_requested_time,

            )

            booking.booking_date = (

                booking.reschedule_requested_date

            )

            booking.booking_time = (

                booking.reschedule_requested_time

            )

        booking.reschedule_requested_date = None

        booking.reschedule_requested_time = None

        booking.reschedule_status = None

        db.commit()

        db.refresh(booking)

    except HTTPException:

        raise

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while deciding reschedule:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to record this decision",

        )

    return _serialize_booking(

        booking,

        db,

    )


# ============================================================================

# BULK SLOT CONFLICT CHECK

# ============================================================================


def _check_bulk_slot_conflicts(

    db: Session,

    provider_id: int,

    booking_date,

    times: list,

    exclude_ids: set,

):
    """

    Check multiple candidate times at once.

    """

    if not times:

        return []

    query = (

        db.query(Booking)

        .filter(

            Booking.provider_id == provider_id,

            Booking.booking_date == booking_date,

            Booking.booking_time.in_(times),

            Booking.booking_status.in_(

                ACTIVE_BOOKING_STATUSES

            ),

        )

    )

    if exclude_ids:

        query = query.filter(

            ~Booking.id.in_(exclude_ids)

        )

    conflicts = query.all()

    return sorted(

        {

            booking.booking_time.strftime("%H:%M")

            for booking in conflicts

        }

    )


# ============================================================================

# GROUP RESCHEDULE REQUEST

# ============================================================================


@router.patch("/group/{group_id}/reschedule-request")
def request_group_booking_reschedule(

    group_id: str,

    payload: BookingGroupRescheduleRequest,

    db: Session = Depends(get_db),

):
    """

    Customer moves one or more active slots in a booking group.



    Existing slots are paired with requested slots.

    Extra requested slots become new pending bookings.

    """

    bookings = (

        db.query(Booking)

        .filter(

            Booking.booking_group_id == group_id,

            Booking.user_id == payload.user_id,

        )

        .all()

    )

    if not bookings:

        raise HTTPException(

            status_code=404,

            detail="Booking group not found",

        )

    eligible = [

        booking

        for booking in bookings

        if booking.booking_status

        in ("pending", "confirmed")

    ]

    if not eligible:

        raise HTTPException(

            status_code=400,

            detail=(

                "Only a pending or confirmed "

                "booking can be rescheduled."

            ),

        )

    # Deduplicate requested times.

    seen = set()

    unique_new_times = []

    for slot_time in payload.new_times:

        if slot_time not in seen:

            seen.add(slot_time)

            unique_new_times.append(slot_time)

    if not unique_new_times:

        raise HTTPException(

            status_code=400,

            detail="Please select at least one new slot.",

        )

    # 24-hour restriction.

    for slot_time in unique_new_times:

        _assert_slot_lead_time(

            payload.new_date,

            slot_time,

        )

    exclude_ids = {

        booking.id

        for booking in eligible

    }

    conflicting_labels = _check_bulk_slot_conflicts(

        db,

        eligible[0].provider_id,

        payload.new_date,

        unique_new_times,

        exclude_ids,

    )

    if conflicting_labels:

        raise HTTPException(

            status_code=409,

            detail=(

                "These slots were just booked by someone else: "

                f"{', '.join(conflicting_labels)}. "

                "Please choose different slots."

            ),

        )

    # Sort existing bookings.

    eligible_sorted = sorted(

        eligible,

        key=lambda booking: (

            str(booking.booking_date),

            str(booking.booking_time),

        ),

    )

    new_times_sorted = sorted(

        unique_new_times

    )

    matched_count = min(

        len(eligible_sorted),

        len(new_times_sorted),

    )

    matched_bookings = (

        eligible_sorted[:matched_count]

    )

    matched_times = (

        new_times_sorted[:matched_count]

    )

    extra_times = (

        new_times_sorted[matched_count:]

    )

    auto_applied = all(

        booking.booking_status == "pending"

        for booking in matched_bookings

    )

    try:

        # Update existing slots.

        for booking, new_time in zip(

            matched_bookings,

            matched_times,

        ):

            if booking.booking_status == "pending":

                booking.booking_date = (

                    payload.new_date

                )

                booking.booking_time = new_time

                booking.reschedule_requested_date = None

                booking.reschedule_requested_time = None

                booking.reschedule_status = None

            else:

                booking.reschedule_requested_date = (

                    payload.new_date

                )

                booking.reschedule_requested_time = (

                    new_time

                )

                booking.reschedule_status = "pending"

        # Create additional slots.

        template = eligible_sorted[0]

        new_rows = [

            Booking(

                user_id=payload.user_id,

                provider_id=template.provider_id,

                service_id=template.service_id,

                booking_date=payload.new_date,

                booking_time=extra_time,

                amount=template.amount,

                booking_status="pending",

                booking_group_id=group_id,

            )

            for extra_time in extra_times

        ]

        if new_rows:

            db.add_all(new_rows)

        db.commit()

        for booking in matched_bookings:

            db.refresh(booking)

        for row in new_rows:

            db.refresh(row)

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while requesting "

            "group reschedule:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to request this slot change",

        )

    return {

        "auto_applied": auto_applied,

        "added_new_slots": len(extra_times) > 0,

        "bookings": [

            _serialize_booking(booking, db)

            for booking in matched_bookings + new_rows

        ],

    }


# ============================================================================

# GROUP RESCHEDULE DECISION

# ============================================================================


@router.patch("/group/{group_id}/reschedule-decision")
def decide_group_booking_reschedule(

    group_id: str,

    payload: BookingGroupRescheduleDecision,

    db: Session = Depends(get_db),

):
    """

    Provider approves or declines every pending reschedule

    in a booking group.

    """

    decision = (

        payload.decision or ""

    ).strip().lower()

    if decision not in ("approve", "decline"):

        raise HTTPException(

            status_code=400,

            detail=(

                "decision must be "

                "'approve' or 'decline'"

            ),

        )

    bookings = (

        db.query(Booking)

        .filter(

            Booking.booking_group_id == group_id,

            Booking.provider_id == payload.provider_id,

        )

        .all()

    )

    if not bookings:

        raise HTTPException(

            status_code=404,

            detail="Booking group not found",

        )

    pending = [

        booking

        for booking in bookings

        if booking.reschedule_status == "pending"

    ]

    if not pending:

        raise HTTPException(

            status_code=400,

            detail=(

                "There is no pending slot-change "

                "request on this booking."

            ),

        )

    try:

        if decision == "approve":

            exclude_ids = {

                booking.id

                for booking in pending

            }

            # Check all requested slots before changing anything.

            for booking in pending:

                conflicting_labels = (

                    _check_bulk_slot_conflicts(

                        db,

                        booking.provider_id,

                        booking.reschedule_requested_date,

                        [booking.reschedule_requested_time],

                        exclude_ids,

                    )

                )

                if conflicting_labels:

                    raise HTTPException(

                        status_code=409,

                        detail=(

                            "That slot is already booked. "

                            "Please ask the customer to "

                            "choose a different one."

                        ),

                    )

            # Apply changes.

            for booking in pending:

                booking.booking_date = (

                    booking.reschedule_requested_date

                )

                booking.booking_time = (

                    booking.reschedule_requested_time

                )

                booking.reschedule_requested_date = None

                booking.reschedule_requested_time = None

                booking.reschedule_status = None

        else:

            for booking in pending:

                booking.reschedule_requested_date = None

                booking.reschedule_requested_time = None

                booking.reschedule_status = None

        db.commit()

        for booking in pending:

            db.refresh(booking)

    except HTTPException:

        db.rollback()

        raise

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while deciding "

            "group reschedule:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to record this decision",

        )

    return {

        "bookings": [

            _serialize_booking(

                booking,

                db,

            )

            for booking in pending

        ]

    }


# ============================================================================

# CUSTOMER CANCELLATION HELPER

# ============================================================================


def _assert_cancellable_by_user(

    bookings: list,

    user_id: int,

):
    """

    Shared guard for single and group cancellation.

    """

    if not bookings:

        raise HTTPException(

            status_code=404,

            detail="Booking not found",

        )

    # Verify ownership.

    for booking in bookings:

        if booking.user_id != user_id:

            raise HTTPException(

                status_code=403,

                detail=(

                    "This booking does not belong "

                    "to this user"

                ),

            )

    eligible = [

        booking

        for booking in bookings

        if booking.booking_status

        in ("pending", "confirmed")

    ]

    if not eligible:

        raise HTTPException(

            status_code=400,

            detail="This booking can no longer be cancelled.",

        )

    now_ist = _now_ist()

    for booking in eligible:

        slot_datetime = datetime.combine(

            booking.booking_date,

            booking.booking_time,

        )

        if (

            slot_datetime - now_ist

            < timedelta(hours=24)

        ):

            raise HTTPException(

                status_code=400,

                detail=(

                    "Bookings can only be cancelled "

                    "at least 24 hours before the "

                    "scheduled slot."

                ),

            )

    return eligible


# ============================================================================

# CUSTOMER CANCEL SINGLE BOOKING

# ============================================================================


@router.patch("/{booking_id}/cancel-by-user")
def cancel_booking_by_user(

    booking_id: int,

    payload: BookingUserActionRequest,

    db: Session = Depends(get_db),

):
    """

    Customer cancels one booking.

    Blocked within 24 hours.

    """

    booking = (

        db.query(Booking)

        .filter(Booking.id == booking_id)

        .first()

    )

    eligible = _assert_cancellable_by_user(

        [booking] if booking else [],

        payload.user_id,

    )

    try:

        for row in eligible:

            row.booking_status = "cancelled"

        db.commit()

        for row in eligible:

            db.refresh(row)

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while cancelling booking:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to cancel this booking",

        )

    return _serialize_booking(

        eligible[0],

        db,

    )


# ============================================================================

# CUSTOMER CANCEL BOOKING GROUP

# ============================================================================


@router.patch("/group/{group_id}/cancel-by-user")
def cancel_booking_group_by_user(

    group_id: str,

    payload: BookingUserActionRequest,

    db: Session = Depends(get_db),

):
    """

    Cancel every active slot in a booking group.

    """

    bookings = (

        db.query(Booking)

        .filter(

            Booking.booking_group_id == group_id

        )

        .all()

    )

    eligible = _assert_cancellable_by_user(

        bookings,

        payload.user_id,

    )

    try:

        for row in eligible:

            row.booking_status = "cancelled"

        db.commit()

        for row in eligible:

            db.refresh(row)

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while cancelling "

            "booking group:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to cancel this booking",

        )

    return {

        "success": True,

        "ids": [

            row.id

            for row in eligible

        ],

    }


# ============================================================================

# PROVIDER STATUS UPDATE

# ============================================================================

#

# IMPORTANT:

# This catch-all PATCH route is intentionally LAST.

#

# Specific routes such as:

#

#   /{booking_id}/reschedule-request

#   /{booking_id}/reschedule-decision

#   /{booking_id}/cancel-by-user

#   /group/{group_id}/reschedule-request

#   /group/{group_id}/reschedule-decision

#   /group/{group_id}/cancel-by-user

#

# are registered before:

#

#   /{booking_id}/{action}

#

# so the catch-all does not intercept them.

# ============================================================================


@router.patch("/{booking_id}/{action}")
def update_booking_status(

    booking_id: int,

    action: str,

    payload: BookingStatusUpdate,

    db: Session = Depends(get_db),

):

    new_status = ACTION_STATUS_MAP.get(

        action.lower()

    )

    if not new_status:

        raise HTTPException(

            status_code=400,

            detail=(

                "Invalid action. "

                "Use confirm, complete, cancel or reject."

            ),

        )

    booking = (

        db.query(Booking)

        .filter(Booking.id == booking_id)

        .first()

    )

    if not booking:

        raise HTTPException(

            status_code=404,

            detail="Booking not found",

        )

    if booking.provider_id != payload.provider_id:

        raise HTTPException(

            status_code=403,

            detail="This booking does not belong to this provider",

        )

    # ------------------------------------------------------------------------

    # Get related records.

    #

    # These are required for the notification/email system.

    # ------------------------------------------------------------------------

    user = (

        db.query(User)

        .filter(User.id == booking.user_id)

        .first()

    )

    provider = (

        db.query(Provider)

        .filter(Provider.id == booking.provider_id)

        .first()

    )

    service = (

        db.query(Service)

        .filter(Service.id == booking.service_id)

        .first()

    )

    # Service name

    if service:

        service_name = (

            service.custom_service_title

            or service.service_name

            or "Service"

        )

    else:

        service_name = "Service"

    # Provider name

    if provider:

        provider_name = (

            provider.full_name

            or "Provider"

        )

    else:

        provider_name = "Provider"

    # ------------------------------------------------------------------------

    # Rejection reason.

    # ------------------------------------------------------------------------

    if action.lower() == "reject":

        reason = (

            payload.reason or ""

        ).strip()

        booking.rejection_reason = (

            reason or None

        )

    else:

        # Clear any old rejection reason.

        booking.rejection_reason = None

    # ------------------------------------------------------------------------

    # Update status.

    # ------------------------------------------------------------------------

    booking.booking_status = new_status

    try:

        db.commit()

        db.refresh(booking)

    except SQLAlchemyError as error:

        db.rollback()

        print(

            "Database error while updating booking:",

            error,

        )

        raise HTTPException(

            status_code=500,

            detail="Unable to update booking",

        )

    # ========================================================================

    # USER NOTIFICATION + EMAIL

    #

    # Only confirm and complete trigger user notifications/emails.

    # ========================================================================

    if (

        action.lower() in ["confirm", "complete"]

        and user

    ):

        try:

            # For multi-slot bookings, notify the user only once.

            should_notify_user = True

            if booking.booking_group_id:

                group_bookings = (

                    db.query(Booking)

                    .filter(

                        Booking.booking_group_id

                        == booking.booking_group_id

                    )

                    .order_by(

                        Booking.id.asc()

                    )

                    .all()

                )

                if group_bookings:

                    first_booking_id = (

                        group_bookings[0].id

                    )

                    should_notify_user = (

                        booking.id

                        == first_booking_id

                    )

            if should_notify_user:

                # ----------------------------------------------------------------

                # ACCEPTED

                # ----------------------------------------------------------------

                if action.lower() == "confirm":

                    notification_title = (

                        "Booking Accepted"

                    )

                    notification_message = (

                        f"{provider_name} accepted "

                        f"your booking for "

                        f"{service_name} "

                        f"on {booking.booking_date}."

                    )

                    notification_type = (

                        "BOOKING_ACCEPTED"

                    )

                    email_status = "accepted"

                # ----------------------------------------------------------------

                # COMPLETED

                # ----------------------------------------------------------------

                else:

                    notification_title = (

                        "Booking Completed"

                    )

                    notification_message = (

                        f"Your booking for "

                        f"{service_name} "

                        f"has been completed by "

                        f"{provider_name}."

                    )

                    notification_type = (

                        "BOOKING_COMPLETED"

                    )

                    email_status = "completed"

                # ------------------------------------------------------------

                # Create user in-app notification.

                # ------------------------------------------------------------

                notification = Notification(

                    user_id=user.id,

                    booking_id=booking.id,

                    type=notification_type,

                    title=notification_title,

                    message=notification_message,

                    is_read=False,

                )

                db.add(notification)

                db.commit()

                # ------------------------------------------------------------

                # Send user email.

                #

                # Email failure must not break the booking status update.

                # ------------------------------------------------------------

                try:

                    if booking.booking_time:

                        booking_time_text = (

                            booking.booking_time.strftime(

                                "%I:%M %p"

                            )

                        )

                    else:

                        booking_time_text = (

                            "Not specified"

                        )

                    send_user_booking_status_email(

                        user_email=user.email,

                        user_name=(

                            user.full_name

                            or "Customer"

                        ),

                        provider_name=provider_name,

                        service_name=service_name,

                        booking_date=str(

                            booking.booking_date

                        ),

                        booking_time=booking_time_text,

                        status=email_status,

                    )

                except Exception as error:

                    print(

                        "Non-blocking user booking "

                        "email error:",

                        error,

                    )

        except Exception as error:

            db.rollback()

            print(

                "Non-blocking user booking "

                "notification error:",

                error,

            )

    # ------------------------------------------------------------------------

    # Return updated booking.

    # ------------------------------------------------------------------------

    return _serialize_booking(

        booking,

        db,

    )
