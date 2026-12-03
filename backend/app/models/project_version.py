"""Project version model for version history and snapshots."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Index, String, Text, func, select
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.base import BaseModel

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.project import Project


class ProjectVersion(BaseModel):
    """Project version/snapshot model."""

    __tablename__ = "project_versions"
    __table_args__ = (
        Index("ix_project_versions_project_created", "project_id", "created_at"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=False
    )
    snapshot_json: Mapped[str] = mapped_column(Text, nullable=False)
    message: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="versions", lazy="selectin")
    author: Mapped["User"] = relationship("User", lazy="selectin")

    @classmethod
    async def create_version(
        cls,
        session: AsyncSession,
        project_id: uuid.UUID,
        author_id: uuid.UUID,
        snapshot: dict,
        message: Optional[str] = None,
    ) -> "ProjectVersion":
        """Create a new project version."""
        import json
        version = cls(
            project_id=project_id,
            author_id=author_id,
            snapshot_json=json.dumps(snapshot, ensure_ascii=False),
            message=message,
        )
        session.add(version)
        return version

    @classmethod
    async def get_project_versions(
        cls, session: AsyncSession, project_id: uuid.UUID, limit: int = 50, offset: int = 0
    ) -> list["ProjectVersion"]:
        """Get versions for a project."""
        result = await session.execute(
            select(cls)
            .where(cls.project_id == project_id)
            .order_by(cls.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars().all())

    @classmethod
    async def get_latest_version(
        cls, session: AsyncSession, project_id: uuid.UUID
    ) -> Optional["ProjectVersion"]:
        """Get the latest version for a project."""
        result = await session.execute(
            select(cls)
            .where(cls.project_id == project_id)
            .order_by(cls.created_at.desc())
            .limit(1)
        )
        return result.scalar_one_or_none()

    def get_snapshot(self) -> dict:
        """Get snapshot as dictionary."""
        import json
        return json.loads(self.snapshot_json)

    def to_dict(self, include_snapshot: bool = False) -> dict:
        """Convert to dictionary."""
        data = {
            "id": str(self.id),
            "project_id": str(self.project_id),
            "author_id": str(self.author_id),
            "message": self.message,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_snapshot:
            data["snapshot"] = self.get_snapshot()
        return data