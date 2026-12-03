"""Classroom models for Classroom management feature."""

import uuid
from datetime import datetime
from enum import Enum as PyEnum
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text, func, select, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.base import BaseModel

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.project import Project


class ClassroomRole(str, PyEnum):
    """Role of a user in a classroom."""
    TEACHER = "teacher"
    STUDENT = "student"
    TA = "ta"  # Teaching Assistant


class EnrollmentStatus(str, PyEnum):
    """Status of a classroom enrollment."""
    PENDING = "pending"
    ACTIVE = "active"
    REMOVED = "removed"
    DROPPED = "dropped"


class ExerciseType(str, PyEnum):
    """Type of exercise/assignment."""
    CODE = "code"           # Code-based exercise (Arduino sketch)
    CIRCUIT = "circuit"     # Circuit design exercise
    HYBRID = "hybrid"       # Both code and circuit
    QUIZ = "quiz"           # Multiple choice / short answer


class ExerciseStatus(str, PyEnum):
    """Status of an exercise."""
    DRAFT = "draft"
    PUBLISHED = "published"
    ARCHIVED = "archived"


class SubmissionStatus(str, PyEnum):
    """Status of a student submission."""
    DRAFT = "draft"
    SUBMITTED = "submitted"
    LATE = "late"
    GRADED = "graded"
    RETURNED = "returned"


class Classroom(BaseModel):
    """Classroom/Class model."""

    __tablename__ = "classrooms"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)  # Join code for students
    subject: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)  # e.g., "Physics", "CS101"
    semester: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # e.g., "Fall 2024"
    start_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    end_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True, nullable=False)

    # Owner (teacher who created the class)
    owner_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )

    # Relationships
    owner: Mapped["User"] = relationship("User", foreign_keys=[owner_id], lazy="selectin")
    enrollments: Mapped[list["ClassroomEnrollment"]] = relationship(
        "ClassroomEnrollment", back_populates="classroom", lazy="selectin", cascade="all, delete-orphan"
    )
    exercises: Mapped[list["Exercise"]] = relationship(
        "Exercise", back_populates="classroom", lazy="selectin", cascade="all, delete-orphan"
    )
    groups: Mapped[list["ClassroomGroup"]] = relationship(
        "ClassroomGroup", back_populates="classroom", lazy="selectin", cascade="all, delete-orphan"
    )

    @classmethod
    async def get_by_code(cls, session: AsyncSession, code: str) -> Optional["Classroom"]:
        """Get classroom by join code."""
        result = await session.execute(select(cls).where(cls.code == code))
        return result.scalar_one_or_none()

    @classmethod
    async def get_by_owner(cls, session: AsyncSession, owner_id: uuid.UUID) -> list["Classroom"]:
        """Get all classrooms owned by a teacher."""
        result = await session.execute(
            select(cls).where(cls.owner_id == owner_id).order_by(cls.created_at.desc())
        )
        return list(result.scalars().all())


class ClassroomEnrollment(BaseModel):
    """Enrollment of a user in a classroom."""

    __tablename__ = "classroom_enrollments"

    classroom_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[ClassroomRole] = mapped_column(
        Enum(ClassroomRole, native_enum=False), default=ClassroomRole.STUDENT, nullable=False
    )
    status: Mapped[EnrollmentStatus] = mapped_column(
        Enum(EnrollmentStatus, native_enum=False), default=EnrollmentStatus.PENDING, nullable=False
    )
    enrolled_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    classroom: Mapped["Classroom"] = relationship("Classroom", back_populates="enrollments", lazy="selectin")
    user: Mapped["User"] = relationship("User", lazy="selectin")

    # Constraints
    __table_args__ = (
        UniqueConstraint("classroom_id", "user_id", name="uq_classroom_user"),
    )

    @classmethod
    async def get_enrollment(cls, session: AsyncSession, classroom_id: uuid.UUID, user_id: uuid.UUID) -> Optional["ClassroomEnrollment"]:
        """Get enrollment for a user in a classroom."""
        result = await session.execute(
            select(cls).where(cls.classroom_id == classroom_id, cls.user_id == user_id)
        )
        return result.scalar_one_or_none()

    @classmethod
    async def get_active_students(cls, session: AsyncSession, classroom_id: uuid.UUID) -> list["ClassroomEnrollment"]:
        """Get all active student enrollments in a classroom."""
        result = await session.execute(
            select(cls).where(
                cls.classroom_id == classroom_id,
                cls.role == ClassroomRole.STUDENT,
                cls.status == EnrollmentStatus.ACTIVE
            )
        )
        return list(result.scalars().all())

    @classmethod
    async def get_active_teachers(cls, session: AsyncSession, classroom_id: uuid.UUID) -> list["ClassroomEnrollment"]:
        """Get all active teacher/TA enrollments in a classroom."""
        result = await session.execute(
            select(cls).where(
                cls.classroom_id == classroom_id,
                cls.role.in_([ClassroomRole.TEACHER, ClassroomRole.TA]),
                cls.status == EnrollmentStatus.ACTIVE
            )
        )
        return list(result.scalars().all())


