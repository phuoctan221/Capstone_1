"""Check the AI Coach's Gemini setup without printing the API key.

Usage (from backend/):  python scripts/check_gemini.py [--model gemini-x]

Sends one short "ping" request and prints the HTTP status and the first
300 characters of the response body, with the key redacted.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import settings  # noqa: E402

BASE = "https://generativelanguage.googleapis.com/v1beta"
HINTS = {
    400: "Key sai/đã xoá, hoặc yêu cầu không hợp lệ: tạo key mới ở Google AI Studio.",
    403: "Key bị giới hạn hoặc project chưa bật Gemini API: kiểm tra trong AI Studio.",
    404: "Model không tồn tại với key này: đổi GEMINI_MODEL (xem danh sách model bên dưới).",
    429: "Hết hạn mức hoặc gọi quá nhanh: chờ một lúc, hoặc giảm tần suất.",
}


def redact(text: str, key: str) -> str:
    return text.replace(key, "***") if key else text


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default=settings.GEMINI_MODEL)
    args = parser.parse_args()
    key = settings.GEMINI_API_KEY.strip()

    print("== Cấu hình (không in key)")
    print(f"   GEMINI_API_KEY : {'đã có, dài ' + str(len(key)) + ' ký tự' if key else 'CHƯA CÓ'}")
    print(f"   GEMINI_MODEL   : {args.model}")
    cf = bool(settings.CF_ACCOUNT_ID and settings.CF_API_TOKEN)
    print(f"   Cloudflare AI  : {'đã cấu hình (dự phòng)' if cf else 'chưa cấu hình'}")
    if not key:
        print("\n=> Thiếu GEMINI_API_KEY trong backend/.env: tạo key ở Google AI Studio rồi dán vào .env.")
        return 2

    headers = {"x-goog-api-key": key}
    payload = {"contents": [{"parts": [{"text": "Reply with the single word: pong"}]}]}
    print(f"\n== Gọi thử {args.model}:generateContent")
    try:
        response = httpx.post(f"{BASE}/models/{args.model}:generateContent", headers=headers, json=payload, timeout=30)
    except httpx.HTTPError as exc:
        print(f"!!  {type(exc).__name__}: {redact(str(exc), key)[:300]}")
        return 3
    print(f"   HTTP {response.status_code}")
    body = redact(response.text, key)
    if response.status_code == 200:
        try:
            parts = response.json()["candidates"][0]["content"]["parts"]
            text = " ".join(p.get("text", "") for p in parts if not p.get("thought"))
            print(f"OK  Gemini trả lời: {text.strip()[:120]!r}")
        except (KeyError, IndexError, ValueError):
            print(f"!!  200 nhưng không đọc được câu trả lời: {body[:300]}")
            return 4
        return 0

    print(f"!!  {body[:300]}")
    print(f"=> {HINTS.get(response.status_code, 'Xem thông báo lỗi ở trên.')}")
    if response.status_code == 404:
        listing = httpx.get(f"{BASE}/models", headers=headers, timeout=30)
        if listing.status_code == 200:
            names = [m["name"].removeprefix("models/") for m in listing.json().get("models", [])
                     if "generateContent" in m.get("supportedGenerationMethods", [])]
            print("   Model dùng được với key này: " + ", ".join(names[:15]))
    return 5


if __name__ == "__main__":
    raise SystemExit(main())
