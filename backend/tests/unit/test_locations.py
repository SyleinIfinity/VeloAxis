from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import httpx
import pytest
from fastapi import HTTPException

from app.core.config import Settings
from app.integrations.locations import LocationsCache, parse_directory

PAYLOAD = [
    {
        "code": 1,
        "name": "Thành phố Hà Nội",
        "wards": [{"code": 4, "name": "Phường Ba Đình"}],
    }
]


def test_two_level_codes_and_single_cache_fetch():
    config = Settings(_env_file=None)
    cache = LocationsCache()
    response = httpx.Response(
        200, json=PAYLOAD, request=httpx.Request("GET", config.provinces_api_url)
    )
    with patch("app.integrations.locations.httpx.get", return_value=response) as get:
        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(lambda _: cache.get(config), range(4)))
        assert get.call_count == 1
        assert all(r[0].code == "01" and r[0].wards[0].code == "00004" for r in results)


@pytest.mark.parametrize(
    "payload",
    [
        [],
        {},
        [{"code": 1, "name": "Hà Nội", "districts": []}],
        [{"code": 1, "name": "Hà Nội", "wards": []}],
        PAYLOAD + PAYLOAD,
    ],
)
def test_reject_empty_legacy_or_duplicate_directory(payload):
    with pytest.raises((ValueError, KeyError, TypeError)):
        parse_directory(payload)


def test_provider_timeout_is_503_and_expired_cache_is_not_used_for_validation():
    cache = LocationsCache()
    config = Settings(_env_file=None, provinces_cache_ttl_seconds=0)
    response = httpx.Response(
        200, json=PAYLOAD, request=httpx.Request("GET", config.provinces_api_url)
    )
    with patch(
        "app.integrations.locations.httpx.get",
        side_effect=[response, httpx.ConnectTimeout("private upstream detail")],
    ):
        cache.get(config)
        with pytest.raises(HTTPException) as exc:
            cache.get(config)
        assert exc.value.status_code == 503 and "private" not in exc.value.detail
