"""Validate GitHub Actions CI/CD workflows, Cloud Build split-web deploys, and ADR index (Mục 12–13)."""

from __future__ import annotations

import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
WORKFLOWS_DIR = REPO_ROOT / ".github/workflows"
CLOUD_RUN_DIR = REPO_ROOT / "infrastructure/cloud-run"


def _read(rel: str) -> str:
    return (REPO_ROOT / rel).read_text(encoding="utf-8")


def test_ci_workflows_use_least_privilege_concurrency_and_target_main_and_dev() -> None:
    ci_files = (
        "backend-ci.yml",
        "frontend-ci.yml",
        "contracts-ci.yml",
        "functions-ci.yml",
        "infrastructure-ci.yml",
    )
    for name in ci_files:
        text = (WORKFLOWS_DIR / name).read_text(encoding="utf-8")
        assert "contents: read" in text, (
            f"{name} must declare permissions: contents: read"
        )
        assert "id-token: write" not in text, (
            f"{name} CI must not request deploy id-token"
        )
        assert "pull_request:" in text, f"{name} must run on pull_request"
        assert "branches: [main, dev]" in text, (
            f"{name} must run on pushes to main and dev"
        )
        assert "concurrency:" in text, f"{name} should declare concurrency group"


def test_contracts_and_backend_ci_cover_regression_and_drift() -> None:
    contracts_ci = _read(".github/workflows/contracts-ci.yml")
    assert "make contracts-check" in contracts_ci
    for required_test in (
        "test_function_contracts.py",
        "test_api_contracts.py",
        "test_serverless_contracts.py",
        "test_api_permissions.py",
    ):
        assert required_test in contracts_ci, (
            f"contracts-ci.yml missing {required_test}"
        )

    backend_ci = _read(".github/workflows/backend-ci.yml")
    assert "scripts.isolated_db" in backend_ci
    assert "scripts.seed_erd_v7 --test" in backend_ci
    assert (REPO_ROOT / "backend/scripts/seed_erd_v7.py").is_file()
    erd = "docs/architecture/erd-v9/ERD-v9.md"
    assert (REPO_ROOT / erd).is_file()
    assert backend_ci.count(erd) == 2
    assert all(
        path == erd for path in re.findall(r"docs/architecture/erd-[^'\s]+", backend_ci)
    )
    assert "ruff check" in backend_ci
    assert "ruff format --check" in backend_ci

    frontend_ci = _read(".github/workflows/frontend-ci.yml")
    assert "app: [storefront, backoffice]" in frontend_ci
    assert "npm run lint" in frontend_ci
    assert "npm run typecheck" in frontend_ci
    assert "playwright.split.config.ts" in frontend_ci
    assert "playwright.account-live.config.ts" in frontend_ci
    assert "playwright.vouchers.config.ts" in frontend_ci


def test_backend_deploy_gates_on_main_and_runs_pre_deploy_tests() -> None:
    deploy_wf = _read(".github/workflows/backend-deploy.yml")
    assert "workflow_dispatch:" in deploy_wf
    assert "github.ref == 'refs/heads/main'" in deploy_wf
    assert "pre-deploy-gate:" in deploy_wf
    assert "needs: [pre-deploy-gate]" in deploy_wf
    for command in (
        "scripts.isolated_db",
        "seed_erd_v7 --test",
        "alembic check",
        "pytest -v",
    ):
        assert command in deploy_wf
    assert "frontend/public" in _read("scripts/deployment/deploy-backend.sh")
    assert "python -m app.jobs" in _read(
        "infrastructure/compute-engine/systemd/veloaxis-worker.service"
    )
    assert "workload_identity_provider" in deploy_wf


def test_cloud_run_deploy_boundaries_for_two_webs_and_serverless_functions() -> None:
    web = (CLOUD_RUN_DIR / "web/cloudbuild.yaml").read_text(encoding="utf-8")
    assert "frontend/apps/storefront/Dockerfile" in web
    assert "--allow-unauthenticated" in web
    assert "backoffice" not in web

    backoffice = (CLOUD_RUN_DIR / "backoffice/cloudbuild.yaml").read_text(
        encoding="utf-8"
    )
    assert "frontend/apps/backoffice/Dockerfile" in backoffice
    assert "_SERVICE: veloaxis-backoffice" in backoffice
    assert "--no-allow-unauthenticated" in backoffice

    checkout = (CLOUD_RUN_DIR / "checkout/cloudbuild.yaml").read_text(encoding="utf-8")
    assert "--function=checkout" in checkout
    assert "--no-allow-unauthenticated" in checkout

    webhook = (CLOUD_RUN_DIR / "webhook/cloudbuild.yaml").read_text(encoding="utf-8")
    assert "--function=webhook" in webhook
    assert "--allow-unauthenticated" in webhook

    mail = (CLOUD_RUN_DIR / "mail/cloudbuild.yaml").read_text(encoding="utf-8")
    assert "--function=send_mail" in mail
    assert "--no-allow-unauthenticated" in mail


def test_nginx_api_exposes_only_api_and_internal_prefixes() -> None:
    nginx = _read("infrastructure/compute-engine/nginx/veloaxis-api.conf")
    assert "location ^~ /api/v1/" in nginx
    assert "location ^~ /internal/v1/" in nginx
    assert "return 404;" in nginx


def test_adr_readme_matches_every_adr_file_status() -> None:
    adr_dir = REPO_ROOT / "docs/adr"
    readme = (adr_dir / "README.md").read_text(encoding="utf-8")
    status_re = re.compile(
        r"^\*\*Status:\*\*\s*(Accepted|Proposed|Superseded)\b", re.MULTILINE
    )

    for adr_file in sorted(adr_dir.glob("00*.md")):
        content = adr_file.read_text(encoding="utf-8")
        match = status_re.search(content)
        assert match is not None, f"Missing **Status:** header in {adr_file.name}"
        status = match.group(1)
        assert adr_file.name in readme, (
            f"{adr_file.name} missing from docs/adr/README.md"
        )
        # Verify status in README row matches file header
        row_re = re.compile(rf"\({re.escape(adr_file.name)}\).*?\|\s*{status}\s*\|")
        assert row_re.search(readme), (
            f"ADR status mismatch for {adr_file.name}: file says {status}, README row differs"
        )
