"""Password-reset e-mail delivery.

Providers (EMAIL_PROVIDER):
- "smtp"   Gmail SMTP with an App Password. Port 465 uses SSL, other ports STARTTLS.
           Blocking smtplib runs outside FastAPI's event loop.
- "brevo"  Brevo transactional e-mail over HTTPS (BREVO_API_KEY).
- "resend" Resend over HTTPS (RESEND_API_KEY).
The HTTPS providers exist because Render's free plan blocks outbound SMTP ports.
Errors never contain the password, API key or the code that was sent.
"""
from __future__ import annotations

import asyncio
import smtplib
from email.message import EmailMessage

import httpx

from app.core.config import settings

BREVO_URL = "https://api.brevo.com/v3/smtp/email"
RESEND_URL = "https://api.resend.com/emails"
PROVIDERS = ("smtp", "brevo", "resend")


class EmailDeliveryError(RuntimeError):
    """Delivery failed; the message is safe to log."""


def mask_email(email: str) -> str:
    """ph***@gmail.com: enough to recognise an address in logs, not to harvest it."""
    local, _, domain = (email or "").partition("@")
    return f"{local[:2]}***@{domain}" if domain else "***"


def clean_app_password(value: str) -> str:
    """Google shows App Passwords as 'abcd efgh ijkl mnop'; SMTP needs them without spaces."""
    return "".join((value or "").split())


def provider() -> str:
    name = (settings.EMAIL_PROVIDER or "smtp").strip().lower()
    if name not in PROVIDERS:
        raise EmailDeliveryError(f"Unknown EMAIL_PROVIDER '{name}' (expected one of {', '.join(PROVIDERS)})")
    return name


def sender_address() -> str:
    return (settings.EMAIL_FROM or settings.SMTP_FROM_EMAIL or settings.SMTP_USERNAME).strip()


def email_is_configured() -> bool:
    try:
        name = provider()
    except EmailDeliveryError:
        return False
    if name == "brevo":
        return bool(settings.BREVO_API_KEY and sender_address())
    if name == "resend":
        return bool(settings.RESEND_API_KEY and sender_address())
    return smtp_is_configured()


def smtp_is_configured() -> bool:
    return bool(settings.SMTP_USERNAME.strip() and clean_app_password(settings.SMTP_APP_PASSWORD))


def _content(otp: str) -> tuple[str, str]:
    subject = "Mã đặt lại mật khẩu SmartVOCAB AI"
    body = (
        f"Mã đặt lại mật khẩu SmartVOCAB AI của bạn là: {otp}\n\n"
        f"Mã có hiệu lực trong {settings.PASSWORD_RESET_OTP_TTL_MINUTES} phút và chỉ dùng được một lần.\n"
        "Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.\n\n"
        f"Your SmartVOCAB AI password reset code is: {otp}\n"
        f"It expires in {settings.PASSWORD_RESET_OTP_TTL_MINUTES} minutes."
    )
    return subject, body


def _send_smtp_sync(email: str, otp: str) -> None:
    if not smtp_is_configured():
        raise EmailDeliveryError("SMTP is not configured (SMTP_USERNAME / SMTP_APP_PASSWORD missing)")
    subject, body = _content(otp)
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = f"{settings.SMTP_FROM_NAME} <{sender_address()}>"
    message["To"] = email
    message.set_content(body)
    port = int(settings.SMTP_PORT)
    try:
        if port == 465:
            server = smtplib.SMTP_SSL(settings.SMTP_HOST, port, timeout=15)
        else:
            server = smtplib.SMTP(settings.SMTP_HOST, port, timeout=15)
            server.starttls()
        with server:
            server.login(settings.SMTP_USERNAME.strip(), clean_app_password(settings.SMTP_APP_PASSWORD))
            server.send_message(message)
    except smtplib.SMTPAuthenticationError as exc:
        raise EmailDeliveryError(
            f"SMTPAuthenticationError {exc.smtp_code}: Gmail rejected the username/App Password"
        ) from None
    except (smtplib.SMTPException, OSError) as exc:
        raise EmailDeliveryError(f"{type(exc).__name__}: {str(exc)[:200]}") from None


async def _post(url: str, headers: dict, payload: dict, name: str) -> None:
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.post(url, headers=headers, json=payload)
    except httpx.HTTPError as exc:
        raise EmailDeliveryError(f"{name} request failed: {type(exc).__name__}") from None
    if response.status_code >= 400:
        raise EmailDeliveryError(f"{name} HTTP {response.status_code}: {response.text[:200]}")


async def _send_brevo(email: str, otp: str) -> None:
    if not settings.BREVO_API_KEY or not sender_address():
        raise EmailDeliveryError("Brevo is not configured (BREVO_API_KEY / EMAIL_FROM missing)")
    subject, body = _content(otp)
    await _post(
        BREVO_URL,
        {"api-key": settings.BREVO_API_KEY, "accept": "application/json"},
        {
            "sender": {"name": settings.SMTP_FROM_NAME, "email": sender_address()},
            "to": [{"email": email}],
            "subject": subject,
            "textContent": body,
        },
        "Brevo",
    )


async def _send_resend(email: str, otp: str) -> None:
    if not settings.RESEND_API_KEY or not sender_address():
        raise EmailDeliveryError("Resend is not configured (RESEND_API_KEY / EMAIL_FROM missing)")
    subject, body = _content(otp)
    await _post(
        RESEND_URL,
        {"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
        {"from": f"{settings.SMTP_FROM_NAME} <{sender_address()}>", "to": [email], "subject": subject, "text": body},
        "Resend",
    )


async def send_password_reset_email(email: str, otp: str) -> None:
    name = provider()
    if name == "brevo":
        await _send_brevo(email, otp)
    elif name == "resend":
        await _send_resend(email, otp)
    else:
        await asyncio.to_thread(_send_smtp_sync, email, otp)
