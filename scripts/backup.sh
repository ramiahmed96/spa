#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
STAMP="$(date -u +%Y-%m-%dT%H-%M-%SZ)"
mkdir -p "$BACKUP_DIR"

if [ -f "$ROOT/data/app.db" ]; then
  sqlite3 "$ROOT/data/app.db" ".backup '$BACKUP_DIR/app-$STAMP.db'"
else
  echo "Database not found at $ROOT/data/app.db" >&2
  exit 1
fi
if [ -d "$ROOT/public/uploads" ]; then
  tar -czf "$BACKUP_DIR/uploads-$STAMP.tar.gz" -C "$ROOT/public" uploads
fi
find "$BACKUP_DIR" -type f -mtime +30 -delete
