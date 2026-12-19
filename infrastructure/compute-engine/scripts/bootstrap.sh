#!/usr/bin/env bash
set -euo pipefail
: "${1:?Usage: bootstrap.sh DEPLOY_USER}"
deploy_user=$1
getent passwd "$deploy_user" >/dev/null
getent group veloaxis >/dev/null || groupadd --system veloaxis
id veloaxis >/dev/null 2>&1 || useradd --system --gid veloaxis --no-create-home veloaxis
install -d -o "$deploy_user" -g veloaxis -m 2750 /opt/veloaxis/api /opt/veloaxis/api/releases
install -d -o root -g veloaxis -m 0750 /etc/veloaxis
install -d -o root -g veloaxis -m 0755 /etc/veloaxis/bin
script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
install -o root -g root -m 0755 "$script_dir/deploy.sh" /etc/veloaxis/bin/deploy.sh
install -o root -g root -m 0755 "$script_dir/rollback.sh" /etc/veloaxis/bin/rollback.sh
install -d -o veloaxis -g veloaxis -m 0750 /var/lib/veloaxis/backups
