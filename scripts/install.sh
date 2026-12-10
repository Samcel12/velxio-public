#!/bin/bash
# Velxio Multi-User - Installation Script
# Usage: ./scripts/install.sh [--dev] [--with-ssl]

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

DEV_MODE=false
WITH_SSL=false

for arg in "$@"; do
    case $arg in
        --dev) DEV_MODE=true ;;
        --with-ssl) WITH_SSL=true ;;
        *) echo -e "${RED}Unknown option: $arg${NC}"; echo "Usage: $0 [--dev] [--with-ssl]"; exit 1 ;;
    esac
done

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Velxio Multi-User Installation${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"
if ! command -v docker &> /dev/null; then
    echo -e "${RED}Docker is not installed.${NC}"; exit 1
fi
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo -e "${RED}Docker Compose is not installed.${NC}"; exit 1
fi

if docker compose version &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
else
    DOCKER_COMPOSE="docker-compose"
fi

echo -e "${GREEN}✓ Docker: $(docker --version)${NC}"
echo -e "${GREEN}✓ Docker Compose: $($DOCKER_COMPOSE --version)${NC}"

if [ ! -f .env ]; then
    echo -e "${YELLOW}Creating .env from .env.example...${NC}"
    cp .env.example .env
    echo -e "${RED}Edit .env with your values (POSTGRES_PASSWORD, SECRET_KEY)!${NC}"
    read -p "Press Enter after editing .env..."
fi

set -a; source .env; set +a
if [ "$POSTGRES_PASSWORD" = "changeme_secure_password_here" ]; then echo -e "${RED}Set POSTGRES_PASSWORD${NC}"; exit 1; fi
if [ "$SECRET_KEY" = "changeme_generate_with_openssl_rand_base64_48" ]; then echo -e "${RED}Set SECRET_KEY${NC}"; exit 1; fi

mkdir -p ssl nginx-custom backend/init-db

if [ "$WITH_SSL" = true ] && [ ! -f ssl/cert.pem ]; then
    echo -e "${YELLOW}Generating SSL certs...${NC}"
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout ssl/key.pem -out ssl/cert.pem -subj "/CN=localhost" 2>/dev/null
fi

echo -e "${YELLOW}Building images...${NC}"
if [ "$DEV_MODE" = true ]; then $DOCKER_COMPOSE build --no-cache; else $DOCKER_COMPOSE build; fi

echo -e "${YELLOW}Starting...${NC}"
$DOCKER_COMPOSE up -d
sleep 10
$DOCKER_COMPOSE ps

echo -e "${YELLOW}Running migrations...${NC}"
$DOCKER_COMPOSE exec -T backend python -m alembic upgrade head 2>/dev/null || true

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Velxio Multi-User is running!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
if [ "$WITH_SSL" = true ]; then
    echo "App: https://localhost"
    echo "API: https://localhost/api/docs"
else
    echo "App: http://localhost"
    echo "API: http://localhost/api/docs"
fi
echo ""
echo "Commands: logs ($DOCKER_COMPOSE logs -f), stop ($DOCKER_COMPOSE down), backup (./scripts/backup.sh)"