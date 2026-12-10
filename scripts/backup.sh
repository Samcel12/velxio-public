#!/bin/bash
# Velxio Multi-User - Backup Script
# Usage: ./scripts/backup.sh [output_file]

set -euo pipefail

BACKUP_FILE="${1:-velxio_backup_$(date +%Y%m%d_%H%M%S).tar.gz}"

echo "Creating backup: $BACKUP_FILE"

# Check if containers are running
if ! docker compose ps --services --filter "status=running" | grep -q postgres; then
    echo "ERROR: PostgreSQL container not running"
    exit 1
fi

# Create backup directory
mkdir -p backups

# Dump PostgreSQL database
echo "Dumping PostgreSQL database..."
docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" > "backups/db_dump_$(date +%Y%m%d_%H%M%S).sql"

# Backup volumes (data, arduino, etc.)
echo "Backing up Docker volumes..."
docker run --rm \
    -v velxio_backend_data:/data:ro \
    -v velxio_arduino_data:/arduino:ro \
    -v "$(pwd)/backups:/backup" \
    alpine tar czf "/backup/${BACKUP_FILE}" /data /arduino

echo "Backup created: backups/${BACKUP_FILE}"
echo "Size: $(du -h "backups/${BACKUP_FILE}" | cut -f1)"