class ClassroomGroup(BaseModel):
    """Student group within a classroom for collaborative exercises."""

    __tablename__ = "classroom_groups"

    classroom_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    max_members: Mapped[int] = mapped_column(default=4, nullable=False)

    # Relationships
    classroom: Mapped["Classroom"] = relationship("Classroom", back_populates="groups", lazy="selectin")
    members: Mapped[list["ClassroomGroupMember"]] = relationship(
        "ClassroomGroupMember", back_populates="group", lazy="selectin", cascade="all, delete-orphan"
    )
    exercise_assignments: Mapped[list["ExerciseGroupAssignment"]] = relationship(
        "ExerciseGroupAssignment", back_populates="group", lazy="selectin", cascade="all, delete-orphan"
    )


class ClassroomGroupMember(BaseModel):
    """Member of a classroom group."""

    __tablename__ = "classroom_group_members"

    group_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("classroom_groups.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships
    group: Mapped["ClassroomGroup"] = relationship("ClassroomGroup", back_populates="members", lazy="selectin")
    user: Mapped["User"] = relationship("User", lazy="selectin")

    # Constraints
    __table_args__ = (
        UniqueConstraint("group_id", "user_id", name="uq_group_user"),
    )


class Exercise(BaseModel):
    """Exercise/Assignment model."""

    __tablename__ = "exercises"

    classroom_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # Detailed instructions
    type: Mapped[ExerciseType] = mapped_column(
        Enum(ExerciseType, native_enum=False), default=ExerciseType.CODE, nullable=False
    )
    status: Mapped[ExerciseStatus] = mapped_column(
        Enum(ExerciseStatus, native_enum=False), default=ExerciseStatus.DRAFT, nullable=False
    )

    # Starter template (project ID to clone from)
    starter_project_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("projects.id", ondelete="SET NULL"), nullable=True
    )

    # Grading
    max_points: Mapped[int] = mapped_column(default=100, nullable=False)
    allow_group_submission: Mapped[bool] = mapped_column(default=False, nullable=False)
    max_group_size: Mapped[int] = mapped_column(default=4, nullable=False)

    # Timing
    published_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    due_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    available_from: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    available_until: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Late submission policy
    allow_late_submission: Mapped[bool] = mapped_column(default=True, nullable=False)
    late_penalty_percent: Mapped[int] = mapped_column(default=10, nullable=False)  # Percent per day

    # Relationships
    classroom: Mapped["Classroom"] = relationship("Classroom", back_populates="exercises", lazy="selectin")
    starter_project: Mapped[Optional["Project"]] = relationship("Project", lazy="selectin")
    rubric: Mapped[Optional["ExerciseRubric"]] = relationship(
        "ExerciseRubric", back_populates="exercise", lazy="selectin", uselist=False, cascade="all, delete-orphan"
    )
    submissions: Mapped[list["Submission"]] = relationship(
        "Submission", back_populates="exercise", lazy="selectin", cascade="all, delete-orphan"
    )
    group_assignments: Mapped[list["ExerciseGroupAssignment"]] = relationship(
        "ExerciseGroupAssignment", back_populates="exercise", lazy="selectin", cascade="all, delete-orphan"
    )

    @classmethod
    async def get_by_classroom(cls, session: AsyncSession, classroom_id: uuid.UUID) -> list["Exercise"]:
        """Get all exercises for a classroom."""
        result = await session.execute(
            select(cls).where(cls.classroom_id == classroom_id).order_by(cls.created_at.desc())
        )
        return list(result.scalars().all())

    @classmethod
    async def get_published(cls, session: AsyncSession, classroom_id: uuid.UUID) -> list["Exercise"]:
        """Get published exercises for a classroom."""
        result = await session.execute(
            select(cls).where(
                cls.classroom_id == classroom_id,
                cls.status == ExerciseStatus.PUBLISHED
            ).order_by(cls.published_at.desc())
        )
        return list(result.scalars().all())


