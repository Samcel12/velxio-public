# Velxio Multi-User - Admin Guide

## Overview

This guide covers deployment, configuration, and maintenance of a self-hosted Velxio Multi-User instance.

## Architecture

```
┌─────────────┐     ┌─────────────┐
│   Frontend  │────▶│   Backend   │
│  (Nginx +   │     │  (FastAPI)  │
│  React)     │     │             │
└──────┬──────┘     └──────┬──────┘
       │                   │
       ▼                   ▼
┌─────────────┐     ┌─────────────┐
│   Redis 7   │     │ PostgreSQL  │
│ (Sessions,  │     │    16       │
│  Cache,     │     │  (Data)     │
│  Pub/Sub)   │     │             │
└─────────────┘     └─────────────┘
```

## Quick Start

```bash
# 1. Clone repository
git clone https://github.com/Samcel12/velxio_multi_user.git
cd velxio_multi_user

# 2. Configure environment
cp .env.example .env
# Edit .env with your values (REQUIRED: POSTGRES_PASSWORD, SECRET_KEY)

# 3. Install
./scripts/install.sh

# 4. Access
# App: http://localhost
# API: http://localhost/api/docs
```

## Configuration

All configuration via `.env` file (see `.env.example`):

### Required
- `POSTGRES_PASSWORD` - Database password
- `SECRET_KEY` - JWT signing key (generate: `openssl rand -base64 48`)

### Optional
- `FRONTEND_URL` - CORS origin (default: http://localhost)
- `SMTP_*` - Email notifications
- `S3_*` - File upload storage
- `VELXIO_LICENSE_KEY` - QEMU ESP32 binaries (free at velxio.dev/license/signup)
- `ENABLE_PRO` - Enable paid features (STM32)
- `VELXIO_INSTALL_STM32` - Install STM32 core (compile only)

## Services

| Service | Port | Description |
|---------|------|-------------|
| Frontend (Nginx) | 80/443 | Static files, API proxy, WebSocket proxy |
| Backend (FastAPI) | 8001 | REST API, WebSocket, compilation |
| PostgreSQL | 5432 | Primary database |
| Redis | 6379 | Sessions, cache, pub/sub |

## Volumes

| Volume | Purpose |
|--------|---------|
| `postgres_data` | Database files |
| `redis_data` | Redis persistence |
| `backend_data` | SQLite fallback, uploads, SECRET_KEY |
| `arduino_data` | arduino-cli config, cores |
| `arduino_libs` | Library Manager libraries |
| `ccache_data` | ESP-IDF compilation cache |
| `velxio_build` | ESP-IDF build directories |

## SSL/HTTPS

### Development (self-signed)
```bash
./scripts/install.sh --with-ssl
```

### Production (Let's Encrypt)
1. Obtain certificates for your domain
2. Place in `./ssl/cert.pem` and `./ssl/key.pem`
3. Configure nginx (see `nginx-custom/`)

## Commands

```bash
# Start
docker compose up -d

# Stop
docker compose down

# View logs
docker compose logs -f

# View specific service
docker compose logs -f backend

# Restart single service
docker compose restart backend

# Update
./scripts/update.sh

# Backup
./scripts/backup.sh

# Restore
./scripts/restore.sh backups/velxio_backup_20260101_120000.tar.gz
```

## Database Migrations

```bash
# Run migrations
docker compose exec backend python -m alembic upgrade head

# Create new migration
docker compose exec backend python -m alembic revision --autogenerate -m "description"

# Downgrade
docker compose exec backend python -m alembic downgrade -1
```

## ESP32 Compilation

The image includes:
- ESP-IDF 5.5.4 + arduino-esp32 3.3.10
- QEMU xtensa/riscv32 for simulation
- ccache enabled (persisted in `ccache_data` volume)

First compile per board: ~5-7 min
Subsequent compiles: ~30-60 sec (ccache)

## Monitoring

```bash
# Container health
docker compose ps

# Resource usage
docker stats

# Backend health
curl http://localhost/health
# or
curl http://localhost/api/health
```

## Troubleshooting

### Database connection failed
```bash
docker compose logs postgres
# Check POSTGRES_PASSWORD in .env matches
```

### ESP32 compilation fails
```bash
docker compose logs backend
# Check ccache volume mounted
docker compose exec backend ccache -s
```

### Nginx 502 Bad Gateway
```bash
docker compose logs frontend
# Backend not ready? Check backend health
curl http://localhost/health
```

### Permissions on volumes
```bash
# Fix if needed
sudo chown -R 1000:1000 ./data ./arduino_data
```

## Production Checklist

- [ ] Strong `POSTGRES_PASSWORD` and `SECRET_KEY`
- [ ] Valid `FRONTEND_URL` with HTTPS domain
- [ ] Real SSL certificates (not self-signed)
- [ ] SMTP configured for emails
- [ ] S3 storage for uploads
- [ ] `VELXIO_LICENSE_KEY` for QEMU ESP32
- [ ] Backup schedule configured (cron + `./scripts/backup.sh`)
- [ ] Monitoring/alerting on `/health`
- [ ] Resource limits adjusted for your hardware
- [ ] Firewall: only 80/443 exposed publicly

## Backup Strategy

```bash
# Daily automated backup (cron)
0 2 * * * /path/to/velxio/scripts/backup.sh

# Retention: keep last 30 days
find /path/to/backups -name "velxio_backup_*.tar.gz" -mtime +30 -delete
```

## Upgrading

```bash
git pull
./scripts/update.sh
```

## Uninstall

```bash
docker compose down -v  # -v removes volumes (DATA LOSS!)
```

## User Management

### Roles
- **Admin**: Full system access, user management
- **Teacher**: Create classrooms, exercises, grade submissions
- **Student**: Join classrooms, submit exercises

### Creating Admin User
```bash
docker compose exec backend python -c "
from app.database import get_session
from app.models.user import User, UserRole
from app.core.security import get_password_hash

async def create_admin():
    async with get_session() as db:
        admin = User(
            email='admin@yourdomain.com',
            username='admin',
            hashed_password=get_password_hash('secure_password'),
            role=UserRole.ADMIN,
            is_active=True,
            is_verified=True
        )
        db.add(admin)
        await db.commit()
        print('Admin created')

import asyncio
asyncio.run(create_admin())
"
```

## License & Compliance

- **MIT License** for open-source components
- **VELXIO_LICENSE_KEY** required for QEMU ESP32 binaries (free personal tier at velxio.dev/license/signup)
- **GDPR**: User data encryption, right to deletion via admin panel

## Support

- **Documentation**: https://velxio.dev/docs
- **Issues**: https://github.com/Samcel12/velxio_multi_user/issues
- **License**: https://velxio.dev/license