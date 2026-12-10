"""Models package initialization.

Exports all models for easy importing.
"""

from app.models.user import User, UserRole
from app.models.project import Project, ProjectVisibility
from app.models.collaboration import ProjectCollaborator, CollaboratorPermission
from app.models.project_version import ProjectVersion
from app.models.classroom import (
    Classroom,
    ClassroomRole,
    EnrollmentStatus,
    ClassroomEnrollment,
    ClassroomGroup,
    ClassroomGroupMember,
    Exercise,
    ExerciseType,
    ExerciseStatus,
    ExerciseRubric,
    ExerciseGroupAssignment,
    Submission,
    SubmissionStatus,
    SubmissionGrade,
)

__all__ = [
    "User",
    "UserRole",
    "Project",
    "ProjectVisibility",
    "ProjectCollaborator",
    "CollaboratorPermission",
    "ProjectVersion",
    "Classroom",
    "ClassroomRole",
    "EnrollmentStatus",
    "ClassroomEnrollment",
    "ClassroomGroup",
    "ClassroomGroupMember",
    "Exercise",
    "ExerciseType",
    "ExerciseStatus",
    "ExerciseRubric",
    "ExerciseGroupAssignment",
    "Submission",
    "SubmissionStatus",
    "SubmissionGrade",
]