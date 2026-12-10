/**
 * Classroom types for Velxio Classroom feature.
 * Mirrors backend Pydantic schemas.
 */

export type ClassroomRole = 'teacher' | 'student' | 'ta';
export type EnrollmentStatus = 'pending' | 'active' | 'removed' | 'dropped';
export type ExerciseType = 'code' | 'circuit' | 'hybrid' | 'quiz';
export type ExerciseStatus = 'draft' | 'published' | 'archived';
export type SubmissionStatus = 'draft' | 'submitted' | 'late' | 'graded' | 'returned';

export interface ClassroomBase {
  name: string;
  description?: string;
  subject?: string;
  semester?: string;
  start_date?: string;
  end_date?: string;
}

export interface ClassroomCreate extends ClassroomBase {}

export interface ClassroomUpdate {
  name?: string;
  description?: string;
  subject?: string;
  semester?: string;
  start_date?: string;
  end_date?: string;
  is_active?: boolean;
}

export interface ClassroomResponse extends ClassroomBase {
  id: string;
  code: string;
  owner_id: string;
  owner_username: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  enrollment_count: number;
  exercise_count: number;
}

export interface ClassroomDetailResponse extends ClassroomResponse {
  enrollments: ClassroomEnrollmentResponse[];
  exercises: ExerciseResponse[];
  groups: ClassroomGroupResponse[];
}

export interface ClassroomEnrollmentCreate {
  user_id: string;
  role?: 'teacher' | 'student' | 'ta';
}

export interface ClassroomEnrollmentUpdate {
  role?: 'teacher' | 'student' | 'ta';
  status?: 'pending' | 'active' | 'removed' | 'dropped';
}

export interface ClassroomEnrollmentResponse {
  id: string;
  classroom_id: string;
  user_id: string;
  user_username: string;
  user_email: string;
  role: 'teacher' | 'student' | 'ta';
  status: 'pending' | 'active' | 'removed' | 'dropped';
  enrolled_at?: string;
  created_at: string;
}

export interface ClassroomJoinRequest {
  code: string;
}

export interface ClassroomGroupCreate {
  name: string;
  description?: string;
  max_members: number;
}

export interface ClassroomGroupUpdate {
  name?: string;
  description?: string;
  max_members?: number;
}

export interface ClassroomGroupResponse {
  id: string;
  classroom_id: string;
  name: string;
  description?: string;
  max_members: number;
  member_count: number;
  created_at: string;
  updated_at: string;
}

export interface ClassroomGroupMemberResponse {
  id: string;
  group_id: string;
  user_id: string;
  user_username: string;
  user_email: string;
  joined_at: string;
}

export type ExerciseType = 'code' | 'circuit' | 'hybrid' | 'quiz';
export type ExerciseStatus = 'draft' | 'published' | 'archived';

export interface ExerciseBase {
  title: string;
  description?: string;
  instructions?: string;
  type: ExerciseType;
  max_points: number;
  allow_group_submission: boolean;
  max_group_size: number;
  due_date?: string;
  available_from?: string;
  available_until?: string;
  allow_late_submission: boolean;
  late_penalty_percent: number;
  starter_project_id?: string;
}

export interface ExerciseCreate extends ExerciseBase {}

export interface ExerciseUpdate {
  title?: string;
  description?: string;
  instructions?: string;
  type?: 'code' | 'circuit' | 'hybrid' | 'quiz';
  status?: 'draft' | 'published' | 'archived';
  max_points?: number;
  allow_group_submission?: boolean;
  max_group_size?: number;
  due_date?: string;
  available_from?: string;
  available_until?: string;
  allow_late_submission?: boolean;
  late_penalty_percent?: number;
  starter_project_id?: string;
}

export interface ExerciseRubricCreate {
  criteria: Array<{ id: string; name: string; description?: string; max_points: number }>;
}

export interface ExerciseRubricResponse {
  id: string;
  exercise_id: string;
  criteria: Array<{ id: string; name: string; description?: string; max_points: number }>;
  created_at: string;
  updated_at: string;
}

export interface ExerciseResponse extends ExerciseBase {
  id: string;
  classroom_id: string;
  status: ExerciseStatus;
  published_at?: string;
  created_at: string;
  updated_at: string;
  submission_count: number;
  starter_project_id?: string;
}

export interface ExerciseDetailResponse extends ExerciseResponse {
  rubric?: ExerciseRubricResponse;
  submissions: SubmissionResponse[];
}

export type SubmissionStatus = 'draft' | 'submitted' | 'late' | 'graded' | 'returned';

export interface SubmissionBase {
  notes?: string;
  code_files?: string;
  circuit_data?: string;
}

export interface SubmissionCreate extends SubmissionBase {
  project_id?: string;
  group_id?: string;
}

export interface SubmissionUpdate extends SubmissionBase {
  status?: 'draft' | 'submitted' | 'late' | 'graded' | 'returned';
}

export interface SubmissionGradeCreate {
  criterion_id: string;
  criterion_name: string;
  max_points: number;
  earned_points: number;
  feedback?: string;
}

export interface SubmissionGradeResponse {
  id: string;
  submission_id: string;
  criterion_id: string;
  criterion_name: string;
  max_points: number;
  earned_points: number;
  feedback?: string;
  created_at: string;
  updated_at: string;
}

export interface SubmissionResponse extends SubmissionBase {
  id: string;
  exercise_id: string;
  student_id: string;
  student_username: string;
  group_id?: string;
  project_id?: string;
  status: SubmissionStatus;
  total_points?: number;
  graded_at?: string;
  graded_by?: string;
  grader_username?: string;
  feedback?: string;
  is_late: boolean;
  late_penalty_applied: number;
  submitted_at?: string;
  created_at: string;
  updated_at: string;
  grades: SubmissionGradeResponse[];
}

export interface SubmissionDetailResponse extends SubmissionResponse {
  exercise?: ExerciseResponse;
  student?: { id: string; username: string; email: string; role: string };
  project?: { id: string; name: string; description?: string };
}