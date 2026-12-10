#!/usr/bin/env bash
# Daily Postgres backup. Dummy local credentials only. Never commit dump files.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_DIR="${BACKUP_DIR:-$ROOT/backups}"
mkdir -p "$OUT_DIR"
URL="${DATABASE_URL:-postgresql://metalbasket:metalbasket@127.0.0.1:5432/metalbasket}"
FILE="$OUT_DIR/metalbasket-$STAMP.sql.gz"

pg_dump "$URL" --no-owner --no-acl | gzip -c > "$FILE"
sha256sum "$FILE" > "$FILE.sha256"
echo "Wrote $FILE"
echo "Restore dry-run: gunzip -c $FILE | psql \$DATABASE_URL"
