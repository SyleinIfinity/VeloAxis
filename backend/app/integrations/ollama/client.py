"""Classify shopping activities only. No user text, identifiers or catalog data leave the API."""

from threading import BoundedSemaphore
from time import monotonic

import httpx
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request
from google.oauth2.id_token import fetch_id_token

from app.core.config import Settings

_slot = BoundedSemaphore(1)
_retry_at = 0.0


def classify(settings: Settings, activity: str) -> str:
    global _retry_at
    base = settings.ollama_url.rstrip("/")
    if not base or not activity or monotonic() < _retry_at or not _slot.acquire(False):
        return ""
    try:
        headers = {}
        if base.startswith("https://"):
            headers["Authorization"] = "Bearer " + fetch_id_token(Request(), base)
        response = httpx.post(
            base + "/api/chat",
            headers=headers,
            timeout=15,
            json={
                "model": settings.ollama_model,
                "stream": False,
                "think": False,
                "options": {"num_ctx": 4096, "num_predict": 12, "temperature": 0},
                "messages": [
                    {
                        "role": "user",
                        "content": "Chỉ trả lời BIKE hoặc ACCESSORY cho nhu cầu: "
                        + activity,
                    }
                ],
            },
        )
        response.raise_for_status()
        label = response.json()["message"]["content"].strip()
        return label if label in {"BIKE", "ACCESSORY"} else ""
    except (
        GoogleAuthError,
        httpx.HTTPError,
        ValueError,
        KeyError,
        TypeError,
        AttributeError,
    ):
        _retry_at = monotonic() + 30
        return ""
    finally:
        _slot.release()
