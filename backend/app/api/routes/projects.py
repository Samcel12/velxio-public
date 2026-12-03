"""Project routes for CRUD operations and collaboration."""

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import (
    get_current_user,
    get_db,
    require_project_permission,
)
from app.models.collaboration import CollaboratorPermission, ProjectCollaborator
from app.models.project import Project, ProjectVisibility
from app.models.project_version import ProjectVersion
from app.models.user import User


router = APIRouter(tags=["projects"])


# Request/Response models
class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    visibility: ProjectVisibility = ProjectVisibility.PRIVATE
    board_type: str = "arduino-uno"
    components_json: str = "[]"
    wires_json: str = "[]"
    boards_json: str = "[]"
    libraries_json: Optional[str] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    visibility: Optional[ProjectVisibility] = None
    board_type: Optional[str] = None
    components_json: Optional[str] = None
    wires_json: Optional[str] = None
    boards_json: Optional[str] = None
    libraries_json: Optional[str] = None


class ProjectResponse(BaseModel):
    id: str
    owner_id: str
    name: str
    slug: str
    description: Optional[str]
    visibility: str
    board_type: str
    components_json: str
    wires_json: str
    boards_json: str
    libraries_json: Optional[str]
    version: int
    created_at: str
    updated_at: str

    @classmethod
    def from_model(cls, project: Project) -> "ProjectResponse":
        return cls(**project.to_dict(include_content=True))


class ProjectListResponse(BaseModel):
    id: str
    owner_id: str
    name: str
    slug: str
    description: Optional[str]
    visibility: str
    board_type: str
    version: int
    created_at: str
    updated_at: str

    @classmethod
    def from_model(cls, project: Project) -> "ProjectListResponse":
        return cls(**project.to_dict(include_content=False))


class CollaboratorAdd(BaseModel):
    user_id: UUID
    permission: CollaboratorPermission = CollaboratorPermission.READ


class CollaboratorUpdate(BaseModel):
    permission: CollaboratorPermission


class CollaboratorResponse(BaseModel):
    id: str
    project_id: str
    user_id: str
    permission: str
    invited_by: Optional[str]
    accepted_at: Optional[str]
    created_at: str

    @classmethod
    def from_model(cls, collab: ProjectCollaborator) -> "CollaboratorResponse":
        return cls(**collab.to_dict())


class VersionResponse(BaseModel):
    id: str
    project_id: str
    author_id: str
    message: Optional[str]
    created_at: str

    @classmethod
    def from_model(cls, version: ProjectVersion) -> "VersionResponse":
        return cls(**version.to_dict())


class VersionCreate(BaseModel):
    snapshot: dict
    message: Optional[str] = None


# Helper to generate slug
def generate_slug(name: str) -> str:
    import re
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", name.lower()).strip("-")
    return slug[:200] or "project"


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    request: ProjectCreate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
):
    """Create a new project."""
    slug = generate_slug(request.name)

    # Ensure unique slug for this user
    base_slug = slug
    counter = 1
    while await Project.get_by_owner_and_slug(session, user.id, slug):
        slug = f"{base_slug}-{counter}"
        counter += 1

    project = Project(
        owner_id=user.id,
        name=request.name,
        slug=slug,
        description=request.description,
        visibility=request.visibility,
        board_type=request.board_type,
        components_json=request.components_json,
        wires_json=request.wires_json,
        boards_json=request.boards_json,
        libraries_json=request.libraries_json,
    )

    session.add(project)
    await session.commit()
    await session.refresh(project)

    # Create initial version
    await ProjectVersion.create_version(
        session,
        project_id=project.id,
        author_id=user.id,
        snapshot=project.to_dict(include_content=True),
        message="Initial version",
    )
    await session.commit()

    return ProjectResponse.from_model(project)


