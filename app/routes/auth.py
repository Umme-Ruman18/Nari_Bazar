import os
import smtplib
import secrets
import time
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from pwdlib import PasswordHash
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.provider import Provider
from app.models.service import Service
from app.models.user import User
from app.schemas.auth_schema import (
    SendOTPSchema,
    VerifyOTPSchema,
)
from app.services.provider_deletion import utc_now_naive
load_dotenv(override=True)
SMTP_HOST = os.getenv(
    "SMTP_HOST",
    "smtp.hostinger.com"
).strip()
SMTP_EMAIL = os.getenv(
    "SMTP_EMAIL",
    ""
).strip()
SMTP_PASSWORD = os.getenv(
    "SMTP_PASSWORD",
    ""
)
SMTP_PORT = int(
    os.getenv(
        "SMTP_PORT",
        "465"
    )
)
SMTP_USE_SSL = os.getenv(
    "SMTP_USE_SSL",
    "true"
).strip().lower() in (
    "1",
    "true",
    "yes",
    "on",
)
OTP_EXPIRY_SECONDS = 300
SMTP_TIMEOUT_SECONDS = 20
router = APIRouter()
password_hasher = PasswordHash.recommended()
generated_otps = {}
verified_reset_otps = {}
# =========================================================
# EMAIL NORMALIZATION
# =========================================================
def normalize_email(email: str) -> str:
    return str(email).strip().lower()
# =========================================================
# GENERATE OTP
# =========================================================
def generate_otp() -> str:
    return f"{secrets.randbelow(1000000):06d}"
# =========================================================
# BUILD OTP EMAIL
# =========================================================
def build_otp_message(
    receiver_email: str,
    otp: str
) -> MIMEMultipart:
    message = MIMEMultipart(
        "alternative"
    )
    message[
        "Subject"
    ] = "NaariBazar Email Verification OTP"
    message[
        "From"
    ] = SMTP_EMAIL
    message[
        "To"
    ] = receiver_email
    text_body = f"""Hello,
Your NaariBazar verification OTP is: {otp}
This OTP is valid for 5 minutes.
Please do not share this OTP with anyone.
Regards,
NaariBazar Team
"""
    html_body = f"""
    <html>
      <body
        style="
            font-family:Arial,sans-serif;
            background:#f7f3fb;
            padding:24px;
        "
      >
        <div
          style="
            max-width:520px;
            margin:auto;
            background:#fff;
            border-radius:16px;
            padding:28px;
          "
        >
          <h2 style="color:#7E22CE;">
            NaariBazar Email Verification
          </h2>
          <p>
            Use the OTP below to verify your email address.
          </p>
          <div
            style="
              margin:24px 0;
              padding:16px;
              text-align:center;
              border-radius:12px;
              background:#f5eefe;
              color:#7E22CE;
              font-size:30px;
              font-weight:700;
              letter-spacing:8px;
            "
          >
            {otp}
          </div>
          <p>
            This OTP is valid for
            <strong>5 minutes</strong>.
          </p>
          <p>
            Please do not share this OTP with anyone.
          </p>
          <p>
            Regards,
            <br>
            <strong>NaariBazar Team</strong>
          </p>
        </div>
      </body>
    </html>
    """
    message.attach(
        MIMEText(
            text_body,
            "plain"
        )
    )
    message.attach(
        MIMEText(
            html_body,
            "html"
        )
    )
    return message
# =========================================================
# SEND USING SSL
# =========================================================
def send_using_ssl(
    receiver_email: str,
    message: MIMEMultipart
) -> None:
    with smtplib.SMTP_SSL(
        SMTP_HOST,
        465,
        timeout=SMTP_TIMEOUT_SECONDS,
    ) as server:
        server.login(
            SMTP_EMAIL,
            SMTP_PASSWORD
        )
        server.sendmail(
            SMTP_EMAIL,
            receiver_email,
            message.as_string(),
        )
# =========================================================
# SEND USING STARTTLS
# =========================================================
def send_using_starttls(
    receiver_email: str,
    message: MIMEMultipart
) -> None:
    with smtplib.SMTP(
        SMTP_HOST,
        587,
        timeout=SMTP_TIMEOUT_SECONDS,
    ) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(
            SMTP_EMAIL,
            SMTP_PASSWORD
        )
        server.sendmail(
            SMTP_EMAIL,
            receiver_email,
            message.as_string(),
        )
