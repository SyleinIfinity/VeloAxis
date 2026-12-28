#!/usr/bin/env bash
set -euo pipefail
ref=${1:?Usage: deploy.sh COMMIT_SHA ARCHIVE}
archive=${2:?Provide the release archive}
[[ "$ref" =~ ^[0-9a-f]{40}$ ]] || exit 2
root=/opt/veloaxis/api
release="$root/releases/$ref"
umask 0027
mkdir "$release"
tar -xzf "$archive" -C "$release" --no-same-owner --no-same-permissions
cd "$release/backend"
UV_PYTHON_INSTALL_DIR="$root/.python" uv sync --locked --no-dev
previous=$(readlink "$root/current" || true)
ln -s "$release" "$root/.deploy-$ref"
mv -Tf "$root/.deploy-$ref" "$root/current"
if sudo systemctl restart veloaxis-api.service &&
    curl --fail --silent --show-error --retry 10 --retry-all-errors --retry-delay 1 \
        http://127.0.0.1:8000/api/v1/health/ready; then
    if ! systemctl is-enabled --quiet veloaxis-worker.service || sudo systemctl restart veloaxis-worker.service; then
        exit 0
    fi
fi
if [[ -n "$previous" ]]; then
    bash "$release/infrastructure/compute-engine/scripts/rollback.sh" "${previous##*/}"
else
    sudo systemctl stop veloaxis-api.service
    unlink "$root/current"
fi
exit 1
