#!/usr/bin/env bash
set -euo pipefail

args=("$@")

if [[ ${#args[@]} -gt 0 && "${args[0]}" == "--" ]]; then
  args=("${args[@]:1}")
fi

exec pnpm --filter @postamat/admin-web-app dev "${args[@]}"
