import pytest

from scripts.prepare_account_e2e import test_dsn as e2e_dsn


@pytest.mark.parametrize(
    "dsn",
    [
        "",
        "postgresql://local:dummy@127.0.0.1:5432/veloaxis_dev",
        "postgresql://local:dummy@shared.example:5432/veloaxis_account03_e2e_test",
    ],
)
def test_refuse_other_databases_before_fixture_setup(
    monkeypatch: pytest.MonkeyPatch, dsn: str
) -> None:
    monkeypatch.setenv("ACCOUNT_E2E_DATABASE_URL", dsn)
    with pytest.raises(RuntimeError):
        e2e_dsn()


def test_allow_only_named_loopback_database(monkeypatch: pytest.MonkeyPatch) -> None:
    dsn = "postgresql://local:dummy@127.0.0.1:25434/veloaxis_account03_e2e_test"
    monkeypatch.setenv("ACCOUNT_E2E_DATABASE_URL", dsn)
    assert e2e_dsn() == dsn
