from fastapi import Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException


async def http_error(request: Request, error: HTTPException) -> JSONResponse:
    detail = error.detail if isinstance(error.detail, dict) else {}
    return JSONResponse(
        {
            "code": detail.get(
                "code", getattr(error, "code", f"HTTP_{error.status_code}")
            ),
            "message": detail.get("message")
            or (error.detail if isinstance(error.detail, str) else "Request rejected"),
            "request_id": request.state.request_id,
        },
        status_code=error.status_code,
        headers=error.headers,
    )


async def validation_error(
    request: Request, error: RequestValidationError
) -> JSONResponse:
    # FastAPI includes the raw input (sometimes the entire body) on invalid fields.
    if request.url.path.startswith(
        ("/api/v1/auth/", "/api/v1/me/password", "/api/v1/me/email/")
    ):
        return JSONResponse(
            status_code=422,
            content={
                "code": "HTTP_422",
                "message": "Vui lòng kiểm tra lại thông tin đã nhập.",
                "request_id": request.state.request_id,
                "detail": [
                    {key: issue[key] for key in ("loc", "msg", "type")}
                    for issue in error.errors()
                ],
            },
        )
    return await request_validation_exception_handler(request, error)
