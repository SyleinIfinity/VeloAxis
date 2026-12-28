from fastapi import Request

from app.integrations.gcs.storage import GcsStorage, MediaStorage


def get_storage(request: Request) -> MediaStorage:
    override = getattr(request.app.state, "media_storage", None)
    return override if override is not None else GcsStorage(request.app.state.settings)
