"""AST-based architectural boundary & coding standard guardrails (Mục 11)."""

from __future__ import annotations

import ast
import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
BACKEND_APP = REPO_ROOT / "backend/app"
MODULES_DIR = BACKEND_APP / "modules"
FUNCTIONS_DIR = REPO_ROOT / "functions"
FRONTEND_DIR = REPO_ROOT / "frontend"

OWNED_WRITE_MODELS: dict[str, set[str]] = {
    "inventory": {
        "Inventory",
        "StockMovement",
        "InventoryReservation",
        "Stocktake",
        "StocktakeItem",
    },
    "notifications": {"EmailOutbox", "EmailAttempt", "CustomerNotification"},
    "payments": {"Payment", "PaymentEvent"},
    "vouchers": {
        "VoucherProgram",
        "VoucherRelease",
        "VoucherRecipient",
        "CustomerVoucher",
        "VoucherRedemption",
    },
}

FORBIDDEN_FUNCTION_ROOT_IMPORTS = {"app", "sqlalchemy", "psycopg", "alembic"}


def _parse(path: Path) -> ast.AST:
    return ast.parse(path.read_text(encoding="utf-8"), filename=str(path))


def _module_domain(path: Path) -> str:
    return path.relative_to(MODULES_DIR).parts[0]


def test_repositories_never_commit() -> None:
    violations: list[str] = []
    for path in sorted(MODULES_DIR.rglob("*repository*.py")):
        tree = _parse(path)
        for node in ast.walk(tree):
            if (
                isinstance(node, ast.Call)
                and isinstance(node.func, ast.Attribute)
                and node.func.attr == "commit"
            ):
                violations.append(f"{path.relative_to(REPO_ROOT)}:{node.lineno}")
    assert not violations, f"Repository files must not call .commit(): {violations}"


def test_modules_never_cross_import_routers() -> None:
    violations: list[str] = []
    for path in sorted(MODULES_DIR.rglob("*.py")):
        owner = _module_domain(path)
        tree = _parse(path)
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and node.module:
                parts = node.module.split(".")
                if len(parts) >= 4 and parts[:2] == ["app", "modules"]:
                    target_domain = parts[2]
                    target_leaf = parts[3]
                    if target_domain != owner and (
                        target_leaf == "router" or target_leaf.endswith("_router")
                    ):
                        violations.append(
                            f"{path.relative_to(REPO_ROOT)}:{node.lineno} imports {node.module}"
                        )
                elif len(parts) == 3 and parts[:2] == ["app", "modules"]:
                    target_domain = parts[2]
                    for alias in node.names:
                        if target_domain != owner and (
                            alias.name == "router" or alias.name.endswith("_router")
                        ):
                            violations.append(
                                f"{path.relative_to(REPO_ROOT)}:{node.lineno} imports {node.module}.{alias.name}"
                            )
    assert not violations, f"Cross-module router imports forbidden: {violations}"


def test_functions_never_import_backend_or_db_packages() -> None:
    violations: list[str] = []
    for path in sorted(FUNCTIONS_DIR.rglob("*.py")):
        tree = _parse(path)
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    root = alias.name.split(".", 1)[0]
                    if root in FORBIDDEN_FUNCTION_ROOT_IMPORTS:
                        violations.append(
                            f"{path.relative_to(REPO_ROOT)}:{node.lineno} imports {alias.name}"
                        )
            elif isinstance(node, ast.ImportFrom) and node.module:
                root = node.module.split(".", 1)[0]
                if root in FORBIDDEN_FUNCTION_ROOT_IMPORTS:
                    violations.append(
                        f"{path.relative_to(REPO_ROOT)}:{node.lineno} imports from {node.module}"
                    )
    assert not violations, (
        f"Serverless functions must not import backend or DB libs: {violations}"
    )


