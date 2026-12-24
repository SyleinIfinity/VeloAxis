import json
from pathlib import Path
from typing import Literal

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
BACKEND_ENV = BACKEND_DIR / ".env"

DEFAULT_PUBLIC_WEB_ORIGINS = (
    "https://veloaxis-web-375864115023.asia-southeast1.run.app",
    "https://veloaxis.liems.io.vn",
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_ENV, extra="ignore")

    app_env: Literal["dev", "test", "demo"] = "dev"
    database_url: SecretStr | None = None
    gcs_bucket: str = ""
    gcs_signer_service_account: str = ""
    gcs_credentials_path: str = ""
    ollama_url: str = ""
    ollama_model: str = "veloaxis-ai:latest"
    provinces_api_url: str = "https://provinces.open-api.vn/api/v2/?depth=2"
    provinces_timeout_seconds: float = 6
    provinces_cache_ttl_seconds: int = 86400

    mail_function_url: str = ""
    public_api_url: str = ""
    public_web_url: str = ""
    public_web_origins: str = ""

    google_client_id: str = ""
    google_client_secret: SecretStr | None = None
    google_oauth_client_file: str = ""
    facebook_app_id: str = ""
    facebook_app_secret: SecretStr | None = None

    session_cookie_name: str = "veloaxis_session"
    session_ttl_hours: int = 12
    oauth_state_cookie_name: str = "veloaxis_oauth_state"
    oauth_state_ttl_seconds: int = 300
    cookie_secure: bool | None = None

    def allowed_web_origins(self) -> tuple[str, ...]:
        origins: list[str] = list(DEFAULT_PUBLIC_WEB_ORIGINS)
        if self.public_web_url:
            cleaned = self.public_web_url.strip().rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)
        if self.public_web_origins:
            for item in self.public_web_origins.split(","):
                cleaned = item.strip().rstrip("/")
                if cleaned and cleaned not in origins:
                    origins.append(cleaned)
        if self.app_env in {"dev", "test"}:
            for local in ("http://127.0.0.1:5173", "http://localhost:5173"):
                if local not in origins:
                    origins.append(local)
        return tuple(origins)

    def resolved_google_oauth(self) -> tuple[str, str]:
        client_id = self.google_client_id.strip()
        client_secret = (
            self.google_client_secret.get_secret_value().strip()
            if self.google_client_secret
            else ""
        )
        if client_id and client_secret:
            return client_id, client_secret

        raw_path = self.google_oauth_client_file.strip()
        if not raw_path:
            return "", ""

        candidate = Path(raw_path)
        if not candidate.is_absolute():
            candidate = (BACKEND_DIR / candidate).resolve()
        if not candidate.is_file():
            return "", ""

        try:
            payload = json.loads(candidate.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return "", ""

        web = payload.get("web") if isinstance(payload, dict) else None
        if not isinstance(web, dict):
            return "", ""

        file_id = str(web.get("client_id") or "").strip()
        file_secret = str(web.get("client_secret") or "").strip()
        if file_id and file_secret:
            return file_id, file_secret
        return "", ""

    def resolved_facebook_oauth(self) -> tuple[str, str]:
        app_id = self.facebook_app_id.strip()
        app_secret = (
            self.facebook_app_secret.get_secret_value().strip()
            if self.facebook_app_secret
            else ""
        )
        if app_id and app_secret:
            return app_id, app_secret
        return "", ""
