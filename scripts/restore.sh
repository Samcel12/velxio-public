#!/bin/bash
# Velxio Multi-User - Restore Script
# Usage: ./scripts/restore.sh <backup_file.tar.gz>

set -euo pipefail

BACKUP_FILE="${1}"

if [ -z "$BACKUP_FILE" ]; then
    echo "Usage: $0 <backup_file.tar.gz>"
    exit 1
fi

if [ ! -f "$BACKUP_FILE" ]; then
    echo "ERROR: Backup file not found: $BACKUP_FILE"
    exit 1
fi

echo "Restoring from: $BACKUP_FILE"

# Stop containers
echo "Stopping containers..."
docker compose down

# Restore volumes
echo "Restoring volumes..."
docker run --rm \
    -v velxio_backend_data:/data \
    -v velxio_arduino_data:/arduino \
    -v "$(pwd):/backup" \
    alpine tar xzf "/backup/$(basename "$BACKUP_FILE")" -C /

# Restore database if SQL dump exists
SQL_DUMP=$(ls -t backups/db_dump_*.sql 2>/dev/null | head -1)
if [ -n "$SQL_DUMP" ] && [ -f "$SQL_DUMP" ]; then
    echo "Restoring database from $SQL_DUMP..."
    docker compose up -d postgres
    sleep 5
    docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$SQL_DUMP"
fi

# Start all containers
echo "Starting containers..."
docker compose up -d

echo "Restore complete!"