def test_single_owner_writes_for_ledger_outbox_payment_and_voucher_models() -> None:
    model_to_owner = {
        model: owner for owner, models in OWNED_WRITE_MODELS.items() for model in models
    }
    violations: list[str] = []
    for path in sorted(MODULES_DIR.rglob("*.py")):
        domain = _module_domain(path)
        tree = _parse(path)
        for node in ast.walk(tree):
            if isinstance(node, ast.Call):
                # Direct ORM model instantiation: ModelName(...)
                if (
                    isinstance(node.func, ast.Name)
                    and node.func.id in model_to_owner
                    and model_to_owner[node.func.id] != domain
                ):
                    violations.append(
                        f"{path.relative_to(REPO_ROOT)}:{node.lineno} constructs {node.func.id} (owned by {model_to_owner[node.func.id]})"
                    )
                # Direct SQLAlchemy update(ModelName) / delete(ModelName)
                if (
                    isinstance(node.func, ast.Name)
                    and node.func.id in {"update", "delete", "insert"}
                    and node.args
                    and isinstance(node.args[0], ast.Name)
                    and node.args[0].id in model_to_owner
                    and model_to_owner[node.args[0].id] != domain
                ):
                    target = node.args[0].id
                    violations.append(
                        f"{path.relative_to(REPO_ROOT)}:{node.lineno} runs {node.func.id}({target}) (owned by {model_to_owner[target]})"
                    )
        # Raw SQL write check for inventories / email_outbox outside owning module
        source = path.read_text(encoding="utf-8")
        if domain != "inventory" and re.search(
            r"\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+inventories\b",
            source,
            re.IGNORECASE,
        ):
            violations.append(
                f"{path.relative_to(REPO_ROOT)} writes inventories via raw SQL outside inventory module"
            )
        if domain != "notifications" and re.search(
            r"\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+email_outbox\b",
            source,
            re.IGNORECASE,
        ):
            violations.append(
                f"{path.relative_to(REPO_ROOT)} writes email_outbox via raw SQL outside notifications module"
            )
    assert not violations, (
        "Direct cross-module write detected (call the owning module's public service instead):\n"
        + "\n".join(violations)
    )


def test_no_print_calls_in_backend_app() -> None:
    violations: list[str] = []
    for path in sorted(BACKEND_APP.rglob("*.py")):
        tree = _parse(path)
        for node in ast.walk(tree):
            if (
                isinstance(node, ast.Call)
                and isinstance(node.func, ast.Name)
                and node.func.id == "print"
            ):
                violations.append(f"{path.relative_to(REPO_ROOT)}:{node.lineno}")
    assert not violations, (
        f"Use structured logging instead of print() in backend/app: {violations}"
    )


def test_frontend_workspace_boundaries_and_no_token_localstorage() -> None:
    violations: list[str] = []
    import_re = re.compile(r"""(?:from|import)\s+["']([^"']+)["']""")
    token_storage_re = re.compile(
        r"""localStorage\.setItem\(\s*["'][^"']*(?:token|session|auth|password|secret)[^"']*["']""",
        re.IGNORECASE,
    )

    checks = [
        (
            FRONTEND_DIR / "apps/storefront/src",
            ("backoffice", "@veloaxis/backoffice"),
            "Storefront must not import Backoffice",
        ),
        (
            FRONTEND_DIR / "apps/backoffice/src",
            ("storefront", "@veloaxis/storefront"),
            "Backoffice must not import Storefront",
        ),
        (
            FRONTEND_DIR / "packages",
            (
                "apps/storefront",
                "apps/backoffice",
                "@veloaxis/storefront",
                "@veloaxis/backoffice",
            ),
            "Shared packages must not import from apps",
        ),
    ]

    for root, forbidden_substrings, reason in checks:
        for path in sorted(root.rglob("*.ts*")):
            if path.name == "schema.ts":
                continue
            text = path.read_text(encoding="utf-8")
            for match in import_re.finditer(text):
                spec = match.group(1)
                if any(bad in spec for bad in forbidden_substrings):
                    violations.append(
                        f"{path.relative_to(REPO_ROOT)}: {reason} ({spec})"
                    )
            if token_storage_re.search(text):
                violations.append(
                    f"{path.relative_to(REPO_ROOT)}: must not store auth/session tokens in localStorage"
                )

    assert not violations, "\n".join(violations)
