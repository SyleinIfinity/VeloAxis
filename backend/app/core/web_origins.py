"""Scope credentialed browser requests to the two ERD-v7 web applications."""

from typing import Literal

from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.core.config import Settings


def web_scope(path: str) -> Literal["office", "store", "media"]:
    route = path.removeprefix("/api/v1/")
    group = route.partition("/")[0]
    if group == "media":
        return "media"
    if group in {"admin", "staff", "internal", "operations"} or route.startswith(
        "auth/staff/"
    ):
        return "office"
    return "store"


class WebOrigins:
    def __init__(self, app: ASGIApp, settings: Settings) -> None:
        self.app = app
        self.store = settings.allowed_web_origins()
        self.office = settings.office_origins()
        if set(self.store).intersection(self.office):
            raise ValueError("Storefront and Backoffice must use different origins")

        def cors(origins: tuple[str, ...]) -> CORSMiddleware:
            return CORSMiddleware(
                app,
                allow_origins=origins,
                allow_credentials=True,
                allow_methods=["*"],
                allow_headers=["*"],
            )

        self.store_api = cors(self.store)
        self.office_api = cors(self.office)
        self.media_api = cors(self.store + self.office)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        path = scope.get("path", "")
        if scope["type"] != "http" or not path.startswith("/api/v1/"):
            await self.app(scope, receive, send)
            return

        area = web_scope(path)
        if area == "media":
            await self.media_api(scope, receive, send)
            return
        internal = area == "office"
        origin = Headers(scope=scope).get("origin")
        # CORS alone only prevents reading a response. Reject cross-app writes too.
        if origin in (self.store if internal else self.office):
            await JSONResponse(
                {"code": "HTTP_403", "message": "Nguồn yêu cầu không hợp lệ."},
                status_code=403,
            )(scope, receive, send)
            return
        handler = self.office_api if internal else self.store_api
        await handler(scope, receive, send)
