#!/usr/bin/env bash
# Reports whether this Postgres instance is ready for point-in-time recovery.
# Local Docker/cluster dumps still use backup-db.sh; managed PITR is required before launch.
set -euo pipefail

URL="${DATABASE_URL:-postgresql://metalbasket:metalbasket@127.0.0.1:5432/metalbasket}"

echo "Checking Postgres backup / PITR readiness..."
psql "$URL" -v ON_ERROR_STOP=1 -At <<'SQL'
select 'wal_level=' || setting from pg_settings where name = 'wal_level';
select 'archive_mode=' || setting from pg_settings where name = 'archive_mode';
select 'archive_command=' || coalesce(nullif(setting, ''), '(empty)') from pg_settings where name = 'archive_command';
select 'max_wal_senders=' || setting from pg_settings where name = 'max_wal_senders';
SQL

WAL_LEVEL="$(psql "$URL" -Atc "select setting from pg_settings where name = 'wal_level'")"
ARCHIVE_MODE="$(psql "$URL" -Atc "select setting from pg_settings where name = 'archive_mode'")"

echo
if [[ "$WAL_LEVEL" == "replica" || "$WAL_LEVEL" == "logical" ]]; then
  echo "wal_level is usable for PITR ($WAL_LEVEL)."
else
  echo "WARN: wal_level=$WAL_LEVEL. Prefer replica or logical before enabling archive."
fi

if [[ "$ARCHIVE_MODE" == "on" ]]; then
  echo "archive_mode is on."
else
  echo "NOTE: archive_mode is $ARCHIVE_MODE on this host."
  echo "For launch, use a managed Postgres plan with PITR (for example RDS/Cloud SQL continuous backup),"
  echo "or set archive_mode=on and a durable archive_command. Daily dumps remain: ./scripts/backup-db.sh"
fi
