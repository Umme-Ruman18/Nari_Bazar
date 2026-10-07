from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.chat_message import ChatMessage
from app.models.provider import Provider
from app.models.user import User
from app.schemas.chat_schema import (
    ChatMessageCreate,
    ChatMessageResponse,
    ChatThreadSummary,
)

router = APIRouter()


def _provider_display(provider):
    return (
        getattr(provider, "full_name", None)
        or getattr(provider, "name", None)
        or "Service Provider"
    )


def _user_display(user):
    return (
        getattr(user, "full_name", None)
        or getattr(user, "name", None)
        or getattr(user, "username", None)
        or "Customer"
    )


def _provider_image(provider):
    return getattr(provider, "profile_image", None)


def _user_image(user):
    return (
        getattr(user, "profile_image", None)
        or getattr(user, "image", None)
        or getattr(user, "avatar_url", None)
    )


def _build_thread_summary(db: Session, messages, role: str):
    if not messages:
        return None

    latest = max(messages, key=lambda item: item.created_at)
    provider = db.query(Provider).filter(
        Provider.id == latest.provider_id).first()
    user = db.query(User).filter(User.id == latest.user_id).first()

    if role == "provider":
        partner_id = latest.user_id
        partner_name = _user_display(user) if user else "Customer"
        partner_image = _user_image(user) if user else None
    else:
        partner_id = latest.provider_id
        partner_name = _provider_display(
            provider) if provider else "Service Provider"
        partner_image = _provider_image(provider) if provider else None

    unread_count = sum(
        1
        for item in messages
        if not item.is_read and item.sender_role != role
    )

    return ChatThreadSummary(
        provider_id=latest.provider_id,
        user_id=latest.user_id,
        partner_id=partner_id,
        partner_name=partner_name,
        partner_image=partner_image,
        last_message=latest.message,
        last_sender_role=latest.sender_role,
        last_message_at=latest.created_at,
        unread_count=unread_count,
    )


def _get_threads(db: Session, role: str, current_id: int):
    if role == "provider":
        messages = (
            db.query(ChatMessage)
            .filter(ChatMessage.provider_id == current_id)
            .order_by(ChatMessage.created_at.desc())
            .all()
        )
    else:
        messages = (
            db.query(ChatMessage)
            .filter(ChatMessage.user_id == current_id)
            .order_by(ChatMessage.created_at.desc())
            .all()
        )

    grouped = {}
    for message in messages:
        key = (message.provider_id, message.user_id)
        grouped.setdefault(key, []).append(message)

    summaries = []
    for thread_messages in grouped.values():
        summary = _build_thread_summary(db, thread_messages, role)
        if summary:
            summaries.append(summary)

    summaries.sort(key=lambda item: item.last_message_at, reverse=True)
    return summaries


@router.post("/messages", response_model=ChatMessageResponse)
def send_message(
    payload: ChatMessageCreate,
    db: Session = Depends(get_db),
):
    provider = db.query(Provider).filter(
        Provider.id == payload.provider_id).first()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    message = ChatMessage(
        provider_id=payload.provider_id,
        user_id=payload.user_id,
        sender_role=payload.sender_role,
        message=payload.message.strip(),
        is_read=False,
    )

    db.add(message)
    db.commit()
    db.refresh(message)
    return message


@router.get("/messages/{provider_id}/{user_id}", response_model=list[ChatMessageResponse])
def get_messages(
    provider_id: int,
    user_id: int,
    viewer_role: str = Query("user"),
    db: Session = Depends(get_db),
):
    if viewer_role not in {"user", "provider"}:
        raise HTTPException(status_code=400, detail="Invalid viewer role")

    messages = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.provider_id == provider_id,
            ChatMessage.user_id == user_id,
        )
        .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
        .all()
    )

    for message in messages:
        if not message.is_read and message.sender_role != viewer_role:
            message.is_read = True

    if messages:
        db.commit()
        for message in messages:
            db.refresh(message)

    return messages


@router.get("/threads/provider/{provider_id}", response_model=list[ChatThreadSummary])
def get_provider_threads(
    provider_id: int,
    db: Session = Depends(get_db),
):
    provider = db.query(Provider).filter(Provider.id == provider_id).first()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    return _get_threads(db, "provider", provider_id)


@router.get("/threads/user/{user_id}", response_model=list[ChatThreadSummary])
def get_user_threads(
    user_id: int,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return _get_threads(db, "user", user_id)


@router.delete("/threads/{provider_id}/{user_id}")
def delete_provider_chat(
    provider_id: int,
    user_id: int,
    viewer_role: str = Query("provider"),
    db: Session = Depends(get_db),
):
    # This action is intentionally provider-only. The customer-facing inbox
    # continues to have no delete control.
    if viewer_role != "provider":
        raise HTTPException(
            status_code=403,
            detail="Only the service provider can delete this chat.",
        )

    provider = db.query(Provider).filter(Provider.id == provider_id).first()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    deleted_count = (
        db.query(ChatMessage)
        .filter(
            ChatMessage.provider_id == provider_id,
            ChatMessage.user_id == user_id,
        )
        .delete(synchronize_session=False)
    )

    db.commit()

    return {
        "message": "Chat deleted successfully",
        "deleted_messages": deleted_count,
    }
