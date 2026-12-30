"""Test-only app; prepare fixtures explicitly before starting, never at startup."""

from pydantic import SecretStr

from app.core.config import Settings
from app.integrations.locations import Province, Ward
from app.main import create_app
from scripts.prepare_vouchers_e2e import test_dsn

app = create_app(
    Settings(
        _env_file=None,
        app_env="test",
        database_url=SecretStr(test_dsn()),
        public_web_url="",
        public_web_origins="http://127.0.0.1:5175",
        cookie_secure=False,
        google_oauth_client_file="",
        google_client_id="",
        google_client_secret=None,
        facebook_app_id="",
        facebook_app_secret=None,
        gcs_credentials_path="",
    )
)

# Keep address creation and COD checkout independent of the external directory.
app.state.locations_cache.get = lambda settings: [
    Province(
        code="01",
        name="Thành phố Hà Nội",
        wards=[Ward(code="00004", name="Phường Ba Đình")],
    )
]
