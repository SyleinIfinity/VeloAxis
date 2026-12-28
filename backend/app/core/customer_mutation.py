from fastapi import Header, HTTPException, Request

from app.core.web_origins import web_scope


def customer_mutation(
    request: Request, x_requested_with: str | None = Header(default=None)
) -> None:
    """Custom header prevents form CSRF; CORS controls cross-origin preflights."""
    origin = request.headers.get("origin")
    settings = request.app.state.settings
    scope = web_scope(request.url.path)
    if scope == "office":
        allowed = settings.office_origins()
    elif scope == "media":
        allowed = settings.allowed_web_origins() + settings.office_origins()
    else:
        allowed = settings.allowed_web_origins()
    if x_requested_with != "VeloAxis" or (origin and origin not in allowed):
        raise HTTPException(403, "Nguồn yêu cầu không hợp lệ.")
