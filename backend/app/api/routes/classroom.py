"""Classroom API routes for Classroom management feature."""

import uuid
import random
import string
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.routes.auth import get_current_user
from app.database.session import get_db as get_session
from app.models.user import User, UserRole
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
from app.models.project import Project


router = APIRouter(prefix="/classrooms", tags=["classrooms"])


# ============================================================
# Pydantic Schemas
# ============================================================

class ClassroomBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    subject: Optional[str] = Field(None, max_length=100)
    semester: Optional[str] = Field(None, max_length=50)
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None


class ClassroomCreate(ClassroomBase):
    pass


class ClassroomUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    subject: Optional[str] = Field(None, max_length=100)
    semester: Optional[str] = Field(None, max_length=50)
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    is_active: Optional[bool] = None


class ClassroomResponse(ClassroomBase):
    id: uuid.UUID
    code: str
    owner_id: uuid.UUID
    owner_username: str
    is_active: bool
    created_at: datetime
    updated_at: datetime
    enrollment_count: int = 0
    exercise_count: int = 0

    class Config:
        from_attributes = True


class ClassroomDetailResponse(ClassroomResponse):
    enrollments: List["ClassroomEnrollmentResponse"] = []
    exercises: List["ExerciseResponse"] = []
    groups: List["ClassroomGroupResponse"] = []


class ClassroomEnrollmentCreate(BaseModel):
    user_id: uuid.UUID
    role: ClassroomRole = ClassroomRole.STUDENT


class ClassroomEnrollmentUpdate(BaseModel):
    role: Optional[ClassroomRole] = None
    status: Optional[EnrollmentStatus] = None


class ClassroomEnrollmentResponse(BaseModel):
    id: uuid.UUID
    classroom_id: uuid.UUID
    user_id: uuid.UUID
    user_username: str
    user_email: str
    role: ClassroomRole
    status: EnrollmentStatus
    enrolled_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True


class ClassroomJoinRequest(BaseModel):
    code: str


class ClassroomGroupCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = None
    max_members: int = Field(default=4, ge=2, le=20)


class ClassroomGroupUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = None
    max_members: Optional[int] = Field(None, ge=2, le=20)


