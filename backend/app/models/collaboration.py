"""Collaboration models for project sharing and real-time editing."""

import uuid
from datetime import datetime
from enum import Enum as PyEnum
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, Enum, ForeignKey, Index, String, func, select
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.base import BaseModel

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.project import Project


class CollaboratorPermission(str, PyEnum):
    """Permission levels for project collaborators."""

    READ = "read"
    WRITE = "write"
    ADMIN = "admin"


class ProjectCollaborator(BaseModel):
    """Project collaborator model."""

    __tablename__ = "project_collaborators"
    __table_args__ = (
        Index("ix_project_collaborators_project_user", "project_id", "user_id", unique=True),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    permission: Mapped[CollaboratorPermission] = mapped_column(
        Enum(CollaboratorPermission, native_enum=False),
        default=CollaboratorPermission.READ,
        nullable=False,
    )
    invited_by: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    accepted_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="collaborators", lazy="selectin")
    user: Mapped["User"] = relationship("User", back_populates="collaborations", foreign_keys=[user_id], lazy="selectin")
    inviter: Mapped[Optional["User"]] = relationship(
        "User", foreign_keys=[invited_by], back_populates="invited_collaborations", lazy="selectin"
    )

    @classmethod
    async def get_collaborator(
        cls, session: AsyncSession, project_id: uuid.UUID, user_id: uuid.UUID
    ) -> Optional["ProjectCollaborator"]:
        """Get collaborator for project and user."""
        result = await session.execute(
            select(cls).where(cls.project_id == project_id, cls.user_id == user_id)
        )
        return result.scalar_one_or_none()

    @classmethod
    async def get_project_collaborators(
        cls, session: AsyncSession, project_id: uuid.UUID
    ) -> list["ProjectCollaborator"]:
        """Get all collaborators for a project."""
        result = await session.execute(
            select(cls).where(cls.project_id == project_id)
        )
        return list(result.scalars().all())

    @classmethod
    async def add_collaborator(
        cls,
        session: AsyncSession,
        project_id: uuid.UUID,
        user_id: uuid.UUID,
        permission: CollaboratorPermission,
        invited_by: uuid.UUID,
    ) -> "ProjectCollaborator":
        """Add or update a collaborator."""
        existing = await cls.get_collaborator(session, project_id, user_id)
        if existing:
            existing.permission = permission
            existing.invited_by = invited_by
            existing.accepted_at = datetime.utcnow()
            return existing

        collaborator = cls(
            project_id=project_id,
            user_id=user_id,
            permission=permission,
            invited_by=invited_by,
            accepted_at=datetime.utcnow(),
        )
        session.add(collaborator)
        return collaborator

    @classmethod
    async def remove_collaborator(
        cls, session: AsyncSession, project_id: uuid.UUID, user_id: uuid.UUID
    ) -> bool:
        """Remove a collaborator."""
        collaborator = await cls.get_collaborator(session, project_id, user_id)
        if collaborator:
            await session.delete(collaborator)
            return True
        return False

    def to_dict(self) -> dict:
        """Convert to dictionary."""
        return {
            "id": str(self.id),
            "project_id": str(self.project_id),
            "user_id": str(self.user_id),
            "permission": self.permission.value,
            "invited_by": str(self.invited_by) if self.invited_by else None,
            "accepted_at": self.accepted_at.isoformat() if self.accepted_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }