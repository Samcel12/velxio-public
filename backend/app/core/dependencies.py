"""FastAPI dependencies for authentication and database."""

from typing import Optional
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_token_subject
from app.database.session import get_db
from app.models.user import User
from app.core.hooks import register_get_current_user_id


# Security scheme
security = HTTPBearer(auto_error=False)


async def get_current_user_id(request: Request) -> Optional[str]:
    """Extract current user ID from JWT token in Authorization header or cookie.

    This is the implementation of the hook registered in app.core.hooks.
    """
    # Try Authorization header first
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header[7:]  # Remove "Bearer "
        user_id = get_token_subject(token)
        if user_id:
            return str(user_id)

    # Try cookie
    token = request.cookies.get("access_token")
    if token:
        user_id = get_token_subject(token)
        if user_id:
            return str(user_id)

    return None


# Register the hook
register_get_current_user_id(get_current_user_id)


async def get_current_user(
    user_id: str = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_db),
) -> User:
    """Get current authenticated user."""
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = await User.get_by_id(session, UUID(user_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user",
        )

    return user


async def get_optional_user(
    user_id: Optional[str] = Depends(get_current_user_id),
    session: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """Get current user if authenticated, otherwise None."""
    if not user_id:
        return None

    user = await User.get_by_id(session, UUID(user_id))
    if not user or not user.is_active:
        return None

    return user


class RequireRole:
    """Dependency to require specific user role(s)."""

    def __init__(self, *allowed_roles: "UserRole"):
        from app.models.user import UserRole
        self.allowed_roles = allowed_roles

    def __call__(self, user: User = Depends(get_current_user)) -> User:
        if user.role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return user


# Common role dependencies
require_admin = RequireRole("admin")
require_teacher = RequireRole("admin", "teacher")
require_student = RequireRole("admin", "teacher", "student")


async def get_project_with_permission(
    project_id: UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
    required_permission: Optional["CollaboratorPermission"] = None,
) -> "Project":
    """Get project and verify user has required permission."""
    from app.models.project import Project
    from app.models.collaboration import CollaboratorPermission

    project = await Project.get_by_id(session, project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    if not project.can_user_access(user.id, required_permission):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions for this project",
        )

    return project


def require_project_permission(permission: "CollaboratorPermission"):
    """Dependency factory for project permission."""
    async def _dependency(
        project_id: UUID,
        user: User = Depends(get_current_user),
        session: AsyncSession = Depends(get_db),
    ) -> "Project":
        from app.models.project import Project
        from app.models.collaboration import CollaboratorPermission

        project = await Project.get_by_id(session, project_id)
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found",
            )

        if not project.can_user_access(user.id, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires {permission.value} permission",
            )

        return project

    return _dependency