# =========================================================
# SEND OTP EMAIL
# =========================================================
def send_otp_email(
    receiver_email: str,
    otp: str
) -> None:
    if not SMTP_EMAIL or not SMTP_PASSWORD:
        raise RuntimeError(
            "SMTP_EMAIL or SMTP_PASSWORD "
            "is missing from .env"
        )
    message = build_otp_message(
        receiver_email,
        otp
    )
    if SMTP_USE_SSL or SMTP_PORT == 465:
        attempts = [
            (
                "SSL 465",
                send_using_ssl
            ),
            (
                "STARTTLS 587",
                send_using_starttls
            ),
        ]
    else:
        attempts = [
            (
                "STARTTLS 587",
                send_using_starttls
            ),
            (
                "SSL 465",
                send_using_ssl
            ),
        ]
    errors = []
    for label, sender in attempts:
        try:
            print(
                f"Trying SMTP via {label}..."
            )
            sender(
                receiver_email,
                message
            )
            print(
                f"OTP email sent successfully to "
                f"{receiver_email} via {label}"
            )
            return
        except Exception as exc:
            print(
                f"SMTP {label} failed: "
                f"{type(exc).__name__}: {exc}"
            )
            errors.append(
                f"{label}: "
                f"{type(exc).__name__}: "
                f"{exc}"
            )
    raise RuntimeError(
        "All SMTP connection attempts failed. "
        + " | ".join(errors)
    )
# =========================================================
# CLEAN EXPIRED OTPS
# =========================================================
def cleanup_expired_otps() -> None:
    now = time.time()
    expired_emails = [
        email
        for email, data in generated_otps.items()
        if (
            now - data["created_at"]
            > OTP_EXPIRY_SECONDS
        )
    ]
    for email in expired_emails:
        generated_otps.pop(
            email,
            None
        )
# =========================================================
# LOGIN REQUEST SCHEMA
# =========================================================
class LoginRequest(BaseModel):
    email: str
    password: str
