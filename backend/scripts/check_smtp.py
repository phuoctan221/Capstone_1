"""Check the password-reset e-mail setup without printing any secret.

Usage (from backend/):
    python scripts/check_smtp.py               # config + TCP + login
    python scripts/check_smtp.py --to me@x.com # also send one test e-mail

Prints only "set / not set", lengths and error class names; never the password.
"""
from __future__ import annotations

import argparse
import smtplib
import socket
import sys
from email.message import EmailMessage
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import settings  # noqa: E402


def mark(ok: bool) -> str:
    return "OK " if ok else "!! "


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--to", help="send a test e-mail to this address")
    args = parser.parse_args()

    host, port = settings.SMTP_HOST, int(settings.SMTP_PORT)
    username = settings.SMTP_USERNAME.strip()
    password = "".join(settings.SMTP_APP_PASSWORD.split())
    sender = (settings.SMTP_FROM_EMAIL or username).strip()
    provider = getattr(settings, "EMAIL_PROVIDER", "smtp")

    print("== Cấu hình (không in bí mật)")
    print(f"   EMAIL_PROVIDER     : {provider}")
    print(f"   SMTP_HOST:PORT     : {host}:{port}")
    print(f"{mark(bool(username))}SMTP_USERNAME      : {'đã có' if username else 'CHƯA CÓ'}")
    print(f"{mark(len(password) == 16)}SMTP_APP_PASSWORD  : {'đã có' if password else 'CHƯA CÓ'}, dài {len(password)} ký tự (bỏ dấu cách; App Password của Google = 16)")
    same = sender.lower() == username.lower()
    print(f"{mark(same or not username)}SMTP_FROM_EMAIL    : {'trùng SMTP_USERNAME' if same else 'KHÁC SMTP_USERNAME (Gmail có thể từ chối hoặc đổi người gửi)'}")
    if not username or not password:
        print("\n=> Thiếu SMTP_USERNAME hoặc SMTP_APP_PASSWORD trong backend/.env. Dừng ở đây.")
        return 2

    print(f"\n== Kết nối TCP tới {host}:{port} (timeout 10 s)")
    try:
        socket.create_connection((host, port), timeout=10).close()
        print("OK  mở được cổng")
    except OSError as exc:
        print(f"!!  {type(exc).__name__}: {exc}")
        print("=> Mạng đang chặn cổng này. Thử SMTP_PORT=465 hoặc đổi mạng.")
        return 3

    print("\n== Đăng nhập SMTP")
    try:
        if port == 465:
            server = smtplib.SMTP_SSL(host, port, timeout=15)
        else:
            server = smtplib.SMTP(host, port, timeout=15)
            server.starttls()
        with server:
            server.login(username, password)
            print("OK  đăng nhập thành công")
            if args.to:
                message = EmailMessage()
                message["Subject"] = "SmartVOCAB AI - thư kiểm tra SMTP"
                message["From"] = f"{settings.SMTP_FROM_NAME} <{sender}>"
                message["To"] = args.to
                message.set_content("Thư kiểm tra cấu hình gửi mail của SmartVOCAB AI.")
                server.send_message(message)
                print(f"OK  đã gửi thư kiểm tra tới {args.to} (nhớ xem cả Spam)")
    except smtplib.SMTPAuthenticationError as exc:
        print(f"!!  SMTPAuthenticationError {exc.smtp_code}: {exc.smtp_error.decode(errors='replace')[:200]}")
        print("=> Sai App Password hoặc đang dùng mật khẩu Gmail thường. Tạo App Password mới.")
        return 4
    except Exception as exc:  # noqa: BLE001 - diagnostic script
        print(f"!!  {type(exc).__name__}: {str(exc)[:200]}")
        return 5
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