class ExerciseRubric(BaseModel):
    """Grading rubric for an exercise."""

    __tablename__ = "exercise_rubrics"

    exercise_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("exercises.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    criteria: Mapped[str] = mapped_column(Text, nullable=False)  # JSON array of criteria

    # Relationships
    exercise: Mapped["Exercise"] = relationship("Exercise", back_populates="rubric", lazy="selectin")


class ExerciseGroupAssignment(BaseModel):
    """Assignment of an exercise to a specific group."""

    __tablename__ = "exercise_group_assignments"

    exercise_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("exercises.id", ondelete="CASCADE"), nullable=False
    )
    group_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("classroom_groups.id", ondelete="CASCADE"), nullable=False
    )
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    assigned_by: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Relationships
    exercise: Mapped["Exercise"] = relationship("Exercise", back_populates="group_assignments", lazy="selectin")
    group: Mapped["ClassroomGroup"] = relationship("ClassroomGroup", back_populates="exercise_assignments", lazy="selectin")
    assigner: Mapped[Optional["User"]] = relationship("User", lazy="selectin")

    # Constraints
    __table_args__ = (
        UniqueConstraint("exercise_id", "group_id", name="uq_exercise_group"),
    )


class Submission(BaseModel):
    """Student submission for an exercise."""

    __tablename__ = "submissions"

    exercise_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("exercises.id", ondelete="CASCADE"), nullable=False
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    group_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("classroom_groups.id", ondelete="SET NULL"), nullable=True
    )

    # Submitted content
    project_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("projects.id", ondelete="SET NULL"), nullable=True
    )
    code_files: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # JSON of files
    circuit_data: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # JSON of circuit
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # Student notes

    status: Mapped[SubmissionStatus] = mapped_column(
        Enum(SubmissionStatus, native_enum=False), default=SubmissionStatus.DRAFT, nullable=False
    )

    # Grading
    total_points: Mapped[Optional[int]] = mapped_column(nullable=True)
    graded_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    graded_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    feedback: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_late: Mapped[bool] = mapped_column(default=False, nullable=False)
    late_penalty_applied: Mapped[int] = mapped_column(default=0, nullable=False)  # Points deducted

    # Timestamps
    submitted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    exercise: Mapped["Exercise"] = relationship("Exercise", back_populates="submissions", lazy="selectin")
    student: Mapped["User"] = relationship("User", foreign_keys=[student_id], lazy="selectin")
    group: Mapped[Optional["ClassroomGroup"]] = relationship("ClassroomGroup", lazy="selectin")
    project: Mapped[Optional["Project"]] = relationship("Project", lazy="selectin")
    grader: Mapped[Optional["User"]] = relationship("User", foreign_keys=[graded_by], lazy="selectin")
    grades: Mapped[list["SubmissionGrade"]] = relationship(
        "SubmissionGrade", back_populates="submission", lazy="selectin", cascade="all, delete-orphan"
    )

    @classmethod
    async def get_by_exercise_and_student(
        cls, session: AsyncSession, exercise_id: uuid.UUID, student_id: uuid.UUID
    ) -> Optional["Submission"]:
        """Get submission for a specific exercise and student."""
        result = await session.execute(
            select(cls).where(cls.exercise_id == exercise_id, cls.student_id == student_id)
        )
        return result.scalar_one_or_none()

    @classmethod
    async def get_by_exercise(cls, session: AsyncSession, exercise_id: uuid.UUID) -> list["Submission"]:
        """Get all submissions for an exercise."""
        result = await session.execute(
            select(cls).where(cls.exercise_id == exercise_id).order_by(cls.submitted_at.desc())
        )
        return list(result.scalars().all())


class SubmissionGrade(BaseModel):
    """Grade for a specific rubric criterion in a submission."""

    __tablename__ = "submission_grades"

    submission_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False
    )
    criterion_id: Mapped[str] = mapped_column(String(100), nullable=False)  # Matches rubric criterion ID
    criterion_name: Mapped[str] = mapped_column(String(200), nullable=False)
    max_points: Mapped[int] = mapped_column(nullable=False)
    earned_points: Mapped[int] = mapped_column(nullable=False)
    feedback: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    submission: Mapped["Submission"] = relationship("Submission", back_populates="grades", lazy="selectin")

    # Constraints
    __table_args__ = (
        UniqueConstraint("submission_id", "criterion_id", name="uq_submission_criterion"),
    )