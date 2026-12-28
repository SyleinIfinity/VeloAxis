"""Test-only app; run prepare_account_e2e separately, never initializes schema."""

from pydantic import SecretStr

from app.core.config import Settings
from app.integrations.locations import Province, Ward, get_locations
from app.main import create_app
from scripts.prepare_account_e2e import test_dsn

app = create_app(
    Settings(
        _env_file=None,
        app_env="test",
        database_url=SecretStr(test_dsn()),
        public_web_url="",
        public_web_origins="http://127.0.0.1:5174",
        google_oauth_client_file="",
        google_client_id="",
        google_client_secret=None,
        facebook_app_id="",
        facebook_app_secret=None,
        gcs_credentials_path="",
        cookie_secure=False,
    )
)


def directory() -> list[Province]:
    return [
        Province(
            code="01",
            name="Thành phố Hà Nội",
            wards=[Ward(code="00004", name="Phường Ba Đình")],
        )
    ]


app.dependency_overrides[get_locations] = directory