# =========================================================
# RESET PASSWORD REQUEST SCHEMA
# =========================================================
class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str
# =========================================================
# LOGIN: EMAIL + PASSWORD (NO LOGIN OTP)
# =========================================================
@router.post("/login")
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    clean_email = normalize_email(data.email)
    password = data.password or ""
    if not clean_email:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Email is required.",
        )
    if not password:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password is required.",
        )

    # NariBazar administrator login.
    # Environment variables can override these defaults in deployment.
    admin_email = normalize_email(os.getenv("ADMIN_EMAIL", "info@naribazar.in"))
    admin_password = os.getenv("ADMIN_PASSWORD", "594867")
    if clean_email == admin_email:
        if not secrets.compare_digest(password, admin_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        return {
            "success": True,
            "message": "Login successful.",
            "role": "admin",
            "account_id": None,
            "full_name": "Admin",
            "email": admin_email,
        }

    provider = (
        db.query(Provider)
        .filter(func.lower(func.trim(Provider.email)) == clean_email)
        .first()
    )
    if provider is not None:
        stored_hash = getattr(provider, "password_hash", None)
        if not stored_hash or not password_hasher.verify(password, stored_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        # Preserve the existing provider-initiated deletion recovery behavior.
        # Admin-deleted providers must not be restored by logging in.
        if (
            provider.deletion_requested_at is not None
            and provider.deletion_source != "admin"
        ):
            now = utc_now_naive()
            can_restore = (
                provider.permanent_delete_at is None
                or now < provider.permanent_delete_at
            )
            if can_restore:
                provider.deletion_requested_at = None
                provider.permanent_delete_at = None
                provider.deletion_source = None
                db.commit()
                db.refresh(provider)
        if provider.deletion_requested_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This provider account is currently deleted or pending deletion.",
            )
        return {
            "success": True,
            "message": "Login successful.",
            "role": "provider",
            "account_id": provider.id,
            "provider_id": provider.id,
            "provider": {
                "id": provider.id,
                "full_name": provider.full_name,
                "email": provider.email,
                "phone": provider.phone,
                "city": provider.city,
                "profile_image": provider.profile_image,
                "status": provider.status,
            },
            "full_name": provider.full_name,
            "email": provider.email,
            "phone": provider.phone,
            "city": provider.city,
        }
    user = (
        db.query(User)
        .filter(func.lower(func.trim(User.email)) == clean_email)
        .first()
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found for this email. Please register first.",
        )
    stored_hash = getattr(user, "password_hash", None)
    if not stored_hash or not password_hasher.verify(password, stored_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    return {
        "success": True,
        "message": "Login successful.",
        "role": "user",
        "account_id": user.id,
        "user_id": user.id,
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone,
            "city": user.city,
        },
        "full_name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "city": user.city,
    }
# =========================================================
# SEND OTP (REGISTRATION / EXISTING FLOWS)
# =========================================================
@router.post("/send-otp")
def send_otp(
    data: SendOTPSchema,
    purpose: str | None = Query(default=None),
    register_as: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    clean_email = normalize_email(
        data.email
    )
    if not clean_email:
        raise HTTPException(
            status_code=(
                status.HTTP_422_UNPROCESSABLE_ENTITY
            ),
            detail="Email is required.",
        )
    # -------------------------------------------------------
    # REGISTRATION FLOW: the frontend tells us which role the
    # person is trying to register as via ?register_as=user
    # or ?register_as=provider. Before sending an OTP, make
    # sure this email isn't already taken by the OTHER role
    # (a provider trying to sign up again as a user, or vice
    # versa) or by the SAME role. If it is, block here with a
    # role-specific message instead of silently sending an OTP.
    # -------------------------------------------------------
    if register_as in (
        "user",
        "provider",
    ):
        existing_provider = (
            db.query(Provider)
            .filter(
                func.lower(func.trim(Provider.email)) == clean_email
            )
            .first()
        )
        existing_user = (
            db.query(User)
            .filter(
                func.lower(func.trim(User.email)) == clean_email
            )
            .first()
        )
        if (
            register_as == "user"
            and existing_provider
        ):
            return {
                "success": False,
                "conflict_role": "provider",
                "message": (
                    "You are already registered as a "
                    "provider with this email. Please use "
                    "a different email to register as a user."
                ),
            }
        if (
            register_as == "provider"
            and existing_user
        ):
            return {
                "success": False,
                "conflict_role": "user",
                "message": (
                    "You are already registered as a "
                    "user with this email. Please use "
                    "a different email to register as a "
                    "provider."
                ),
            }
        if (
            register_as == "user"
            and existing_user
        ) or (
            register_as == "provider"
            and existing_provider
        ):
            return {
                "success": False,
                "conflict_role": register_as,
                "message": (
                    "An account already exists with this "
                    "email. Please login instead."
                ),
            }
    # -------------------------------------------------------
    # LOGIN FLOW: the email must already belong to a
    # registered Provider or User before we generate/send
    # an OTP. Registration keeps calling this endpoint with
    # no "purpose" param, so that flow is untouched and
    # always sends the OTP.
    # -------------------------------------------------------
    if purpose == "login":
        existing_provider = (
            db.query(Provider)
            .filter(
                func.lower(func.trim(Provider.email)) == clean_email
            )
            .first()
        )
        existing_user = None
        if not existing_provider:
            existing_user = (
                db.query(User)
                .filter(
                    func.lower(func.trim(User.email)) == clean_email
                )
                .first()
            )
        if not existing_provider and not existing_user:
            return {
                "success": False,
                "registered": False,
                "message": (
                    "No details found. "
                    "Please register before login."
                ),
            }
    cleanup_expired_otps()
    otp = generate_otp()
    try:
        send_otp_email(
            clean_email,
            otp
        )
    except Exception as exc:
        print(
            "SMTP Email Error:",
            f"{type(exc).__name__}: {exc}",
        )
        raise HTTPException(
            status_code=(
                status.HTTP_503_SERVICE_UNAVAILABLE
            ),
            detail=(
                "Unable to send OTP email. "
                "Please check Wi-Fi/SMTP access "
                "or try another network."
            ),
        )
    generated_otps[
        clean_email
    ] = {
        "otp": otp,
        "created_at": time.time(),
    }
    return {
        "success": True,
        "message": (
            "OTP sent to your email successfully"
        ),
        "expires_in_seconds": (
            OTP_EXPIRY_SECONDS
        ),
    }
# =========================================================
# RESET PASSWORD (OTP REQUIRED)
# =========================================================
@router.post("/verify-reset-otp")
def verify_reset_otp(
    data: VerifyOTPSchema,
    db: Session = Depends(get_db),
):
    """Verify a forgot-password OTP without consuming it before password reset."""
    clean_email = normalize_email(data.email)
    clean_otp = str(data.otp).strip()
    cleanup_expired_otps()
    stored = generated_otps.get(clean_email)
    if not stored:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP not found or expired. Please request a new OTP.",
        )
    if not secrets.compare_digest(str(stored.get("otp", "")), clean_otp):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OTP.",
        )

    provider = (
        db.query(Provider)
        .filter(func.lower(func.trim(Provider.email)) == clean_email)
        .first()
    )
    user = None if provider else (
        db.query(User)
        .filter(func.lower(func.trim(User.email)) == clean_email)
        .first()
    )
    if provider is None and user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found for this email. Please register first.",
        )

    verified_reset_otps[clean_email] = {
        "otp": clean_otp,
        "verified_at": time.time(),
    }
    return {"success": True, "message": "OTP verified successfully."}


