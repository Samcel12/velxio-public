"""Database package initialization.

Exports all database components for easy importing.
"""

from app.database.base import (
    Base,
    BaseModel,
    TimestampMixin,
    UUIDMixin,
    created_at,
    updated_at,
    uuid_pk,
)
from app.database.session import (
    async_session_maker,
    close_db,
    get_db,
    get_db_context,
    get_engine,
    init_db,
)
from app.database.migrations import (
    create_migration,
    get_current_revision,
    get_migration_history,
    run_migrations,
)

__all__ = [
    # Base
    "Base",
    "BaseModel",
    "UUIDMixin",
    "TimestampMixin",
    "uuid_pk",
    "created_at",
    "updated_at",
    # Session
    "get_engine",
    "async_session_maker",
    "get_db",
    "get_db_context",
    "init_db",
    "close_db",
    # Migrations
    "run_migrations",
    "create_migration",
    "get_current_revision",
    "get_migration_history",
]