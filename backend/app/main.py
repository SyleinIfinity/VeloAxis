import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import sessionmaker
from starlette.exceptions import HTTPException

from app.api.router import router
from app.core.config import BACKEND_DIR, DEFAULT_PUBLIC_WEB_ORIGINS, Settings
from app.core.exceptions import http_error, validation_error
from app.core.logging import request_id
from app.core.security import LoginRateLimiter
from app.core.web_origins import WebOrigins
from app.db.session import database_engine
from app.integrations.locations import LocationsCache

CORS_ALLOWED_ORIGINS = DEFAULT_PUBLIC_WEB_ORIGINS


def create_app(settings: Settings | None = None) -> FastAPI:
    config = (
        settings
        if settings is not None
        else (
            Settings(_env_file=None) if os.getenv("APP_ENV") == "test" else Settings()
        )
    )

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        config.check_runtime()
        dsn = config.database_url.get_secret_value() if config.database_url else ""
        engine = database_engine(dsn) if dsn else None
        application.state.settings = config
        application.state.database_session = (
            sessionmaker(
                bind=engine,
                expire_on_commit=False,
                info={"environment": config.app_env},
            )
            if engine is not None
            else None
        )
        try:
            yield
        finally:
            if engine is not None:
                engine.dispose()

    application = FastAPI(title="VeloAxis API", version="0.6.0", lifespan=lifespan)
    application.state.settings = config
    application.state.login_rate_limiter = LoginRateLimiter()
    application.state.locations_cache = LocationsCache()
    application.add_middleware(WebOrigins, settings=config)
    application.middleware("http")(request_id)
    application.add_exception_handler(HTTPException, http_error)
    application.add_exception_handler(RequestValidationError, validation_error)
    application.include_router(router)

    dist_dir = BACKEND_DIR.parent / "frontend" / "apps" / "storefront" / "dist"
    index_file = dist_dir / "index.html"
    if config.app_env == "dev" and index_file.is_file():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            application.mount(
                "/assets", StaticFiles(directory=assets_dir), name="assets"
            )
        images_dir = dist_dir / "images"
        if images_dir.is_dir():
            application.mount(
                "/images", StaticFiles(directory=images_dir), name="images"
            )

        @application.get("/{full_path:path}", include_in_schema=False)
        def spa_fallback(full_path: str) -> FileResponse:
            if full_path.partition("/")[0] in {"api", "internal", "admin", "staff"}:
                raise HTTPException(status_code=404, detail="Not Found")
            candidate = (dist_dir / full_path).resolve()
            if (
                full_path
                and candidate.is_file()
                and candidate.is_relative_to(dist_dir.resolve())
            ):
                return FileResponse(candidate)
            return FileResponse(index_file)

    return application


app = create_app()
