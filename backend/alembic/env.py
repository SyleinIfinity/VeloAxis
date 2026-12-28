import os

from alembic import context
from app.core.config import Settings
from app.db.registry import metadata
from app.db.session import database_engine, postgres_url

dsn = context.config.attributes.get("isolated_dsn")
if dsn is None:
    settings = (
        Settings(_env_file=None) if os.getenv("APP_ENV") == "test" else Settings()
    )
    if settings.app_env == "test":
        from scripts.isolated_db import isolated_dsn

        dsn = isolated_dsn()
    elif not settings.database_url or not settings.database_url.get_secret_value():
        raise RuntimeError("Set DATABASE_URL before running Alembic.")
    else:
        dsn = settings.database_url.get_secret_value()

if context.is_offline_mode():
    context.configure(
        url=postgres_url(dsn), target_metadata=metadata, literal_binds=True
    )
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = database_engine(dsn, migration=True)
    try:
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=metadata)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()
