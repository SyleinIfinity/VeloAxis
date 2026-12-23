from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import sessionmaker
from starlette.exceptions import HTTPException

from app.api.router import router
from app.core.config import Settings
from app.core.exceptions import http_error
from app.core.logging import request_id
from app.db.session import database_engine

CORS_ALLOWED_ORIGINS = (
    "https://veloaxis-web-375864115023.asia-southeast1.run.app",
    "https://veloaxis.liems.io.vn",
)


def create_app(settings: Settings | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        config = settings if settings is not None else Settings()
        dsn = config.database_url.get_secret_value() if config.database_url else ""
        engine = database_engine(dsn) if dsn else None
        application.state.database_session = (
            sessionmaker(bind=engine, expire_on_commit=False)
            if engine is not None
            else None
        )
        try:
            yield
        finally:
            if engine is not None:
                engine.dispose()

    application = FastAPI(title="VeloAxis API", version="0.1.0", lifespan=lifespan)
    application.middleware("http")(request_id)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(CORS_ALLOWED_ORIGINS),
        allow_methods=["*"],
        allow_headers=["*"],
    )
    application.add_exception_handler(HTTPException, http_error)
    application.include_router(router)
    return application


app = create_app()