@router.get("", response_model=list[ProjectListResponse])
async def list_projects(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
    include_shared: bool = Query(True),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """List projects for current user."""
    projects = await Project.get_user_projects(
        session, user.id, include_collaborations=include_shared
    )
    # Apply pagination
    projects = projects[offset : offset + limit]
    return [ProjectListResponse.from_model(p) for p in projects]


@router.get("/public", response_model=list[ProjectListResponse])
async def list_public_projects(
    session: AsyncSession = Depends(get_db),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """List public projects (gallery)."""
    projects = await Project.get_public_projects(session, limit=limit, offset=offset)
    return [ProjectListResponse.from_model(p) for p in projects]


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
):
    """Get project by ID with full content."""
    project = await Project.get_by_id(session, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    if not project.can_user_access(user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Project not found",
        )

    return ProjectResponse.from_model(project)


@router.put("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: UUID,
    request: ProjectUpdate,
    project: Project = Depends(require_project_permission(CollaboratorPermission.WRITE)),
    session: AsyncSession = Depends(get_db),
):
    """Update project (requires write permission)."""
    update_data = request.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(project, field, value)

    project.version += 1
    await session.commit()
    await session.refresh(project)

    # Create version snapshot
    await ProjectVersion.create_version(
        session,
        project_id=project.id,
        author_id=project.owner_id,  # Note: ideally use current user
        snapshot=project.to_dict(include_content=True),
        message=f"Updated project (v{project.version})",
    )
    await session.commit()

    return ProjectResponse.from_model(project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: UUID,
    project: Project = Depends(require_project_permission(CollaboratorPermission.ADMIN)),
    session: AsyncSession = Depends(get_db),
):
    """Delete project (requires admin permission)."""
    await session.delete(project)
    await session.commit()


@router.post("/{project_id}/duplicate", response_model=ProjectResponse)
async def duplicate_project(
    project_id: UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
):
    """Duplicate a project."""
    project = await Project.get_by_id(session, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    if not project.can_user_access(user.id, CollaboratorPermission.READ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Project not found",
        )

    # Create duplicate
    slug = generate_slug(f"{project.name} (copy)")
    base_slug = slug
    counter = 1
    while await Project.get_by_owner_and_slug(session, user.id, slug):
        slug = f"{base_slug}-{counter}"
        counter += 1

    duplicate = Project(
        owner_id=user.id,
        name=f"{project.name} (copy)",
        slug=slug,
        description=project.description,
        visibility=ProjectVisibility.PRIVATE,  # Default to private
        board_type=project.board_type,
        components_json=project.components_json,
        wires_json=project.wires_json,
        boards_json=project.boards_json,
        libraries_json=project.libraries_json,
    )

    session.add(duplicate)
    await session.commit()
    await session.refresh(duplicate)

    # Create initial version
    await ProjectVersion.create_version(
        session,
        project_id=duplicate.id,
        author_id=user.id,
        snapshot=duplicate.to_dict(include_content=True),
        message="Duplicated from another project",
    )
    await session.commit()

    return ProjectResponse.from_model(duplicate)


# Collaborator routes
@router.get("/{project_id}/collaborators", response_model=list[CollaboratorResponse])
async def list_collaborators(
    project: Project = Depends(require_project_permission(CollaboratorPermission.READ)),
    session: AsyncSession = Depends(get_db),
):
    """List project collaborators."""
    collaborators = await ProjectCollaborator.get_project_collaborators(session, project.id)
    return [CollaboratorResponse.from_model(c) for c in collaborators]


@router.post("/{project_id}/collaborators", response_model=CollaboratorResponse)
async def add_collaborator(
    project_id: UUID,
    request: CollaboratorAdd,
    project: Project = Depends(require_project_permission(CollaboratorPermission.ADMIN)),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
):
    """Add a collaborator to project."""
    # Can't add yourself
    if request.user_id == user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot add yourself as collaborator",
        )

    # Check user exists
    target_user = await User.get_by_id(session, request.user_id)
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    collaborator = await ProjectCollaborator.add_collaborator(
        session,
        project_id=project.id,
        user_id=request.user_id,
        permission=request.permission,
        invited_by=user.id,
    )
    await session.commit()

    return CollaboratorResponse.from_model(collaborator)


@router.put("/{project_id}/collaborators/{user_id}", response_model=CollaboratorResponse)
async def update_collaborator(
    project_id: UUID,
    user_id: UUID,
    request: CollaboratorUpdate,
    project: Project = Depends(require_project_permission(CollaboratorPermission.ADMIN)),
    session: AsyncSession = Depends(get_db),
):
    """Update collaborator permission."""
    collaborator = await ProjectCollaborator.get_collaborator(session, project.id, user_id)
    if not collaborator:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Collaborator not found",
        )

    # Can't change owner's permission
    if collaborator.user_id == project.owner_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot change owner permission",
        )

    collaborator.permission = request.permission
    await session.commit()

    return CollaboratorResponse.from_model(collaborator)


@router.delete("/{project_id}/collaborators/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_collaborator(
    project_id: UUID,
    user_id: UUID,
    project: Project = Depends(require_project_permission(CollaboratorPermission.ADMIN)),
    session: AsyncSession = Depends(get_db),
):
    """Remove a collaborator."""
    # Can't remove owner
    if user_id == project.owner_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot remove owner",
        )

    removed = await ProjectCollaborator.remove_collaborator(session, project.id, user_id)
    if not removed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Collaborator not found",
        )

    await session.commit()


# Version routes
@router.get("/{project_id}/versions", response_model=list[VersionResponse])
async def list_versions(
    project: Project = Depends(require_project_permission(CollaboratorPermission.READ)),
    session: AsyncSession = Depends(get_db),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """List project versions."""
    versions = await ProjectVersion.get_project_versions(session, project.id, limit, offset)
    return [VersionResponse.from_model(v) for v in versions]


@router.post("/{project_id}/versions", response_model=VersionResponse)
async def create_version(
    project_id: UUID,
    request: VersionCreate,
    project: Project = Depends(require_project_permission(CollaboratorPermission.WRITE)),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
):
    """Create a new project version/snapshot."""
    version = await ProjectVersion.create_version(
        session,
        project_id=project.id,
        author_id=user.id,
        snapshot=request.snapshot,
        message=request.message,
    )
    await session.commit()

    return VersionResponse.from_model(version)


@router.get("/{project_id}/versions/{version_id}", response_model=VersionResponse)
async def get_version(
    project_id: UUID,
    version_id: UUID,
    project: Project = Depends(require_project_permission(CollaboratorPermission.READ)),
    session: AsyncSession = Depends(get_db),
):
    """Get a specific version with full snapshot."""
    from sqlalchemy import select

    result = await session.execute(
        select(ProjectVersion).where(
            ProjectVersion.id == version_id,
            ProjectVersion.project_id == project.id,
        )
    )
    version = result.scalar_one_or_none()
    if not version:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Version not found",
        )

    return VersionResponse.from_model(version)