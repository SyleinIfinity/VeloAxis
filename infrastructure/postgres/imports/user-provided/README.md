# PostgreSQL operations

To initialize a separate, empty Cloud SQL database with the lab schema, run [Createdb.sql](Createdb.sql) once as a full script. It records Alembic revision `0006`. Apply later revisions with the lab migrations.

Use a PostgreSQL connection configured with `PGHOST`, `PGDATABASE`, `PGUSER` and the approved TLS/authentication settings. `backup.sh` writes a private archive to `BACKUP_DIR`. Validate restores in a separate `veloaxis_restore_*` database created for that operation. Schedule the service and timer only after setting the backup destination and service credentials.

`roles.sql` initializes group roles. Application privileges depend on the reviewed schema and Alembic migration.
