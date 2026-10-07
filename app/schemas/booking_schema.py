from datetime import date, time
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class BookingCreate(BaseModel):
    user_id: int = Field(gt=0)
    provider_id: int = Field(gt=0)
    service_id: int = Field(gt=0)
    booking_date: date

    # Kept for backwards compatibility with older clients that only ever
    # sent a single slot. New clients should send `booking_times` (a list),
    # which supports selecting multiple slots in one booking request.
    booking_time: Optional[time] = None
    booking_times: Optional[List[time]] = None

    amount: Optional[Decimal] = None


class BookingStatusUpdate(BaseModel):
    provider_id: int = Field(gt=0)

    # Optional even when the action is "reject" — if the provider types a
    # reason it's shown to the customer on their dashboard, otherwise the
    # booking is rejected without one.
    reason: Optional[str] = None


class BookingRescheduleRequest(BaseModel):
    """A customer asking to move a booking to a different date/time."""

    user_id: int = Field(gt=0)
    new_date: date
    new_time: time


class BookingRescheduleDecision(BaseModel):
    """A provider approving or declining a pending reschedule request."""

    provider_id: int = Field(gt=0)
    decision: str  # "approve" or "decline"


class BookingGroupRescheduleRequest(BaseModel):
    """
    A customer asking to move every active slot in a multi-slot booking
    request to a new set of slots on a single day.

    `new_times` must contain exactly one time per active
    (pending/confirmed) slot in the group.
    """

    user_id: int = Field(gt=0)
    new_date: date
    new_times: List[time]


class BookingGroupRescheduleDecision(BaseModel):
    """
    A provider approving or declining every pending slot-change request
    within a booking group at once.
    """

    provider_id: int = Field(gt=0)
    decision: str  # "approve" or "decline"


class BookingUserActionRequest(BaseModel):
    """
    Payload for user-initiated actions such as cancel/delete that only
    need to prove the requester owns the booking.
    """

    user_id: int = Field(gt=0)


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    provider_id: int
    service_id: int

    booking_date: date
    booking_time: time
    booking_status: str

    booking_group_id: Optional[str] = None

    amount: Optional[Decimal] = None
    rejection_reason: Optional[str] = None

    reschedule_requested_date: Optional[date] = None
    reschedule_requested_time: Optional[time] = None
    reschedule_status: Optional[str] = None

    created_at: Optional[object] = None
    updated_at: Optional[object] = None
    completed_at: Optional[object] = None
