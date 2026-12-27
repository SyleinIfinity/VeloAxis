# PostgreSQL operations

Use a PostgreSQL connection configured with `PGHOST`, `PGDATABASE`, `PGUSER` and the approved TLS/authentication settings. `backup.sh` writes a private archive to `BACKUP_DIR`. Validate restores in a separate `veloaxis_restore_*` database created for that operation. Schedule the service and timer only after setting the backup destination and service credentials.

`roles.sql` initializes group roles. Application privileges depend on the reviewed schema and Alembic migration.

`Createdb.sql` initializes the current **0008** schema on an empty database, including the five voucher tables from 0007 and the compatible user role foundation from 0008. Existing databases must follow the single Alembic history; do not rerun this snapshot over existing data. See [voucher migration and integration](../../docs/development/voucher-integration.md). No shared database is migrated by importing these files.

## User-provided SQL bundle

The three files supplied for comparison are preserved unchanged in [imports/user-provided/](imports/user-provided/README.md): [Createdb.sql](imports/user-provided/Createdb.sql), [roles.sql](imports/user-provided/roles.sql), and the supplied README (renamed from `README (1).md` to `README.md`).

This bundle also labels its schema revision `0006`, but it lacks the repository baseline's extended media metadata, brand logo, image asset references on variants/order items, and variant/primary/gallery fields on product images. It is a reference snapshot, not an upgrade or replacement for the root `Createdb.sql`. The supplied roles script matches the existing group-role definitions. Reconcile schema differences with the database owner before choosing a deployment baseline or writing a migration. Importing these files into Git does not apply them to any shared database or change role membership.
