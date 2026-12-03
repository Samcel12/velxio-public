"""Database migration helper functions.

Provides utilities for running migrations on startup and creating new migrations via CLI.
"""

import subprocess
import sys
from pathlib import Path

from app.core.config import get_settings


def get_alembic_config_path() -> Path:
    """Get the path to alembic.ini."""
    # From backend/app/database/ go up 3 levels to backend/
    return Path(__file__).resolve().parents[3] / "alembic.ini"


def get_migrations_dir() -> Path:
    """Get the migrations directory path."""
    return Path(__file__).resolve().parents[3] / "backend" / "migrations"


def run_migrations() -> None:
    """Run database migrations to head.

    This should be called on application startup to ensure the database
    schema is up to date. Uses the application's DATABASE_URL from settings.

    Raises:
        subprocess.CalledProcessError: If the migration command fails.
    """
    alembic_ini = get_alembic_config_path()

    # Run alembic upgrade head
    result = subprocess.run(
        [sys.executable, "-m", "alembic", "-c", str(alembic_ini), "upgrade", "head"],
        check=True,
        capture_output=True,
        text=True,
    )

    if result.stdout:
        print(f"Migration output: {result.stdout}")


def create_migration(message: str) -> None:
    """Create a new migration revision.

    Args:
        message: Description of the migration (used in filename and revision).

    Raises:
        subprocess.CalledProcessError: If the migration creation fails.
        ValueError: If message is empty.
    """
    if not message or not message.strip():
        raise ValueError("Migration message cannot be empty")

    alembic_ini = get_alembic_config_path()

    # Run alembic revision --autogenerate
    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "alembic",
            "-c",
            str(alembic_ini),
            "revision",
            "--autogenerate",
            "-m",
            message.strip(),
        ],
        check=True,
        capture_output=True,
        text=True,
    )

    if result.stdout:
        print(f"Migration created: {result.stdout}")


def get_current_revision() -> str | None:
    """Get the current database revision.

    Returns:
        Current revision identifier or None if no migrations have been run.
    """
    alembic_ini = get_alembic_config_path()

    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "alembic",
            "-c",
            str(alembic_ini),
            "current",
        ],
        capture_output=True,
        text=True,
    )

    if result.returncode == 0 and result.stdout.strip():
        return result.stdout.strip()
    return None


def get_migration_history() -> list[str]:
    """Get the migration history.

    Returns:
        List of migration revision identifiers from oldest to newest.
    """
    alembic_ini = get_alembic_config_path()

    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "alembic",
            "-c",
            str(alembic_ini),
            "history",
            "--verbose",
        ],
        capture_output=True,
        text=True,
    )

    if result.returncode == 0 and result.stdout.strip():
        return result.stdout.strip().split("\n")
    return []


def downgrade_migration(revision: str = "-1") -> None:
    """Downgrade database to a specific revision.

    Args:
        revision: Target revision (default: "-1" for one step back).
                  Use "base" to downgrade to empty database.

    Raises:
        subprocess.CalledProcessError: If the downgrade command fails.
    """
    alembic_ini = get_alembic_config_path()

    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "alembic",
            "-c",
            str(alembic_ini),
            "downgrade",
            revision,
        ],
        check=True,
        capture_output=True,
        text=True,
    )

    if result.stdout:
        print(f"Downgrade output: {result.stdout}")