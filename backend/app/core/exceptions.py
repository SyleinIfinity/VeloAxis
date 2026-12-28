"""Unified FastAPI error envelopes ({code, message, details?, request_id})."""

from __future__ import annotations

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException


def _request_id(request: Request) -> str:
    return str(getattr(request.state, "request_id", ""))


async def http_error(request: Request, error: HTTPException) -> JSONResponse:
    detail = error.detail if isinstance(error.detail, dict) else {}
    body: dict[str, object] = {
        "code": detail.get("code", getattr(error, "code", f"HTTP_{error.status_code}")),
        "message": detail.get("message")
        or (error.detail if isinstance(error.detail, str) else "Request rejected"),
        "request_id": _request_id(request),
    }
    if "details" in detail and detail["details"] is not None:
        body["details"] = detail["details"]
    return JSONResponse(
        body,
        status_code=error.status_code,
        headers=error.headers,
    )


async def validation_error(
    request: Request, error: RequestValidationError
) -> JSONResponse:
    """Return a uniform 422 error envelope without echoing raw request input values."""
    issues = [
        {"loc": list(issue["loc"]), "msg": issue["msg"], "type": issue["type"]}
        for issue in error.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={
            "code": "VALIDATION_ERROR",
            "message": "Vui lòng kiểm tra lại thông tin đã nhập.",
            "details": issues,
            "detail": issues,
            "request_id": _request_id(request),
        },
    )
