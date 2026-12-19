#!/usr/bin/env bash
set -euo pipefail
archive=${1:?Usage: restore.sh BACKUP_FILE RESTORE_DATABASE}
database=${2:?Pass a previously created restore database}
[[ "$database" =~ ^veloaxis_restore_[a-z0-9_]+$ ]] || {
    printf '%s\n' 'Use a separate veloaxis_restore_* database.' >&2
    exit 2
}
pg_restore --exit-on-error --single-transaction --no-owner --no-acl --dbname="$database" "$archive"