@router.post("/reset-password")
def reset_password(
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    clean_email = normalize_email(data.email)
    clean_otp = str(data.otp).strip()
    new_password = data.new_password or ""
    if len(new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password must contain at least 8 characters.",
        )
    cleanup_expired_otps()
    stored = generated_otps.get(clean_email)
    verified = verified_reset_otps.get(clean_email)

    if not verified or time.time() - verified.get("verified_at", 0) > OTP_EXPIRY_SECONDS:
        verified_reset_otps.pop(clean_email, None)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please verify the OTP before resetting your password.",
        )
    if not secrets.compare_digest(str(verified.get("otp", "")), clean_otp):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP verification does not match. Please verify again.",
        )

    if not stored:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP not found or expired. Please request a new OTP.",
        )
    if not secrets.compare_digest(str(stored.get("otp", "")), clean_otp):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OTP.",
        )
    provider = (
        db.query(Provider)
        .filter(func.lower(func.trim(Provider.email)) == clean_email)
        .first()
    )
    user = None if provider else (
        db.query(User)
        .filter(func.lower(func.trim(User.email)) == clean_email)
        .first()
    )
    account = provider or user
    if account is None:
        generated_otps.pop(clean_email, None)
        verified_reset_otps.pop(clean_email, None)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found for this email. Please register first.",
        )
    account.password_hash = password_hasher.hash(new_password)
    try:
        db.commit()
        db.refresh(account)
    except Exception as exc:
        db.rollback()
        print("Reset password database error:", repr(exc))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save the new password.",
        ) from exc
    generated_otps.pop(clean_email, None)
    verified_reset_otps.pop(clean_email, None)
    return {
        "success": True,
        "message": "Password reset successfully.",
    }
# =========================================================
# VERIFY OTP
# =========================================================
@router.post("/verify-otp")
def verify_otp(
    data: VerifyOTPSchema,
    db: Session = Depends(get_db),
):
    clean_email = normalize_email(
        data.email
    )
    clean_otp = str(
        data.otp
    ).strip()
    cleanup_expired_otps()
    stored = generated_otps.get(
        clean_email
    )
    # -----------------------------------------------------
    # OTP NOT FOUND
    # -----------------------------------------------------
    if not stored:
        raise HTTPException(
            status_code=(
                status.HTTP_400_BAD_REQUEST
            ),
            detail=(
                "OTP not found or expired. "
                "Please request a new OTP."
            ),
        )
    # -----------------------------------------------------
    # OTP EXPIRED
    # -----------------------------------------------------
    if (
        time.time()
        - stored["created_at"]
        > OTP_EXPIRY_SECONDS
    ):
        generated_otps.pop(
            clean_email,
            None
        )
        raise HTTPException(
            status_code=(
                status.HTTP_400_BAD_REQUEST
            ),
            detail=(
                "OTP has expired. "
                "Please request a new OTP."
            ),
        )
    # -----------------------------------------------------
    # INVALID OTP
    # -----------------------------------------------------
    if not secrets.compare_digest(
        str(
            stored["otp"]
        ),
        clean_otp,
    ):
        raise HTTPException(
            status_code=(
                status.HTTP_400_BAD_REQUEST
            ),
            detail="Invalid OTP.",
        )
    # =====================================================
    # CHECK PROVIDER
    # =====================================================
    provider = (
        db.query(Provider)
        .filter(
            func.lower(func.trim(Provider.email)) == clean_email
        )
        .first()
    )
    if provider:
        generated_otps.pop(
            clean_email,
            None
        )
        # Provider-initiated deletion keeps the existing login-time recovery
        # behavior. Admin deletion is intentionally different: the provider
        # stays in a blank/deleted state until an admin restores the account.
        if (
            provider.deletion_requested_at is not None
            and provider.deletion_source != "admin"
        ):
            now = utc_now_naive()
            can_restore = (
                provider.permanent_delete_at is None
                or now < provider.permanent_delete_at
            )
            if can_restore:
                provider.deletion_requested_at = None
                provider.permanent_delete_at = None
                provider.deletion_source = None
                db.commit()
                db.refresh(provider)
        is_deleted = provider.deletion_requested_at is not None
        return {
            "success": True,
            "message": "OTP verified successfully",
            "role": "provider",
            "account_id": provider.id,
            "provider_id": provider.id,
            "full_name": provider.full_name,
            "email": provider.email,
            "phone": provider.phone,
            "status": provider.status,
            "is_deleted": is_deleted,
            "deletion_requested_at": provider.deletion_requested_at,
            "permanent_delete_at": provider.permanent_delete_at,
            "deletion_source": provider.deletion_source,
        }
    # =====================================================
    # CHECK USER
    # =====================================================
    user = (
        db.query(User)
        .filter(
            func.lower(func.trim(User.email)) == clean_email
        )
        .first()
    )
    if user:
        generated_otps.pop(
            clean_email,
            None
        )
        return {
            "success": True,
            "message": (
                "OTP verified successfully"
            ),
            "role": "user",
            "account_id": user.id,
            "user_id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone,
        }
    # =====================================================
    # UNREGISTERED USER
    # =====================================================
    return {
        "success": True,
        "message": (
            "OTP verified successfully"
        ),
        "role": "unregistered",
        "email": clean_email,
    }
