#!/usr/bin/env bash
# Restores the newest dump into a throwaway database, then drops it.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="${BACKUP_DIR:-$ROOT/backups}"
LATEST="$(ls -1t "$OUT_DIR"/metalbasket-*.sql.gz 2>/dev/null | head -n 1 || true)"
if [[ -z "$LATEST" ]]; then
  echo "No backup file found in $OUT_DIR. Run scripts/backup-db.sh first."
  exit 1
fi

ADMIN_URL="postgresql://metalbasket:metalbasket@127.0.0.1:5432/postgres"
TEMP_DB="metalbasket_restore_$(date -u +%Y%m%d%H%M%S)"
TEMP_URL="postgresql://metalbasket:metalbasket@127.0.0.1:5432/$TEMP_DB"

psql "$ADMIN_URL" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"$TEMP_DB\";"
gunzip -c "$LATEST" | psql "$TEMP_URL" -v ON_ERROR_STOP=1 >/dev/null
COUNT="$(psql "$TEMP_URL" -Atc 'select count(*) from "User";')"
psql "$ADMIN_URL" -v ON_ERROR_STOP=1 -c "DROP DATABASE \"$TEMP_DB\";"
echo "Restore dry-run ok. Users in dump: $COUNT. File: $LATEST"
