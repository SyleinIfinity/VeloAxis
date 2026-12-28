#!/usr/bin/env bash
set -euo pipefail
: "${GCP_PROJECT_ID:?Set GCP_PROJECT_ID}" "${GCE_INSTANCE:?Set GCE_INSTANCE}" "${GCE_ZONE:?Set GCE_ZONE}"
ref=$(git rev-parse HEAD)
archive=$(mktemp)
trap 'unlink "$archive"' EXIT
git archive --format=tar.gz --output="$archive" "$ref" backend frontend/public infrastructure/compute-engine infrastructure/postgres
remote="/tmp/veloaxis-$ref.tgz"
gcloud compute scp --project="$GCP_PROJECT_ID" --zone="$GCE_ZONE" --tunnel-through-iap \
    "$archive" "$GCE_INSTANCE:$remote"
gcloud compute ssh --project="$GCP_PROJECT_ID" --zone="$GCE_ZONE" --tunnel-through-iap \
    "$GCE_INSTANCE" --command="bash /etc/veloaxis/bin/deploy.sh $ref $remote"
