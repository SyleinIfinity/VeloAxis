import os

import pytest
from pydantic import SecretStr


@pytest.fixture
def test_database_url() -> SecretStr:
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires TEST_DATABASE_URL for isolated PostgreSQL")
    return SecretStr(url)
