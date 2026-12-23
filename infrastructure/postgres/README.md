# PostgreSQL operations

Use a PostgreSQL connection configured with `PGHOST`, `PGDATABASE`, `PGUSER` and the approved TLS/authentication settings. `backup.sh` writes a private archive to `BACKUP_DIR`. Validate restores in a separate `veloaxis_restore_*` database created for that operation. Schedule the service and timer only after setting the backup destination and service credentials.

`roles.sql` initializes group roles. Application privileges depend on the reviewed schema and Alembic migration.

`Createdb.sql` initializes the current 26-table schema (including `alembic_version`, `media_assets` GCS metadata, `product_images` cover/gallery/variant fields, `user_addresses`, `favorites`, orders, payments, outbox, and chat) identically for local PostgreSQL and Cloud SQL (`veloaxis_lab`).
