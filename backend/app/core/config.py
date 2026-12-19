from pathlib import Path
from typing import Literal

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_ENV, extra="ignore")

    app_env: Literal["dev", "test", "demo"] = "dev"
    database_url: SecretStr | None = None
    gcs_bucket: str = ""
    gcs_signer_service_account: str = ""
    ollama_url: str = ""
    ollama_model: str = "veloaxis-ai:latest"