class ClassroomGroupResponse(BaseModel):
    id: uuid.UUID
    classroom_id: uuid.UUID
    name: str
    description: Optional[str]
    max_members: int
    member_count: int = 0
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ClassroomGroupMemberResponse(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID
    user_id: uuid.UUID
    user_username: str
    user_email: str
    joined_at: datetime

    class Config:
        from_attributes = True


class ExerciseBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    instructions: Optional[str] = None
    type: ExerciseType = ExerciseType.CODE
    max_points: int = Field(default=100, ge=1)
    allow_group_submission: bool = False
    max_group_size: int = Field(default=4, ge=2, le=10)
    due_date: Optional[datetime] = None
    available_from: Optional[datetime] = None
    available_until: Optional[datetime] = None
    allow_late_submission: bool = True
    late_penalty_percent: int = Field(default=10, ge=0, le=100)
    starter_project_id: Optional[uuid.UUID] = None


class ExerciseCreate(ExerciseBase):
    pass


class ExerciseUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    instructions: Optional[str] = None
    type: Optional[ExerciseType] = None
    status: Optional[ExerciseStatus] = None
    max_points: Optional[int] = Field(None, ge=1)
    allow_group_submission: Optional[bool] = None
    max_group_size: Optional[int] = Field(None, ge=2, le=10)
    due_date: Optional[datetime] = None
    available_from: Optional[datetime] = None
    available_until: Optional[datetime] = None
    allow_late_submission: Optional[bool] = None
    late_penalty_percent: Optional[int] = Field(None, ge=0, le=100)
    starter_project_id: Optional[uuid.UUID] = None


class ExerciseRubricCreate(BaseModel):
    criteria: List[dict]  # JSON array of {id, name, description, max_points}


class ExerciseRubricResponse(BaseModel):
    id: uuid.UUID
    exercise_id: uuid.UUID
    criteria: List[dict]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ExerciseGroupAssignmentCreate(BaseModel):
    group_id: uuid.UUID


class ExerciseGroupAssignmentResponse(BaseModel):
    id: uuid.UUID
    exercise_id: uuid.UUID
    group_id: uuid.UUID
    assigned_at: datetime
    assigned_by: Optional[uuid.UUID]

    class Config:
        from_attributes = True


class ExerciseGroupAssignmentDetailResponse(ExerciseGroupAssignmentResponse):
    group: ClassroomGroupResponse


class ExerciseResponse(ExerciseBase):
    id: uuid.UUID
    classroom_id: uuid.UUID
    status: ExerciseStatus
    published_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    submission_count: int = 0
    starter_project_id: Optional[uuid.UUID]

    class Config:
        from_attributes = True


class ExerciseDetailResponse(ExerciseResponse):
    rubric: Optional[ExerciseRubricResponse] = None
    submissions: List["SubmissionResponse"] = []


class SubmissionBase(BaseModel):
    notes: Optional[str] = None
    code_files: Optional[str] = None  # JSON
    circuit_data: Optional[str] = None  # JSON


class SubmissionCreate(SubmissionBase):
    project_id: Optional[uuid.UUID] = None
    group_id: Optional[uuid.UUID] = None


class SubmissionUpdate(BaseModel):
    notes: Optional[str] = None
    code_files: Optional[str] = None
    circuit_data: Optional[str] = None
    status: Optional[SubmissionStatus] = None


class SubmissionGradeCreate(BaseModel):
    criterion_id: str
    criterion_name: str
    max_points: int
    earned_points: int
    feedback: Optional[str] = None


class SubmissionGradeResponse(BaseModel):
    id: uuid.UUID
    submission_id: uuid.UUID
    criterion_id: str
    criterion_name: str
    max_points: int
    earned_points: int
    feedback: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class SubmissionResponse(SubmissionBase):
    id: uuid.UUID
    exercise_id: uuid.UUID
    student_id: uuid.UUID
    student_username: str
    group_id: Optional[uuid.UUID]
    project_id: Optional[uuid.UUID]
    status: SubmissionStatus
    total_points: Optional[int]
    graded_at: Optional[datetime]
    graded_by: Optional[uuid.UUID]
    grader_username: Optional[str]
    feedback: Optional[str]
    is_late: bool
    late_penalty_applied: int
    submitted_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    grades: List[SubmissionGradeResponse] = []

    class Config:
        from_attributes = True


class SubmissionDetailResponse(SubmissionResponse):
    exercise: Optional[ExerciseResponse] = None
    student: Optional["UserSummary"] = None
    project: Optional["ProjectSummary"] = None


class UserSummary(BaseModel):
    id: uuid.UUID
    username: str
    email: str
    role: UserRole

    class Config:
        from_attributes = True


class ProjectSummary(BaseModel):
    id: uuid.UUID
    name: str
    description: Optional[str]

    class Config:
        from_attributes = True


# ============================================================
# Helper Functions
# ============================================================

async def get_classroom_or_404(session: AsyncSession, classroom_id: uuid.UUID) -> Classroom:
    """Get classroom by ID or raise 404."""
    result = await session.execute(
        select(Classroom).where(Classroom.id == classroom_id)
    )
    classroom = result.scalar_one_or_none()
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    return classroom


async def check_classroom_access(
    session: AsyncSession,
    classroom_id: uuid.UUID,
    user_id: uuid.UUID,
    required_roles: List[ClassroomRole] = None
) -> ClassroomEnrollment:
    """Check if user has access to classroom with required role."""
    if required_roles is None:
        required_roles = [ClassroomRole.TEACHER, ClassroomRole.TA, ClassroomRole.STUDENT]

    result = await session.execute(
        select(ClassroomEnrollment).where(
            ClassroomEnrollment.classroom_id == classroom_id,
            ClassroomEnrollment.user_id == user_id,
            ClassroomEnrollment.status == EnrollmentStatus.ACTIVE
        )
    )
    enrollment = result.scalar_one_or_none()
    if not enrollment:
        raise HTTPException(status_code=403, detail="Not enrolled in this classroom")
    if enrollment.role not in required_roles:
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    return enrollment


async def check_teacher_access(
    session: AsyncSession,
    classroom_id: uuid.UUID,
    user_id: uuid.UUID
) -> ClassroomEnrollment:
    """Check if user is teacher/TA in classroom."""
    return await check_classroom_access(
        session, classroom_id, user_id, [ClassroomRole.TEACHER, ClassroomRole.TA]
    )


# ============================================================
# Classroom CRUD
# ============================================================

@router.post("", response_model=ClassroomResponse, status_code=status.HTTP_201_CREATED)
async def create_classroom(
    classroom_data: ClassroomCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Create a new classroom (teacher only)."""
    if current_user.role != UserRole.TEACHER and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Only teachers can create classrooms")

    # Generate unique join code
    code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))

    classroom = Classroom(
        **classroom_data.model_dump(),
        code=code,
        owner_id=current_user.id,
    )
    session.add(classroom)
    await session.flush()

    # Auto-enroll owner as teacher
    enrollment = ClassroomEnrollment(
        classroom_id=classroom.id,
        user_id=current_user.id,
        role=ClassroomRole.TEACHER,
        status=EnrollmentStatus.ACTIVE,
        enrolled_at=datetime.utcnow(),
    )
    session.add(enrollment)
    await session.commit()
    await session.refresh(classroom)

    return ClassroomResponse(
        **classroom.__dict__,
        owner_username=current_user.username,
        enrollment_count=1,
        exercise_count=0,
    )


@router.get("", response_model=List[ClassroomResponse])
async def list_classrooms(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    role: Optional[ClassroomRole] = None,
):
    """List classrooms for current user."""
    if current_user.role == UserRole.TEACHER or current_user.role == UserRole.ADMIN:
        # Teachers see their owned classrooms
        query = select(Classroom).where(Classroom.owner_id == current_user.id)
    else:
        # Students see enrolled classrooms
        query = (
            select(Classroom)
            .join(ClassroomEnrollment)
            .where(
                ClassroomEnrollment.user_id == current_user.id,
                ClassroomEnrollment.status == EnrollmentStatus.ACTIVE
            )
        )

    if role:
        # Filter by enrollment role
        query = (
            query.join(ClassroomEnrollment)
            .where(
                ClassroomEnrollment.user_id == current_user.id,
                ClassroomEnrollment.role == role,
                ClassroomEnrollment.status == EnrollmentStatus.ACTIVE
            )
        )

    query = query.order_by(Classroom.created_at.desc())
    result = await session.execute(query)
    classrooms = result.scalars().all()

    # Get counts
    response = []
    for classroom in classrooms:
        enroll_count = await session.execute(
            select(func.count(ClassroomEnrollment.id)).where(
                ClassroomEnrollment.classroom_id == classroom.id,
                ClassroomEnrollment.status == EnrollmentStatus.ACTIVE
            )
        )
        exerc_count = await session.execute(
            select(func.count(Exercise.id)).where(Exercise.classroom_id == classroom.id)
        )

        owner = await session.get(User, classroom.owner_id)
        response.append(ClassroomResponse(
            **classroom.__dict__,
            owner_username=owner.username if owner else "Unknown",
            enrollment_count=enroll_count.scalar() or 0,
            exercise_count=exerc_count.scalar() or 0,
        ))

    return response


@router.get("/{classroom_id}", response_model=ClassroomDetailResponse)
async def get_classroom(
    classroom_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Get classroom details with enrollments, exercises, and groups."""
    classroom = await get_classroom_or_404(session, classroom_id)

    # Check access
    if classroom.owner_id != current_user.id:
        enrollment = await check_classroom_access(session, classroom_id, current_user.id)
    else:
        enrollment = None

    # Get enrollments
    enrollments_result = await session.execute(
        select(ClassroomEnrollment)
        .options(selectinload(ClassroomEnrollment.user))
        .where(ClassroomEnrollment.classroom_id == classroom_id)
        .order_by(ClassroomEnrollment.created_at)
    )
    enrollments = enrollments_result.scalars().all()

    # Get exercises
    exercises_result = await session.execute(
        select(Exercise)
        .where(Exercise.classroom_id == classroom_id)
        .order_by(Exercise.created_at.desc())
    )
    exercises = exercises_result.scalars().all()

    # Get groups
    groups_result = await session.execute(
        select(ClassroomGroup)
        .where(ClassroomGroup.classroom_id == classroom_id)
        .order_by(ClassroomGroup.created_at)
    )
    groups = groups_result.scalars().all()

    # Get group members
    group_ids = [g.id for g in groups]
    members_by_group = {}
    if group_ids:
        members_result = await session.execute(
            select(ClassroomGroupMember)
            .options(selectinload(ClassroomGroupMember.user))
            .where(ClassroomGroupMember.group_id.in_(group_ids))
        )
        members = members_result.scalars().all()
        for member in members:
            if member.group_id not in members_by_group:
                members_by_group[member.group_id] = []
            members_by_group[member.group_id].append(member)

    return ClassroomDetailResponse(
        **classroom.__dict__,
        owner_username=(await session.get(User, classroom.owner_id)).username,
        enrollment_count=len([e for e in enrollments if e.status == EnrollmentStatus.ACTIVE]),
        exercise_count=len(exercises),
        enrollments=[
            ClassroomEnrollmentResponse(
                **e.__dict__,
                user_username=e.user.username,
                user_email=e.user.email,
            )
            for e in enrollments
        ],
        exercises=[
            ExerciseResponse(
                **ex.__dict__,
                submission_count=await session.scalar(
                    select(func.count(Submission.id)).where(Submission.exercise_id == ex.id)
                ) or 0,
            )
            for ex in exercises
        ],
        groups=[
            ClassroomGroupResponse(
                **g.__dict__,
                member_count=len(members_by_group.get(g.id, [])),
            )
            for g in groups
        ],
    )


@router.patch("/{classroom_id}", response_model=ClassroomResponse)
async def update_classroom(
    classroom_id: uuid.UUID,
    classroom_data: ClassroomUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Update classroom (owner/teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)

    if classroom.owner_id != current_user.id:
        await check_teacher_access(session, classroom_id, current_user.id)

    update_data = classroom_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(classroom, field, value)

    await session.commit()
    await session.refresh(classroom)

    owner = await session.get(User, classroom.owner_id)
    return ClassroomResponse(
        **classroom.__dict__,
        owner_username=owner.username,
        enrollment_count=await session.scalar(
            select(func.count(ClassroomEnrollment.id)).where(
                ClassroomEnrollment.classroom_id == classroom_id,
                ClassroomEnrollment.status == EnrollmentStatus.ACTIVE
            )
        ) or 0,
        exercise_count=await session.scalar(
            select(func.count(Exercise.id)).where(Exercise.classroom_id == classroom_id)
        ) or 0,
    )


@router.delete("/{classroom_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_classroom(
    classroom_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Delete classroom (owner only)."""
    classroom = await get_classroom_or_404(session, classroom_id)

    if classroom.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only owner can delete classroom")

    await session.delete(classroom)
    await session.commit()


# ============================================================
# Enrollment Management
# ============================================================

@router.post("/{classroom_id}/join", response_model=ClassroomEnrollmentResponse)
async def join_classroom(
    classroom_id: uuid.UUID,
    join_data: ClassroomJoinRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Join classroom using join code."""
    classroom = await get_classroom_or_404(session, classroom_id)

    if classroom.code != join_data.code:
        raise HTTPException(status_code=400, detail="Invalid join code")

    if not classroom.is_active:
        raise HTTPException(status_code=400, detail="Classroom is not active")

    # Check if already enrolled
    existing = await ClassroomEnrollment.get_enrollment(session, classroom_id, current_user.id)
    if existing:
        if existing.status == EnrollmentStatus.ACTIVE:
            raise HTTPException(status_code=400, detail="Already enrolled in this classroom")
        # Reactivate enrollment
        existing.status = EnrollmentStatus.ACTIVE
        existing.enrolled_at = datetime.utcnow()
        await session.commit()
        await session.refresh(existing)
        user = await session.get(User, current_user.id)
        return ClassroomEnrollmentResponse(
            **existing.__dict__,
            user_username=user.username,
            user_email=user.email,
        )

    # Create new enrollment
    enrollment = ClassroomEnrollment(
        classroom_id=classroom_id,
        user_id=current_user.id,
        role=ClassroomRole.STUDENT,
        status=EnrollmentStatus.ACTIVE,
        enrolled_at=datetime.utcnow(),
    )
    session.add(enrollment)
    await session.commit()
    await session.refresh(enrollment)

    return ClassroomEnrollmentResponse(
        **enrollment.__dict__,
        user_username=current_user.username,
        user_email=current_user.email,
    )


@router.post("/{classroom_id}/enroll", response_model=ClassroomEnrollmentResponse)
async def enroll_user(
    classroom_id: uuid.UUID,
    enroll_data: ClassroomEnrollmentCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Enroll a user in classroom (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    user = await User.get_by_id(session, enroll_data.user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    existing = await ClassroomEnrollment.get_enrollment(session, classroom_id, enroll_data.user_id)
    if existing:
        if existing.status == EnrollmentStatus.ACTIVE:
            raise HTTPException(status_code=400, detail="User already enrolled")
        existing.status = EnrollmentStatus.ACTIVE
        existing.role = enroll_data.role
        existing.enrolled_at = datetime.utcnow()
        await session.commit()
        await session.refresh(existing)
    else:
        enrollment = ClassroomEnrollment(
            classroom_id=classroom_id,
            user_id=enroll_data.user_id,
            role=enroll_data.role,
            status=EnrollmentStatus.ACTIVE,
            enrolled_at=datetime.utcnow(),
        )
        session.add(enrollment)
        await session.commit()
        await session.refresh(enrollment)

    return ClassroomEnrollmentResponse(
        **enrollment.__dict__,
        user_username=user.username,
        user_email=user.email,
    )


@router.get("/{classroom_id}/enrollments", response_model=List[ClassroomEnrollmentResponse])
async def list_enrollments(
    classroom_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    status: Optional[EnrollmentStatus] = None,
    role: Optional[ClassroomRole] = None,
):
    """List classroom enrollments (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    query = (
        select(ClassroomEnrollment)
        .options(selectinload(ClassroomEnrollment.user))
        .where(ClassroomEnrollment.classroom_id == classroom_id)
    )
    if status:
        query = query.where(ClassroomEnrollment.status == status)
    if role:
        query = query.where(ClassroomEnrollment.role == role)

    result = await session.execute(query.order_by(ClassroomEnrollment.created_at))
    enrollments = result.scalars().all()

    return [
        ClassroomEnrollmentResponse(
            **e.__dict__,
            user_username=e.user.username,
            user_email=e.user.email,
        )
        for e in enrollments
    ]


@router.patch("/{classroom_id}/enrollments/{enrollment_id}", response_model=ClassroomEnrollmentResponse)
async def update_enrollment(
    classroom_id: uuid.UUID,
    enrollment_id: uuid.UUID,
    enroll_data: ClassroomEnrollmentUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Update enrollment (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    enrollment = await session.get(ClassroomEnrollment, enrollment_id)
    if not enrollment or enrollment.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Enrollment not found")

    update_data = enroll_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(enrollment, field, value)

    await session.commit()
    await session.refresh(enrollment)

    user = await session.get(User, enrollment.user_id)
    return ClassroomEnrollmentResponse(
        **enrollment.__dict__,
        user_username=user.username,
        user_email=user.email,
    )


@router.delete("/{classroom_id}/enrollments/{enrollment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_enrollment(
    classroom_id: uuid.UUID,
    enrollment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Remove enrollment (teacher only, or self)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    enrollment = await session.get(ClassroomEnrollment, enrollment_id)

    if not enrollment or enrollment.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Enrollment not found")

    # Check permissions: teacher can remove anyone, user can remove themselves
    is_teacher = False
    if current_user.id != enrollment.user_id:
        is_teacher = True
        await check_teacher_access(session, classroom_id, current_user.id)

    if is_teacher and enrollment.role == ClassroomRole.TEACHER:
        raise HTTPException(status_code=400, detail="Cannot remove teacher enrollment")

    enrollment.status = EnrollmentStatus.REMOVED
    await session.commit()


# ============================================================
# Group Management
# ============================================================

@router.post("/{classroom_id}/groups", response_model=ClassroomGroupResponse, status_code=status.HTTP_201_CREATED)
async def create_group(
    classroom_id: uuid.UUID,
    group_data: ClassroomGroupCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Create student group (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    group = ClassroomGroup(
        classroom_id=classroom_id,
        **group_data.model_dump(),
    )
    session.add(group)
    await session.commit()
    await session.refresh(group)

    return ClassroomGroupResponse(**group.__dict__, member_count=0)


@router.get("/{classroom_id}/groups", response_model=List[ClassroomGroupResponse])
async def list_groups(
    classroom_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """List classroom groups."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_classroom_access(session, classroom_id, current_user.id)

    groups_result = await session.execute(
        select(ClassroomGroup)
        .where(ClassroomGroup.classroom_id == classroom_id)
        .order_by(ClassroomGroup.created_at)
    )
    groups = groups_result.scalars().all()

    # Get member counts
    response = []
    for group in groups:
        count_result = await session.execute(
            select(func.count(ClassroomGroupMember.id)).where(
                ClassroomGroupMember.group_id == group.id
            )
        )
        member_count = count_result.scalar() or 0
        response.append(ClassroomGroupResponse(
            **group.__dict__,
            member_count=member_count,
        ))

    return response


@router.post("/{classroom_id}/groups/{group_id}/members", response_model=ClassroomGroupMemberResponse)
async def add_group_member(
    classroom_id: uuid.UUID,
    group_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Add member to group (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    group = await session.get(ClassroomGroup, group_id)
    if not group or group.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Group not found")

    user = await User.get_by_id(session, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Check user is enrolled in classroom
    enrollment = await ClassroomEnrollment.get_enrollment(session, classroom_id, user_id)
    if not enrollment or enrollment.status != EnrollmentStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="User not enrolled in classroom")

    # Check group capacity
    count_result = await session.execute(
        select(func.count(ClassroomGroupMember.id)).where(
            ClassroomGroupMember.group_id == group_id
        )
    )
    if count_result.scalar() >= group.max_members:
        raise HTTPException(status_code=400, detail="Group is full")

    member = ClassroomGroupMember(group_id=group_id, user_id=user_id)
    session.add(member)
    await session.commit()
    await session.refresh(member)

    return ClassroomGroupMemberResponse(
        **member.__dict__,
        user_username=user.username,
        user_email=user.email,
    )


@router.delete("/{classroom_id}/groups/{group_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_group_member(
    classroom_id: uuid.UUID,
    group_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Remove member from group (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    member_result = await session.execute(
        select(ClassroomGroupMember).where(
            ClassroomGroupMember.group_id == group_id,
            ClassroomGroupMember.user_id == user_id
        )
    )
    member = member_result.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")

    await session.delete(member)
    await session.commit()


# ============================================================
# Exercise Group Assignment
# ============================================================

@router.post("/{classroom_id}/exercises/{exercise_id}/groups", response_model=ExerciseGroupAssignmentDetailResponse, status_code=status.HTTP_201_CREATED)
async def assign_exercise_to_group(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    assignment_data: ExerciseGroupAssignmentCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Assign exercise to a group (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    exercise = await session.get(Exercise, exercise_id)
    if not exercise or exercise.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Exercise not found")

    group = await session.get(ClassroomGroup, assignment_data.group_id)
    if not group or group.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Group not found")

    # Check if already assigned
    existing = await session.execute(
        select(ExerciseGroupAssignment).where(
            ExerciseGroupAssignment.exercise_id == exercise_id,
            ExerciseGroupAssignment.group_id == assignment_data.group_id
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Exercise already assigned to this group")

    assignment = ExerciseGroupAssignment(
        exercise_id=exercise_id,
        group_id=assignment_data.group_id,
        assigned_by=current_user.id,
    )
    session.add(assignment)
    await session.commit()
    await session.refresh(assignment)

    return ExerciseGroupAssignmentDetailResponse(
        **assignment.__dict__,
        group=ClassroomGroupResponse(**group.__dict__, member_count=0),
    )


@router.get("/{classroom_id}/exercises/{exercise_id}/groups", response_model=List[ExerciseGroupAssignmentDetailResponse])
async def list_exercise_groups(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """List groups assigned to an exercise."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    exercise = await session.get(Exercise, exercise_id)
    if not exercise or exercise.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Exercise not found")

    assignments_result = await session.execute(
        select(ExerciseGroupAssignment)
        .options(selectinload(ExerciseGroupAssignment.group))
        .where(ExerciseGroupAssignment.exercise_id == exercise_id)
    )
    assignments = assignments_result.scalars().all()

    return [
        ExerciseGroupAssignmentDetailResponse(
            **a.__dict__,
            group=ClassroomGroupResponse(**a.group.__dict__, member_count=0),
        )
        for a in assignments
    ]


@router.delete("/{classroom_id}/exercises/{exercise_id}/groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
async def unassign_exercise_from_group(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    group_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Remove exercise from group (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    assignment_result = await session.execute(
        select(ExerciseGroupAssignment).where(
            ExerciseGroupAssignment.exercise_id == exercise_id,
            ExerciseGroupAssignment.group_id == group_id
        )
    )
    assignment = assignment_result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    await session.delete(assignment)
    await session.commit()


# ============================================================
# Exercise CRUD
# ============================================================

@router.post("/{classroom_id}/exercises", response_model=ExerciseResponse, status_code=status.HTTP_201_CREATED)
async def create_exercise(
    classroom_id: uuid.UUID,
    exercise_data: ExerciseCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Create exercise (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    # Validate starter project if provided
    if exercise_data.starter_project_id:
        project = await session.get(Project, exercise_data.starter_project_id)
        if not project:
            raise HTTPException(status_code=404, detail="Starter project not found")

    exercise = Exercise(
        classroom_id=classroom_id,
        **exercise_data.model_dump(),
    )
    session.add(exercise)
    await session.commit()
    await session.refresh(exercise)

    return ExerciseResponse(**exercise.__dict__, submission_count=0)


@router.get("/{classroom_id}/exercises", response_model=List[ExerciseResponse])
async def list_exercises(
    classroom_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    status: Optional[ExerciseStatus] = None,
):
    """List exercises for classroom."""
    classroom = await get_classroom_or_404(session, classroom_id)

    # Students only see published exercises
    if current_user.role == UserRole.STUDENT:
        await check_classroom_access(session, classroom_id, current_user.id)
        query = select(Exercise).where(
            Exercise.classroom_id == classroom_id,
            Exercise.status == ExerciseStatus.PUBLISHED
        )
    else:
        await check_teacher_access(session, classroom_id, current_user.id)
        query = select(Exercise).where(Exercise.classroom_id == classroom_id)
        if status:
            query = query.where(Exercise.status == status)

    query = query.order_by(Exercise.created_at.desc())
    result = await session.execute(query)
    exercises = result.scalars().all()

    response = []
    for ex in exercises:
        sub_count = await session.scalar(
            select(func.count(Submission.id)).where(Submission.exercise_id == ex.id)
        ) or 0
        response.append(ExerciseResponse(**ex.__dict__, submission_count=sub_count))

    return response


@router.get("/{classroom_id}/exercises/{exercise_id}", response_model=ExerciseDetailResponse)
async def get_exercise(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Get exercise details with rubric and submissions."""
    classroom = await get_classroom_or_404(session, classroom_id)

    if current_user.role == UserRole.STUDENT:
        await check_classroom_access(session, classroom_id, current_user.id)
    else:
        await check_teacher_access(session, classroom_id, current_user.id)

    exercise = await session.get(Exercise, exercise_id)
    if not exercise or exercise.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Exercise not found")

    # Students can only see published exercises
    if current_user.role == UserRole.STUDENT and exercise.status != ExerciseStatus.PUBLISHED:
        raise HTTPException(status_code=404, detail="Exercise not found")

    # Get rubric
    rubric = None
    if exercise.rubric:
        rubric = ExerciseRubricResponse(
            **exercise.rubric.__dict__,
            criteria=eval(exercise.rubric.criteria) if isinstance(exercise.rubric.criteria, str) else exercise.rubric.criteria
        )

    # Get submissions (for teachers)
    submissions = []
    if current_user.role != UserRole.STUDENT:
        subs_result = await session.execute(
            select(Submission)
            .options(selectinload(Submission.student), selectinload(Submission.grades))
            .where(Submission.exercise_id == exercise_id)
            .order_by(Submission.submitted_at.desc())
        )
        subs = subs_result.scalars().all()
        submissions = [
            SubmissionResponse(
                **s.__dict__,
                student_username=s.student.username,
                grader_username=(await session.get(User, s.graded_by)).username if s.graded_by else None,
            )
            for s in subs
        ]

    return ExerciseDetailResponse(
        **exercise.__dict__,
        rubric=rubric,
        submissions=submissions,
    )


@router.patch("/{classroom_id}/exercises/{exercise_id}", response_model=ExerciseResponse)
async def update_exercise(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    exercise_data: ExerciseUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Update exercise (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    exercise = await session.get(Exercise, exercise_id)
    if not exercise or exercise.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Exercise not found")

    update_data = exercise_data.model_dump(exclude_unset=True)

    # Handle status change to PUBLISHED
    if "status" in update_data and update_data["status"] == ExerciseStatus.PUBLISHED:
        if exercise.status != ExerciseStatus.PUBLISHED:
            exercise.published_at = datetime.utcnow()

    for field, value in update_data.items():
        setattr(exercise, field, value)

    await session.commit()
    await session.refresh(exercise)

    return ExerciseResponse(**exercise.__dict__, submission_count=0)


@router.delete("/{classroom_id}/exercises/{exercise_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_exercise(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Delete exercise (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    exercise = await session.get(Exercise, exercise_id)
    if not exercise or exercise.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Exercise not found")

    await session.delete(exercise)
    await session.commit()


# ============================================================
# Rubric Management
# ============================================================

@router.post("/{classroom_id}/exercises/{exercise_id}/rubric", response_model=ExerciseRubricResponse)
async def create_or_update_rubric(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    rubric_data: ExerciseRubricCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Create or update exercise rubric (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    exercise = await session.get(Exercise, exercise_id)
    if not exercise or exercise.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Exercise not found")

    import json
    if exercise.rubric:
        exercise.rubric.criteria = json.dumps(rubric_data.criteria)
        rubric = exercise.rubric
    else:
        rubric = ExerciseRubric(
            exercise_id=exercise_id,
            criteria=json.dumps(rubric_data.criteria),
        )
        session.add(rubric)

    await session.commit()
    await session.refresh(rubric)

    return ExerciseRubricResponse(
        **rubric.__dict__,
        criteria=rubric_data.criteria,
    )


@router.get("/{classroom_id}/exercises/{exercise_id}/rubric", response_model=ExerciseRubricResponse)
async def get_rubric(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Get exercise rubric."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_classroom_access(session, classroom_id, current_user.id)

    exercise = await session.get(Exercise, exercise_id)
    if not exercise or exercise.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Exercise not found")

    if not exercise.rubric:
        raise HTTPException(status_code=404, detail="Rubric not found")

    import json
    return ExerciseRubricResponse(
        **exercise.rubric.__dict__,
        criteria=json.loads(exercise.rubric.criteria) if isinstance(exercise.rubric.criteria, str) else exercise.rubric.criteria
    )


# ============================================================
# Submission Management
# ============================================================

@router.post("/{classroom_id}/exercises/{exercise_id}/submissions", response_model=SubmissionResponse, status_code=status.HTTP_201_CREATED)
async def create_submission(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    submission_data: SubmissionCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Create or update submission (student only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_classroom_access(session, classroom_id, current_user.id)

    exercise = await session.get(Exercise, exercise_id)
    if not exercise or exercise.classroom_id != classroom_id:
        raise HTTPException(status_code=404, detail="Exercise not found")

    if exercise.status != ExerciseStatus.PUBLISHED:
        raise HTTPException(status_code=400, detail="Exercise not published")

    # Check if already submitted
    existing = await Submission.get_by_exercise_and_student(session, exercise_id, current_user.id)
    if existing:
        # Update existing
        update_data = submission_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(existing, field, value)
        existing.submitted_at = datetime.utcnow()
        existing.status = SubmissionStatus.SUBMITTED
        await session.commit()
        await session.refresh(existing)
        return SubmissionResponse(**existing.__dict__, student_username=current_user.username)

    # Check late submission
    is_late = False
    if exercise.due_date and datetime.utcnow() > exercise.due_date:
        if not exercise.allow_late_submission:
            raise HTTPException(status_code=400, detail="Late submissions not allowed")
        is_late = True

    # Validate group submission
    if submission_data.group_id:
        if not exercise.allow_group_submission:
            raise HTTPException(status_code=400, detail="Group submissions not allowed")
        member_result = await session.execute(
            select(ClassroomGroupMember).where(
                ClassroomGroupMember.group_id == submission_data.group_id,
                ClassroomGroupMember.user_id == current_user.id
            )
        )
        if not member_result.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Not a member of this group")

    submission = Submission(
        exercise_id=exercise_id,
        student_id=current_user.id,
        **submission_data.model_dump(),
        status=SubmissionStatus.SUBMITTED,
        submitted_at=datetime.utcnow(),
        is_late=is_late,
    )
    session.add(submission)
    await session.commit()
    await session.refresh(submission)

    return SubmissionResponse(**submission.__dict__, student_username=current_user.username)


@router.get("/{classroom_id}/exercises/{exercise_id}/submissions", response_model=List[SubmissionResponse])
async def list_submissions(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    status: Optional[SubmissionStatus] = None,
):
    """List submissions for exercise."""
    classroom = await get_classroom_or_404(session, classroom_id)

    if current_user.role == UserRole.STUDENT:
        await check_classroom_access(session, classroom_id, current_user.id)
        # Students only see their own submissions
        query = select(Submission).where(
            Submission.exercise_id == exercise_id,
            Submission.student_id == current_user.id
        )
    else:
        await check_teacher_access(session, classroom_id, current_user.id)
        query = select(Submission)
        if status:
            query = query.where(Submission.status == status)

    query = query.where(Submission.exercise_id == exercise_id).order_by(Submission.submitted_at.desc())
    result = await session.execute(query.options(selectinload(Submission.student)))
    submissions = result.scalars().all()

    return [
        SubmissionResponse(
            **s.__dict__,
            student_username=s.student.username,
            grader_username=(await session.get(User, s.graded_by)).username if s.graded_by else None,
        )
        for s in submissions
    ]


@router.get("/{classroom_id}/exercises/{exercise_id}/submissions/my", response_model=SubmissionDetailResponse)
async def get_my_submission(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Get current user's submission for exercise."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_classroom_access(session, classroom_id, current_user.id)

    submission = await Submission.get_by_exercise_and_student(session, exercise_id, current_user.id)
    if not submission:
        raise HTTPException(status_code=404, detail="No submission found")

    exercise = await session.get(Exercise, exercise_id)
    grades_result = await session.execute(
        select(SubmissionGrade).where(SubmissionGrade.submission_id == submission.id)
    )
    grades = grades_result.scalars().all()

    return SubmissionDetailResponse(
        **submission.__dict__,
        student_username=current_user.username,
        grader_username=(await session.get(User, submission.graded_by)).username if submission.graded_by else None,
        grades=[SubmissionGradeResponse(**g.__dict__) for g in grades],
        exercise=ExerciseResponse(**exercise.__dict__, submission_count=0) if exercise else None,
    )


@router.patch("/{classroom_id}/exercises/{exercise_id}/submissions/{submission_id}", response_model=SubmissionResponse)
async def update_submission(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    submission_id: uuid.UUID,
    submission_data: SubmissionUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Update submission (student for draft, teacher for grading)."""
    classroom = await get_classroom_or_404(session, classroom_id)

    submission = await session.get(Submission, submission_id)
    if not submission or submission.exercise_id != exercise_id:
        raise HTTPException(status_code=404, detail="Submission not found")

    if current_user.role == UserRole.STUDENT:
        await check_classroom_access(session, classroom_id, current_user.id)
        if submission.student_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not your submission")
        if submission.status != SubmissionStatus.DRAFT:
            raise HTTPException(status_code=400, detail="Cannot update submitted work")

        update_data = submission_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(submission, field, value)

        if submission_data.status == SubmissionStatus.SUBMITTED:
            submission.submitted_at = datetime.utcnow()
            exercise = await session.get(Exercise, exercise_id)
            if exercise.due_date and datetime.utcnow() > exercise.due_date:
                submission.is_late = True

    else:
        await check_teacher_access(session, classroom_id, current_user.id)
        update_data = submission_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(submission, field, value)

    await session.commit()
    await session.refresh(submission)

    return SubmissionResponse(
        **submission.__dict__,
        student_username=(await session.get(User, submission.student_id)).username,
        grader_username=(await session.get(User, submission.graded_by)).username if submission.graded_by else None,
    )


@router.post("/{classroom_id}/exercises/{exercise_id}/submissions/{submission_id}/grade", response_model=SubmissionResponse)
async def grade_submission(
    classroom_id: uuid.UUID,
    exercise_id: uuid.UUID,
    submission_id: uuid.UUID,
    grades: List[SubmissionGradeCreate],
    total_points: int,
    feedback: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Grade a submission (teacher only)."""
    classroom = await get_classroom_or_404(session, classroom_id)
    await check_teacher_access(session, classroom_id, current_user.id)

    submission = await session.get(Submission, submission_id)
    if not submission or submission.exercise_id != exercise_id:
        raise HTTPException(status_code=404, detail="Submission not found")

    # Delete existing grades
    existing_grades = await session.execute(
        select(SubmissionGrade).where(SubmissionGrade.submission_id == submission_id)
    )
    for g in existing_grades.scalars().all():
        await session.delete(g)

    # Add new grades
    for grade_data in grades:
        grade = SubmissionGrade(
            submission_id=submission_id,
            **grade_data.model_dump(),
        )
        session.add(grade)

    # Update submission
    submission.total_points = total_points
    submission.graded_at = datetime.utcnow()
    submission.graded_by = current_user.id
    submission.feedback = feedback
    submission.status = SubmissionStatus.GRADED

    await session.commit()
    await session.refresh(submission)

    return SubmissionResponse(
        **submission.__dict__,
        student_username=(await session.get(User, submission.student_id)).username,
        grader_username=current_user.username,
    )


# Register forward references
ClassroomDetailResponse.model_rebuild()
ExerciseDetailResponse.model_rebuild()
SubmissionDetailResponse.model_rebuild()