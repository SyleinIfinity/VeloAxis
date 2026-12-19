from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException


async def http_error(request: Request, error: HTTPException) -> JSONResponse:
    return JSONResponse(
        {
            "code": f"HTTP_{error.status_code}",
            "message": error.detail
            if isinstance(error.detail, str)
            else "Request rejected",
            "request_id": request.state.request_id,
        },
        status_code=error.status_code,
        headers=error.headers,
    )
