.DEFAULT_GOAL := help

TEST_ENV_FILE ?= backend/.env.test
COMPOSE := docker compose --env-file "$(TEST_ENV_FILE)" -p veloaxis-test --profile test
UV := uv run --project backend --locked

.PHONY: help setup dev-api dev-web dev-functions test-db-config test-db-up test-db-down db-check storage-check contracts check

help:
	@printf '%s\n' 'make setup          Install locked Python and Node dependencies' \
		'make dev-api        Run FastAPI on 127.0.0.1:8000' \
		'make dev-web        Run Vite on 127.0.0.1:5173' \
		'make dev-functions  Run local mock functions on 127.0.0.1:8081' \
		'make test-db-up     Start isolated PostgreSQL using backend/.env.test' \
		'make test-db-config Validate isolated Compose configuration' \
		'make test-db-down   Stop isolated PostgreSQL' \
		'make db-check      Check local API database readiness' \
		'make storage-check Check authenticated listing of GCS objects' \
		'make contracts     Export OpenAPI and regenerate TypeScript types' \
		'make check        Run lint, tests, and frontend build'

setup:
	cd backend && uv sync --locked
	npm --prefix frontend ci

dev-api:
	cd backend && uv run --locked uvicorn app.main:app --reload --host 127.0.0.1

dev-web:
	npm --prefix frontend run dev

dev-functions:
	$(UV) python functions/local_server.py

test-db-config:
	$(COMPOSE) config --quiet

test-db-up:
	$(COMPOSE) up -d --wait postgres-test

test-db-down:
	$(COMPOSE) stop postgres-test

db-check:
	cd backend && uv run --locked python -m scripts.db_check

storage-check:
	cd backend && uv run --locked python -m scripts.storage_check

contracts:
	cd backend && uv run --locked python -m scripts.export_openapi
	npm --prefix frontend run generate:api

check:
	cd backend && uv run --locked ruff check app alembic scripts tests
	cd backend && uv run --locked ruff format --check app alembic scripts tests
	$(UV) ruff check --config backend/pyproject.toml functions
	$(UV) ruff format --check --config backend/pyproject.toml functions
	cd backend && uv run --locked pytest
	npm --prefix frontend run lint
	npm --prefix frontend run build
