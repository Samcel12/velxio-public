#!/bin/bash
# Velxio Multi-User - Update Script
# Usage: ./scripts/update.sh

set -euo pipefail

echo "Updating Velxio Multi-User..."

# Pull latest images
echo "Pulling latest base images..."
docker compose pull postgres redis

# Rebuild custom images
echo "Rebuilding Velxio images..."
docker compose build --no-cache backend frontend

# Stop and restart with new images
echo "Restarting services..."
docker compose down
docker compose up -d

# Run migrations
echo "Running database migrations..."
docker compose exec -T backend python -m alembic upgrade head 2>/dev/null || true

echo "Update complete!"
docker compose ps