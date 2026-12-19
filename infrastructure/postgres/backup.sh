#!/usr/bin/env bash
set -euo pipefail
: "${BACKUP_DIR:?Set BACKUP_DIR}" "${PGHOST:?Set PGHOST}" "${PGDATABASE:?Set PGDATABASE}" "${PGUSER:?Set PGUSER}"
umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)
temporary=$(mktemp "$BACKUP_DIR/.backup.XXXXXX")
trap 'test ! -e "$temporary" || unlink "$temporary"' EXIT
pg_dump --format=custom --no-owner --file="$temporary"
mv --no-clobber "$temporary" "$BACKUP_DIR/veloaxis-$stamp.dump"
