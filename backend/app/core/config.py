import json
from pathlib import Path
from typing import Literal

from pydantic import AnyHttpUrl, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
BACKEND_ENV = BACKEND_DIR / ".env"

DEFAULT_PUBLIC_WEB_ORIGINS = (
    "https://veloaxis-web-375864115023.asia-southeast1.run.app",
    "https://veloaxis.liems.io.vn",
    "http://localhost:5210",
    "http://127.0.0.1:5210",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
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
    checkout_function_url: str = ""
    payment_webhook_service_account: str = ""
    payment_event_audience: str = ""
    public_api_url: str = ""
    public_web_url: str = ""
    backoffice_url: str = "http://127.0.0.1:5180"
    public_web_origins: str = ""

    google_client_id: str = ""
    google_client_secret: SecretStr | None = None
    google_oauth_client_file: str = ""
    facebook_app_id: str = ""
    facebook_app_secret: SecretStr | None = None

    session_cookie_name: str = "veloaxis_session"
    internal_session_cookie_name: str = "veloaxis_internal_session"
    session_ttl_hours: int = 12
    guest_chat_cookie_name: str = "veloaxis_guest_chat"
    oauth_state_cookie_name: str = "veloaxis_oauth_state"
    oauth_state_ttl_seconds: int = 300
    cookie_secure: bool | None = None

    @staticmethod
    def _validate_origin(value: str, *, field_label: str, allow_empty: bool) -> str:
        cleaned = value.strip()
        if not cleaned:
            if allow_empty:
                return ""
            raise ValueError(f"{field_label} must not be empty")
        url = AnyHttpUrl(cleaned)
        if (
            url.username
            or url.password
            or url.query
            or url.fragment
            or url.path not in (None, "/")
            or (url.scheme != "https" and url.host not in ("127.0.0.1", "localhost"))
        ):
            raise ValueError(
                f"{field_label} must be an HTTPS origin or local development URL"
            )
        return str(url).rstrip("/")

    @field_validator("backoffice_url")
    @classmethod
    def validate_backoffice_url(cls, value: str) -> str:
        return cls._validate_origin(
            value, field_label="BACKOFFICE_URL", allow_empty=False
        )

    @field_validator("public_api_url")
    @classmethod
    def validate_public_api_url(cls, value: str) -> str:
        return cls._validate_origin(
            value, field_label="PUBLIC_API_URL", allow_empty=True
        )

    @field_validator("public_web_url")
    @classmethod
    def validate_public_web_url(cls, value: str) -> str:
        return cls._validate_origin(
            value, field_label="PUBLIC_WEB_URL", allow_empty=True
        )

    @field_validator("session_ttl_hours")
    @classmethod
    def validate_session_ttl_hours(cls, value: int) -> int:
        if value < 1 or value > 24 * 30:
            raise ValueError("SESSION_TTL_HOURS must be between 1 and 720")
        return value

    @field_validator("oauth_state_ttl_seconds")
    @classmethod
    def validate_oauth_state_ttl_seconds(cls, value: int) -> int:
        if value < 30 or value > 3600:
            raise ValueError("OAUTH_STATE_TTL_SECONDS must be between 30 and 3600")
        return value

    @field_validator("provinces_timeout_seconds")
    @classmethod
    def validate_provinces_timeout_seconds(cls, value: float) -> float:
        if value <= 0 or value > 60:
            raise ValueError("PROVINCES_TIMEOUT_SECONDS must be in (0, 60]")
        return value

    @field_validator("provinces_cache_ttl_seconds")
    @classmethod
    def validate_provinces_cache_ttl_seconds(cls, value: int) -> int:
        if value < 0:
            raise ValueError("PROVINCES_CACHE_TTL_SECONDS must be >= 0")
        return value

    def validate_deployment_config(self) -> list[str]:
        """Return actionable configuration issues for pre-flight/deploy validation."""
        issues: list[str] = []
        is_demo = self.app_env == "demo"

        if self.gcs_bucket and (
            self.gcs_bucket.startswith("gs://") or "/" in self.gcs_bucket
        ):
            issues.append(
                "GCS_BUCKET must be a plain bucket name without 'gs://' prefix or '/'"
            )

        if self.public_web_url and self.public_web_url.rstrip(
            "/"
        ) == self.backoffice_url.rstrip("/"):
            issues.append(
                "BACKOFFICE_URL must use a distinct origin from PUBLIC_WEB_URL"
            )

        for label, raw in (
            ("MAIL_FUNCTION_URL", self.mail_function_url),
            ("CHECKOUT_FUNCTION_URL", self.checkout_function_url),
        ):
            cleaned = raw.strip()
            if not cleaned:
                continue
            try:
                parsed = AnyHttpUrl(cleaned)
            except Exception:
                issues.append(f"{label} is not a valid HTTP(S) URL")
                continue
            if (
                parsed.username
                or parsed.password
                or parsed.query
                or parsed.fragment
                or parsed.path not in (None, "/")
            ):
                issues.append(f"{label} must be an origin without path, query, or auth")
            elif parsed.scheme != "https" and (
                is_demo or parsed.host not in ("127.0.0.1", "localhost")
            ):
                issues.append(f"{label} must use https://")

        if self.payment_event_audience.strip():
            try:
                aud = AnyHttpUrl(self.payment_event_audience.strip())
                if is_demo and aud.scheme != "https":
                    issues.append("PAYMENT_EVENT_AUDIENCE must use https:// in demo")
            except Exception:
                issues.append("PAYMENT_EVENT_AUDIENCE must be a valid HTTP(S) URL")

        has_g_id = bool(self.google_client_id.strip())
        has_g_secret = bool(
            self.google_client_secret
            and self.google_client_secret.get_secret_value().strip()
        )
        if has_g_id != has_g_secret:
            issues.append("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be paired")

        has_fb_id = bool(self.facebook_app_id.strip())
        has_fb_secret = bool(
            self.facebook_app_secret
            and self.facebook_app_secret.get_secret_value().strip()
        )
        if has_fb_id != has_fb_secret:
            issues.append("FACEBOOK_APP_ID and FACEBOOK_APP_SECRET must be paired")

        if is_demo:
            if not (self.database_url and self.database_url.get_secret_value().strip()):
                issues.append("DATABASE_URL is required when APP_ENV=demo")
            if self.cookie_secure is False:
                issues.append("COOKIE_SECURE cannot be false when APP_ENV=demo")
            for label, val in (
                ("PUBLIC_API_URL", self.public_api_url),
                ("PUBLIC_WEB_URL", self.public_web_url),
                ("BACKOFFICE_URL", self.backoffice_url),
            ):
                if not val or not val.startswith("https://"):
                    issues.append(f"{label} must be an https:// origin in demo")
            if self.checkout_function_url.strip():
                if not self.payment_webhook_service_account.strip():
                    issues.append(
                        "PAYMENT_WEBHOOK_SERVICE_ACCOUNT is required when CHECKOUT_FUNCTION_URL is set in demo"
                    )
                if not self.payment_event_audience.strip():
                    issues.append(
                        "PAYMENT_EVENT_AUDIENCE is required when CHECKOUT_FUNCTION_URL is set in demo"
                    )

        return issues

    def check_runtime(self) -> None:
        issues = self.validate_deployment_config()
        if issues:
            raise RuntimeError("Invalid VeloAxis configuration: " + " | ".join(issues))

    def office_origins(self) -> tuple[str, ...]:
        origins = [self.backoffice_url]
        if self.app_env in {"dev", "test"}:
            origins.extend(["http://localhost:5180", "http://127.0.0.1:5180"])
        return tuple(dict.fromkeys(origins))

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
