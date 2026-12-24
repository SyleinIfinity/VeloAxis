from fastapi import Header, HTTPException, Request


def customer_mutation(
    request: Request, x_requested_with: str | None = Header(default=None)
) -> None:
    """Custom header prevents form CSRF; CORS controls cross-origin preflights."""
    origin = request.headers.get("origin")
    allowed = request.app.state.settings.allowed_web_origins()
    if x_requested_with != "VeloAxis" or (origin and origin not in allowed):
        raise HTTPException(403, "Nguồn yêu cầu không hợp lệ.")
