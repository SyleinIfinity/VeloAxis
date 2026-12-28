#!/usr/bin/env bash
set -euo pipefail
ref=${1:?Usage: rollback.sh COMMIT_SHA}
[[ "$ref" =~ ^[0-9a-f]{40}$ ]] || exit 2
root=/opt/veloaxis/api
release="$root/releases/$ref"
test -x "$release/backend/.venv/bin/uvicorn"
ln -s "$release" "$root/.rollback-$ref"
mv -Tf "$root/.rollback-$ref" "$root/current"
sudo systemctl restart veloaxis-api.service
if systemctl is-enabled --quiet veloaxis-worker.service; then
    sudo systemctl restart veloaxis-worker.service
fi
