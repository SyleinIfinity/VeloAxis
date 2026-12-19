#!/usr/bin/env bash
set -euo pipefail
: "${OLLAMA_URL:?Set the Ollama URL}"
args=()
if [[ -n ${OLLAMA_ID_TOKEN:-} ]]; then
    args+=(-H "Authorization: Bearer $OLLAMA_ID_TOKEN")
fi
curl --fail --silent --show-error --max-time 30 "${args[@]}" "${OLLAMA_URL%/}/api/tags"
