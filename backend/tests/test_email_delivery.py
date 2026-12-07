"""Password-reset e-mail delivery: provider choice, App Password cleanup, logging."""
from __future__ import annotations

import smtplib
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from tests.support import ApiTestCase  # noqa: I001 - must load first: it selects the test database

import httpx

from app.core.config import settings
from app.db import mongodb
from app.services import email_service

SMTP_OK = {
    "EMAIL_PROVIDER": "smtp",
    "SMTP_USERNAME": "sender@gmail.com",
    "SMTP_APP_PASSWORD": "abcd efgh ijkl mnop",
    "SMTP_FROM_EMAIL": "",
    "SMTP_PORT": 587,
}


def configured(**values):
    return patch.multiple(settings, **values)


class EmailProviderTests(unittest.IsolatedAsyncioTestCase):
    async def test_smtp_starttls_logs_in_with_spaces_removed(self):
        server = MagicMock()
        smtp_class = MagicMock(return_value=server)
        server.__enter__.return_value = server
        with configured(**SMTP_OK), patch("smtplib.SMTP", smtp_class), patch("smtplib.SMTP_SSL") as ssl_class:
            await email_service.send_password_reset_email("learner@example.com", "123456")
        smtp_class.assert_called_once_with("smtp.gmail.com", 587, timeout=15)
        ssl_class.assert_not_called()
        server.starttls.assert_called_once()
        server.login.assert_called_once_with("sender@gmail.com", "abcdefghijklmnop")
        sent = server.send_message.call_args.args[0]
        self.assertEqual(sent["To"], "learner@example.com")
        self.assertIn("123456", sent.get_content())

    async def test_port_465_uses_ssl(self):
        server = MagicMock()
        server.__enter__.return_value = server
        ssl_class = MagicMock(return_value=server)
        with configured(**{**SMTP_OK, "SMTP_PORT": 465}), patch("smtplib.SMTP_SSL", ssl_class), patch("smtplib.SMTP") as plain:
            await email_service.send_password_reset_email("learner@example.com", "123456")
        ssl_class.assert_called_once_with("smtp.gmail.com", 465, timeout=15)
        plain.assert_not_called()
        server.starttls.assert_not_called()

    async def test_smtp_auth_error_is_reported_without_the_password(self):
        server = MagicMock()
        server.__enter__.return_value = server
        server.login.side_effect = smtplib.SMTPAuthenticationError(535, b"5.7.8 Username and Password not accepted")
        with configured(**SMTP_OK), patch("smtplib.SMTP", MagicMock(return_value=server)):
            with self.assertRaises(email_service.EmailDeliveryError) as caught:
                await email_service.send_password_reset_email("learner@example.com", "123456")
        self.assertIn("535", str(caught.exception))
        self.assertNotIn("abcd", str(caught.exception))

    async def test_missing_smtp_config_raises(self):
        with configured(**{**SMTP_OK, "SMTP_APP_PASSWORD": ""}):
            with self.assertRaises(email_service.EmailDeliveryError):
                await email_service.send_password_reset_email("learner@example.com", "123456")

    async def test_brevo_posts_over_https(self):
        post = AsyncMock(return_value=httpx.Response(201, json={"messageId": "x"}))
        with configured(EMAIL_PROVIDER="brevo", BREVO_API_KEY="brevo-key", EMAIL_FROM="no-reply@app.test"), \
                patch("httpx.AsyncClient.post", post), patch("smtplib.SMTP") as smtp_class:
            await email_service.send_password_reset_email("learner@example.com", "123456")
        smtp_class.assert_not_called()
        url = post.call_args.args[0]
        self.assertEqual(url, email_service.BREVO_URL)
        self.assertEqual(post.call_args.kwargs["headers"]["api-key"], "brevo-key")
        payload = post.call_args.kwargs["json"]
        self.assertEqual(payload["sender"]["email"], "no-reply@app.test")
        self.assertEqual(payload["to"], [{"email": "learner@example.com"}])

    async def test_resend_posts_over_https(self):
        post = AsyncMock(return_value=httpx.Response(200, json={"id": "x"}))
        with configured(EMAIL_PROVIDER="resend", RESEND_API_KEY="re_key", EMAIL_FROM="no-reply@app.test"), \
                patch("httpx.AsyncClient.post", post):
            await email_service.send_password_reset_email("learner@example.com", "123456")
        self.assertEqual(post.call_args.args[0], email_service.RESEND_URL)
        self.assertEqual(post.call_args.kwargs["headers"]["Authorization"], "Bearer re_key")
        self.assertEqual(post.call_args.kwargs["json"]["to"], ["learner@example.com"])

    async def test_https_error_status_raises(self):
        post = AsyncMock(return_value=httpx.Response(401, text='{"message":"Key not found"}'))
        with configured(EMAIL_PROVIDER="brevo", BREVO_API_KEY="brevo-key", EMAIL_FROM="no-reply@app.test"), \
                patch("httpx.AsyncClient.post", post):
            with self.assertRaises(email_service.EmailDeliveryError) as caught:
                await email_service.send_password_reset_email("learner@example.com", "123456")
        self.assertIn("401", str(caught.exception))
        self.assertNotIn("brevo-key", str(caught.exception))

    def test_unknown_provider_is_rejected(self):
        with configured(EMAIL_PROVIDER="pigeon"):
            self.assertFalse(email_service.email_is_configured())

    def test_mask_email(self):
        self.assertEqual(email_service.mask_email("phuong@gmail.com"), "ph***@gmail.com")
        self.assertEqual(email_service.mask_email("bad"), "***")


class PasswordResetDeliveryFailureTests(ApiTestCase):
    async def test_failure_is_logged_otp_removed_and_response_neutral(self):
        await self.register(password="oldpass123")
        failing = AsyncMock(side_effect=email_service.EmailDeliveryError("SMTPAuthenticationError 535: rejected"))
        with patch("app.services.email_service.send_password_reset_email", new=failing), \
                self.assertLogs("uvicorn.error", level="ERROR") as logs:
            response = await self.client.post("/auth/password-reset/request", json={"email": self.email})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {"message": "If that email is registered, a verification code has been sent."},
        )
        unknown = await self.client.post("/auth/password-reset/request", json={"email": "nobody@example.com"})
        self.assertEqual(unknown.json(), response.json())
        line = "\n".join(logs.output)
        self.assertIn("SMTPAuthenticationError", line)
        self.assertIn(email_service.mask_email(self.email), line)
        self.assertNotIn(self.email, line)
        db = mongodb.get_database()
        self.assertEqual(await db.password_reset_otps.count_documents({"email": self.email}), 0)
