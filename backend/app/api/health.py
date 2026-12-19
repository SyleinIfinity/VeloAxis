import logging
from typing import Literal

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

router = APIRouter(prefix="/api/v1/health", tags=["health"])
logger = logging.getLogger(__name__)


class HealthStatus(BaseModel):
    status: Literal["ok", "unavailable"]


@router.get("/live", operation_id="getLiveness")
def liveness() -> HealthStatus:
    return HealthStatus(status="ok")


@router.get(
    "/ready", operation_id="getReadiness", responses={503: {"model": HealthStatus}}
)
def readiness(request: Request, response: Response) -> HealthStatus:
    session_factory = request.app.state.database_session
    if session_factory is not None:
        try:
            with session_factory() as session:
                session.execute(text("SELECT 1"))
            return HealthStatus(status="ok")
        except SQLAlchemyError:
            logger.warning("Database readiness check failed")
    response.status_code = 503
    return HealthStatus(status="unavailable")
