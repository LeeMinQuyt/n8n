#!/bin/sh
set -eu
if [ "${RENDER:-}" = "true" ] || [ -n "${DATABASE_URL:-}" ]; then
  settings=$(node /opt/n8n-environment.cjs)
  eval "$settings"
  unset WEBHOOK_URL
fi
exec /docker-entrypoint.sh "$@"
