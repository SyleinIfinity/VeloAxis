import pytest

from scripts.isolated_db import isolated_dsn


@pytest.mark.parametrize(
    "dsn",
    [
        None,
        "",
        "not-an-url",
        "sqlite:///veloaxis_test",
        "postgresql://db.example/veloaxis_test",
        "postgresql://localhost/veloaxis_lab",
        "postgresql://localhost/veloaxis_v5",
        "postgresql://localhost/veloaxis_test?host=db.example",
        "postgresql://localhost/veloaxis_test?dbname=postgres",
        "postgresql://localhost/veloaxis_test?service=shared",
    ],
)
def test_refuse_unsafe_test_target(monkeypatch, dsn):
    monkeypatch.setenv("DATABASE_URL", "postgresql://localhost/veloaxis_test")
    if dsn is None:
        monkeypatch.delenv("TEST_DATABASE_URL", raising=False)
    else:
        monkeypatch.setenv("TEST_DATABASE_URL", dsn)
    with pytest.raises(RuntimeError):
        isolated_dsn()


@pytest.mark.parametrize("name", ["PGHOSTADDR", "PGSERVICE"])
def test_refuse_libpq_override(monkeypatch, name):
    monkeypatch.setenv("TEST_DATABASE_URL", "postgresql://localhost/veloaxis_test")
    monkeypatch.setenv(name, "override")
    with pytest.raises(RuntimeError):
        isolated_dsn()


def test_explicit_test_target_only(monkeypatch):
    url = "postgresql+psycopg://user:dummy@127.0.0.1:25432/veloaxis_test"
    monkeypatch.setenv("DATABASE_URL", "postgresql://shared.example/veloaxis_lab")
    monkeypatch.setenv("TEST_DATABASE_URL", url)
    assert isolated_dsn() == url
