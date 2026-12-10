"""Project model for electronic circuit projects."""

import uuid
from datetime import datetime
from enum import Enum as PyEnum
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, Enum, ForeignKey, Index, String, Text, Integer, func, select
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.base import BaseModel

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.collaboration import ProjectCollaborator
    from app.models.project_version import ProjectVersion


class ProjectVisibility(str, PyEnum):
    """Project visibility levels."""

    PUBLIC = "public"
    UNLISTED = "unlisted"
    PRIVATE = "private"


class Project(BaseModel):
    """Electronic circuit project model."""

    __tablename__ = "projects"
    __table_args__ = (
        Index("ix_projects_owner_slug", "owner_id", "slug", unique=True),
        Index("ix_projects_visibility_created", "visibility", "created_at"),
    )

    owner_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    visibility: Mapped[ProjectVisibility] = mapped_column(
        Enum(ProjectVisibility, native_enum=False),
        default=ProjectVisibility.PRIVATE,
        nullable=False,
    )
    board_type: Mapped[str] = mapped_column(String(100), default="arduino-uno", nullable=False)
    components_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    wires_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    boards_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    libraries_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    # Relationships
    owner: Mapped["User"] = relationship("User", back_populates="owned_projects", lazy="selectin")
    collaborators: Mapped[list["ProjectCollaborator"]] = relationship(
        "ProjectCollaborator", back_populates="project", lazy="selectin", cascade="all, delete-orphan"
    )
    versions: Mapped[list["ProjectVersion"]] = relationship(
        "ProjectVersion", back_populates="project", lazy="selectin", cascade="all, delete-orphan"
    )

    @classmethod
    async def get_by_id(cls, session: AsyncSession, project_id: uuid.UUID) -> Optional["Project"]:
        """Get project by ID."""
        result = await session.execute(select(cls).where(cls.id == project_id))
        return result.scalar_one_or_none()

    @classmethod
    async def get_by_owner_and_slug(
        cls, session: AsyncSession, owner_id: uuid.UUID, slug: str
    ) -> Optional["Project"]:
        """Get project by owner and slug."""
        result = await session.execute(
            select(cls).where(cls.owner_id == owner_id, cls.slug == slug)
        )
        return result.scalar_one_or_none()

    @classmethod
    async def get_user_projects(
        cls, session: AsyncSession, user_id: uuid.UUID, include_collaborations: bool = True
    ) -> list["Project"]:
        """Get all projects owned by or shared with user."""
        from app.models.collaboration import ProjectCollaborator, CollaboratorPermission

        if include_collaborations:
            # Projects owned by user OR where user is a collaborator with read+ permission
            subquery = select(ProjectCollaborator.project_id).where(
                ProjectCollaborator.user_id == user_id,
                ProjectCollaborator.permission.in_([
                    CollaboratorPermission.READ,
                    CollaboratorPermission.WRITE,
                    CollaboratorPermission.ADMIN,
                ]),
            )
            result = await session.execute(
                select(cls).where(
                    (cls.owner_id == user_id) | (cls.id.in_(subquery))
                ).order_by(cls.updated_at.desc())
            )
        else:
            result = await session.execute(
                select(cls).where(cls.owner_id == user_id).order_by(cls.updated_at.desc())
            )
        return list(result.scalars().all())

    @classmethod
    async def get_public_projects(
        cls, session: AsyncSession, limit: int = 50, offset: int = 0
    ) -> list["Project"]:
        """Get public projects for gallery."""
        result = await session.execute(
            select(cls)
            .where(cls.visibility == ProjectVisibility.PUBLIC)
            .order_by(cls.updated_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars().all())

    def can_user_access(
        self, user_id: uuid.UUID, required_permission: "CollaboratorPermission" = None
    ) -> bool:
        """Check if user can access this project."""
        from app.models.collaboration import CollaboratorPermission

        # Owner has all permissions
        if self.owner_id == user_id:
            return True

        # Check visibility
        if self.visibility == ProjectVisibility.PUBLIC:
            return required_permission in (None, CollaboratorPermission.READ)

        if self.visibility == ProjectVisibility.UNLISTED:
            # Unlisted requires explicit collaboration
            pass  # Will check collaborators below

        # Private or unlisted - check collaborators
        for collab in self.collaborators:
            if collab.user_id == user_id:
                if required_permission is None:
                    return True
                # Check permission hierarchy
                perm_hierarchy = {
                    CollaboratorPermission.READ: 1,
                    CollaboratorPermission.WRITE: 2,
                    CollaboratorPermission.ADMIN: 3,
                }
                return perm_hierarchy.get(collab.permission, 0) >= perm_hierarchy.get(required_permission, 0)

        return False

    def to_dict(self, include_content: bool = False) -> dict:
        """Convert to dictionary."""
        data = {
            "id": str(self.id),
            "owner_id": str(self.owner_id),
            "name": self.name,
            "slug": self.slug,
            "description": self.description,
            "visibility": self.visibility.value,
            "board_type": self.board_type,
            "version": self.version,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_content:
            data.update({
                "components_json": self.components_json,
                "wires_json": self.wires_json,
                "boards_json": self.boards_json,
                "libraries_json": self.libraries_json,
            })
        return data