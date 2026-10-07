import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from dotenv import load_dotenv


load_dotenv(override=True)


# ============================================================
# SMTP CONFIGURATION
# ============================================================

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.hostinger.com").strip()
SMTP_EMAIL = os.getenv("SMTP_EMAIL", "Info@naribazar.in").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "465"))


# ============================================================
# SEND PROVIDER BOOKING EMAIL
# ============================================================

def send_provider_booking_email(
    provider_email: str,
    provider_name: str,
    customer_name: str,
    service_name: str,
    booking_date: str,
    booking_time: str,
) -> bool:
    """
    Sends an instant HTML + plain-text email notification
    to the service provider when a new booking is placed.

    Email failures return False so the booking flow is not
    blocked by an email problem.
    """

    if not provider_email or not SMTP_EMAIL or not SMTP_PASSWORD:
        print(
            "Email notification skipped: "
            "Missing recipient email or SMTP credentials."
        )
        return False

    message = MIMEMultipart("alternative")
    message["Subject"] = "🌸 New Booking Alert - Nari Bazar"
    message["From"] = f"Nari Bazar Notification <{SMTP_EMAIL}>"
    message["To"] = provider_email

    text_body = f"""Hello {provider_name},

You have received a new service booking request on Nari Bazar!

Customer: {customer_name}
Service: {service_name}
Date: {booking_date}
Time: {booking_time}

Please log in to your NariBazar Provider Dashboard
to accept or reschedule this request.

Regards,
Nari Bazar Team
"""

    html_body = f"""
<html>
<body style="font-family: Arial, sans-serif; background-color: #f7f3fb; padding: 24px;">
    <div style="max-width: 540px; margin: auto; background: #ffffff; border-radius: 16px; padding: 28px; border: 1px solid #e9d5ff;">

        <h2 style="color: #7E22CE; margin-top: 0;">
            🌸 New Booking Request!
        </h2>

        <p style="color: #4b5563; font-size: 15px;">
            Hello <strong>{provider_name}</strong>,
            a customer has just placed a new service booking request with you on Nari Bazar.
        </p>

        <div style="background: #f5eefe; border-radius: 12px; padding: 18px; margin: 20px 0; border-left: 4px solid #7E22CE;">

            <p style="margin: 6px 0;">
                <strong>👤 Customer:</strong> {customer_name}
            </p>

            <p style="margin: 6px 0;">
                <strong>🛠️ Service:</strong> {service_name}
            </p>

            <p style="margin: 6px 0;">
                <strong>📅 Booking Date:</strong> {booking_date}
            </p>

            <p style="margin: 6px 0;">
                <strong>⏰ Booking Time:</strong> {booking_time}
            </p>

        </div>

        <p style="color: #6b7280; font-size: 14px;">
            Log in to your <strong>NariBazar Provider Dashboard</strong>
            to accept, decline, or reschedule this booking.
        </p>

        <hr style="border: none; border-top: 1px solid #f3e8ff; margin: 20px 0;" />

        <p style="font-size: 12px; color: #9ca3af; text-align: center;">
            Sent automatically by <strong>Nari Bazar Notification System</strong>.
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

    try:
        with smtplib.SMTP_SSL(
            SMTP_HOST,
            SMTP_PORT,
            timeout=15
        ) as server:

            server.login(
                SMTP_EMAIL,
                SMTP_PASSWORD
            )

            server.sendmail(
                SMTP_EMAIL,
                provider_email,
                message.as_string()
            )

        print(
            "Booking notification email successfully "
            f"sent to {provider_email}"
        )

        return True

    except Exception as exc:

        print(
            "SMTP Email Error:",
            exc
        )

        return False


# ============================================================
# SEND USER BOOKING STATUS EMAIL
# ============================================================

def send_user_booking_status_email(
    user_email: str,
    user_name: str,
    provider_name: str,
    service_name: str,
    booking_date: str,
    booking_time: str,
    status: str,
) -> bool:

    if not user_email:
        print(
            "User email is missing. "
            "Booking status email skipped."
        )
        return False

    if not SMTP_EMAIL or not SMTP_PASSWORD:
        print(
            "SMTP credentials are missing. "
            "User email skipped."
        )
        return False

    # ========================================================
    # BOOKING ACCEPTED
    # ========================================================

    if status == "accepted":

        subject = "🌸 Booking Accepted - Nari Bazar"

        plain_text = f"""Hello {user_name},

Good news! Your booking has been accepted.

Provider: {provider_name}
Service: {service_name}
Date: {booking_date}
Time: {booking_time}

Your provider has accepted your booking request.

Thank you for choosing Nari Bazar.

Regards,
Nari Bazar Team
"""

        html_body = f"""
<html>
<body style="font-family: Arial, sans-serif; background-color: #f7f3fb; padding: 24px;">

    <div style="
        max-width: 540px;
        margin: auto;
        background: #ffffff;
        border-radius: 16px;
        padding: 28px;
        border: 1px solid #e9d5ff;
    ">

        <h2 style="color:#a855f7; margin-top:0;">
            🌸 Booking Accepted
        </h2>

        <p style="color:#4b5563; font-size:15px;">
            Hello <strong>{user_name}</strong>,
        </p>

        <p style="color:#4b5563; font-size:15px;">
            Good news! Your booking has been
            <strong>accepted</strong> by the provider.
        </p>

        <div style="
            background:#f5eefe;
            border-radius:12px;
            padding:18px;
            margin:20px 0;
            border-left:4px solid #a855f7;
        ">

            <p style="margin:6px 0;">
                <strong>👤 Provider:</strong> {provider_name}
            </p>

            <p style="margin:6px 0;">
                <strong>🛠️ Service:</strong> {service_name}
            </p>

            <p style="margin:6px 0;">
                <strong>📅 Booking Date:</strong> {booking_date}
            </p>

            <p style="margin:6px 0;">
                <strong>⏰ Booking Time:</strong> {booking_time}
            </p>

        </div>

        <p style="color:#6b7280; font-size:14px;">
            Your provider has accepted your booking request.
        </p>

        <hr style="
            border:none;
            border-top:1px solid #f3e8ff;
            margin:20px 0;
        " />

        <p style="
            font-size:12px;
            color:#9ca3af;
            text-align:center;
        ">
            Sent automatically by
            <strong>Nari Bazar Notification System</strong>.
        </p>

    </div>

</body>
</html>
"""

    # ========================================================
    # BOOKING COMPLETED
    # ========================================================

    elif status == "completed":

        subject = "🌸 Booking Completed - Nari Bazar"

        plain_text = f"""Hello {user_name},

Your booking has been completed.

Provider: {provider_name}
Service: {service_name}
Date: {booking_date}
Time: {booking_time}

Thank you for using Nari Bazar.

Regards,
Nari Bazar Team
"""

        html_body = f"""
<html>
<body style="font-family: Arial, sans-serif; background-color: #f7f3fb; padding: 24px;">

    <div style="
        max-width: 540px;
        margin: auto;
        background: #ffffff;
        border-radius: 16px;
        padding: 28px;
        border: 1px solid #e9d5ff;
    ">

        <h2 style="color:#a855f7; margin-top:0;">
            🌸 Booking Completed
        </h2>

        <p style="color:#4b5563; font-size:15px;">
            Hello <strong>{user_name}</strong>,
        </p>

        <p style="color:#4b5563; font-size:15px;">
            Your booking has been
            <strong>completed</strong> successfully.
        </p>

        <div style="
            background:#f5eefe;
            border-radius:12px;
            padding:18px;
            margin:20px 0;
            border-left:4px solid #a855f7;
        ">

            <p style="margin:6px 0;">
                <strong>👤 Provider:</strong> {provider_name}
            </p>

            <p style="margin:6px 0;">
                <strong>🛠️ Service:</strong> {service_name}
            </p>

            <p style="margin:6px 0;">
                <strong>📅 Booking Date:</strong> {booking_date}
            </p>

            <p style="margin:6px 0;">
                <strong>⏰ Booking Time:</strong> {booking_time}
            </p>

        </div>

        <p style="color:#6b7280; font-size:14px;">
            Thank you for using <strong>Nari Bazar</strong>.
        </p>

        <hr style="
            border:none;
            border-top:1px solid #f3e8ff;
            margin:20px 0;
        " />

        <p style="
            font-size:12px;
            color:#9ca3af;
            text-align:center;
        ">
            Sent automatically by
            <strong>Nari Bazar Notification System</strong>.
        </p>

    </div>

</body>
</html>
"""

    # ========================================================
    # INVALID STATUS
    # ========================================================

    else:

        print(
            f"Unsupported booking email status: {status}"
        )

        return False

    # ========================================================
    # SEND EMAIL
    # ========================================================

    try:

        message = MIMEMultipart("alternative")

        message["Subject"] = subject
        message["From"] = (
            f"Nari Bazar Notification <{SMTP_EMAIL}>"
        )
        message["To"] = user_email

        message.attach(
            MIMEText(
                plain_text,
                "plain",
                "utf-8"
            )
        )

        message.attach(
            MIMEText(
                html_body,
                "html",
                "utf-8"
            )
        )

        with smtplib.SMTP_SSL(
            SMTP_HOST,
            SMTP_PORT,
            timeout=15
        ) as server:

            server.login(
                SMTP_EMAIL,
                SMTP_PASSWORD
            )

            server.sendmail(
                SMTP_EMAIL,
                [user_email],
                message.as_string()
            )

        print(
            f"User booking {status} email sent to {user_email}"
        )

        return True

    except Exception as error:

        print(
            f"Failed to send user booking {status} email:",
            error
        )

        return False
