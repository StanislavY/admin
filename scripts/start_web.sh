#!/usr/bin/env bash
set -euo pipefail

PORT="${ADMIN_WEB_PORT:-3100}"

if [[ ! -f package.json ]]; then
  echo "admin-web scaffold is not implemented yet. Container stays alive for development setup."
  exec tail -f /dev/null
fi

corepack enable

if [[ -f pnpm-lock.yaml ]]; then
  pnpm install --frozen-lockfile
  exec pnpm run dev -- --host 0.0.0.0 --port "${PORT}"
fi

if [[ -f yarn.lock ]]; then
  yarn install --frozen-lockfile
  exec yarn dev --host 0.0.0.0 --port "${PORT}"
fi

npm install
exec npm run dev -- --host 0.0.0.0 --port "${PORT}"
