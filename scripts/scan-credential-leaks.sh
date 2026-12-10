#!/usr/bin/env bash
# Credential leak scan (Session 22). Fails if sample hosted passwords appear outside tests.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "Scanning for sample hosted password outside tests..."
# Pattern split so this script file itself is not a false positive.
PATTERN="SampleHostedPass"'!99'
hits="$(rg -n --glob '!**/node_modules/**' --glob '!**/.next/**' --glob '!**/dist/**' --glob '!**/*.test.ts' --glob '!**/*.test.tsx' --glob '!**/credential-leak*' --glob '!**/scan-credential-leaks.sh' -F "$PATTERN" || true)"
if [[ -n "$hits" ]]; then
  echo "$hits"
  echo "FAIL: sample hosted password found outside test fixtures"
  exit 1
fi

echo "Scanning web sources for type=password / mt5 password fields..."
pnpm --filter @metalbasket/web exec vitest run src/lib/password-scan.test.ts src/lib/hosted-api.test.ts

echo "Scanning DB credential columns + repo fixtures..."
pnpm --filter @metalbasket/db exec vitest run src/credential-leak.test.ts

echo "OK: credential leak scan passed (HOSTED_PLAN_ENABLED must remain false)."
