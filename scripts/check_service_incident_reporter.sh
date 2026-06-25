#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

require_file() {
  local relative_path="$1"
  if [[ ! -f "${ROOT_DIR}/${relative_path}" ]]; then
    echo "missing file: ${relative_path}" >&2
    exit 1
  fi
}

require_pattern() {
  local pattern="$1"
  local relative_path="$2"
  local message="$3"

  if ! rg -q --fixed-strings "${pattern}" "${ROOT_DIR}/${relative_path}"; then
    echo "check failed: ${message}" >&2
    echo "file: ${relative_path}" >&2
    exit 1
  fi
}

require_file "apps/web/src/app/service-incident-reporter.ts"
require_file "apps/web/src/app/service-incident-reporter.test.ts"
require_file "apps/web/src/app/admin-api.ts"
require_file "apps/web/src/app/config.ts"
require_file ".env.example"

require_pattern "reportAdminApiFailure" "apps/web/src/app/admin-api.ts" "admin API wrapper must call incident reporter."
require_pattern "VITE_ADMIN_INCIDENT_REPORT_COOLDOWN_SECONDS" "apps/web/src/app/config.ts" "config must expose incident reporter cooldown."
require_pattern "VITE_ADMIN_INCIDENT_REPORT_COOLDOWN_SECONDS" ".env.example" "env example must declare reporter cooldown."
require_pattern "reportAdminApiFailure(" "apps/web/src/app/service-incident-reporter.test.ts" "reporter tests must cover failure reporting."

echo "service-incident reporter checks passed"
