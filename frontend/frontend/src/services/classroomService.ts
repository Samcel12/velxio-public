import axios from 'axios';
import { getApiBase } from '../lib/apiBase';

// baseURL is resolved on every request so a host (e.g. the Tauri desktop
// shell) can swap the backend port at runtime.
const api = axios.create({ withCredentials: true });
api.interceptors.request.use((config) => {
  config.baseURL = getApiBase();
  return config;
});
import type {
  ClassroomResponse,
  ClassroomDetailResponse,
  ClassroomCreate,
  ClassroomUpdate,
  ClassroomEnrollmentResponse,
  ClassroomEnrollmentCreate,
  ClassroomEnrollmentUpdate,
  ClassroomJoinRequest,
  ClassroomGroupResponse,
  ClassroomGroupCreate,
  ClassroomGroupUpdate,
  ClassroomGroupMemberResponse,
  ExerciseResponse,
  ExerciseDetailResponse,
  ExerciseCreate,
  ExerciseUpdate,
  ExerciseRubricCreate,
  ExerciseRubricResponse,
  SubmissionResponse,
  SubmissionDetailResponse,
  SubmissionCreate,
  SubmissionUpdate,
  SubmissionGradeCreate,
  SubmissionGradeResponse,
} from '../types/classroom';

/**
 * Classroom API service
 * Maps to backend routes at /api/classrooms
 */

// Classroom CRUD
export async function createClassroom(data: ClassroomCreate): Promise<ClassroomResponse> {
  const { data: result } = await api.post<ClassroomResponse>('/classrooms', data);
  return result;
}

export async function getClassrooms(): Promise<ClassroomResponse[]> {
  const { data } = await api.get<ClassroomResponse[]>('/classrooms');
  return data;
}

export async function getClassroom(id: string): Promise<ClassroomDetailResponse> {
  const { data } = await api.get<ClassroomDetailResponse>(`/classrooms/${id}`);
  return data;
}

export async function updateClassroom(id: string, data: ClassroomUpdate): Promise<ClassroomResponse> {
  const { data: result } = await api.patch<ClassroomResponse>(`/classrooms/${id}`, data);
  return result;
}

export async function deleteClassroom(id: string): Promise<void> {
  await api.delete(`/classrooms/${id}`);
}

// Enrollment
export async function joinClassroom(classroomId: string, code: string): Promise<ClassroomEnrollmentResponse> {
  const { data } = await api.post<ClassroomEnrollmentResponse>(`/classrooms/${classroomId}/join`, { code });
  return data;
}

export async function enrollUser(classroomId: string, userId: string, role: 'teacher' | 'student' | 'ta'): Promise<ClassroomEnrollmentResponse> {
  const { data } = await api.post<ClassroomEnrollmentResponse>(`/classrooms/${classroomId}/enroll`, { user_id: userId, role });
  return data;
}

export async function getEnrollments(classroomId: string): Promise<ClassroomEnrollmentResponse[]> {
  const { data } = await api.get<ClassroomEnrollmentResponse[]>(`/classrooms/${classroomId}/enrollments`);
  return data;
}

export async function updateEnrollment(classroomId: string, enrollmentId: string, data: ClassroomEnrollmentUpdate): Promise<ClassroomEnrollmentResponse> {
  const { data: result } = await api.patch<ClassroomEnrollmentResponse>(`/classrooms/${classroomId}/enrollments/${enrollmentId}`, data);
  return result;
}

export async function removeEnrollment(classroomId: string, enrollmentId: string): Promise<void> {
  await api.delete(`/classrooms/${classroomId}/enrollments/${enrollmentId}`);
}

export async function joinClassroomWithCode(classroomId: string, code: string): Promise<ClassroomEnrollmentResponse> {
  const { data } = await api.post<ClassroomEnrollmentResponse>(`/classrooms/${classroomId}/join`, { code });
  return data;
}

// Groups
export async function createGroup(classroomId: string, data: { name: string; description?: string; max_members: number }): Promise<ClassroomGroupResponse> {
  const { data: result } = await api.post<ClassroomGroupResponse>(`/classrooms/${classroomId}/groups`, data);
  return result;
}

export async function getGroups(classroomId: string): Promise<ClassroomGroupResponse[]> {
  const { data } = await api.get<ClassroomGroupResponse[]>(`/classrooms/${classroomId}/groups`);
  return data;
}

export async function addGroupMember(classroomId: string, groupId: string, userId: string): Promise<ClassroomGroupMemberResponse> {
  const { data } = await api.post<ClassroomGroupMemberResponse>(`/classrooms/${classroomId}/groups/${groupId}/members`, { user_id: userId });
  return data;
}

export async function removeGroupMember(classroomId: string, groupId: string, userId: string): Promise<void> {
  await api.delete(`/classrooms/${classroomId}/groups/${groupId}/members/${userId}`);
}

// Exercises
export async function createExercise(classroomId: string, data: { title: string; description?: string; instructions?: string; type: 'code' | 'circuit' | 'hybrid' | 'quiz'; max_points?: number; allow_group_submission?: boolean; max_group_size?: number; due_date?: string; available_from?: string; available_until?: string; allow_late_submission?: boolean; late_penalty_percent?: number; starter_project_id?: string }): Promise<any> {
  const { data: result } = await api.post<any>(`/classrooms/${classroomId}/exercises`, data);
  return result;
}

export async function getExercises(classroomId: string): Promise<any[]> {
  const { data } = await api.get<any[]>(`/classrooms/${classroomId}/exercises`);
  return data;
}

export async function getExercise(classroomId: string, exerciseId: string): Promise<any> {
  const { data } = await api.get<any>(`/classrooms/${classroomId}/exercises/${exerciseId}`);
  return data;
}

export async function updateExercise(classroomId: string, exerciseId: string, data: any): Promise<any> {
  const { data: result } = await api.patch<any>(`/classrooms/${classroomId}/exercises/${exerciseId}`, data);
  return result;
}

export async function deleteExercise(classroomId: string, exerciseId: string): Promise<void> {
  await api.delete(`/classrooms/${classroomId}/exercises/${exerciseId}`);
}

// Rubric
export async function createOrUpdateRubric(classroomId: string, exerciseId: string, criteria: any[]): Promise<any> {
  const { data } = await api.post<any>(`/classrooms/${classroomId}/exercises/${exerciseId}/rubric`, { criteria });
  return data;
}

export async function getRubric(classroomId: string, exerciseId: string): Promise<any> {
  const { data } = await api.get<any>(`/classrooms/${classroomId}/exercises/${exerciseId}/rubric`);
  return data;
}

// Exercise Group Assignments
export async function assignExerciseToGroup(classroomId: string, exerciseId: string, groupId: string): Promise<any> {
  const { data } = await api.post<any>(`/classrooms/${classroomId}/exercises/${exerciseId}/groups`, { group_id: groupId });
  return data;
}

export async function getExerciseGroups(classroomId: string, exerciseId: string): Promise<any[]> {
  const { data } = await api.get<any[]>(`/classrooms/${classroomId}/exercises/${exerciseId}/groups`);
  return data;
}

export async function unassignExerciseFromGroup(classroomId: string, exerciseId: string, groupId: string): Promise<void> {
  await api.delete(`/classrooms/${classroomId}/exercises/${exerciseId}/groups/${groupId}`);
}

// Submissions
export async function createSubmission(classroomId: string, exerciseId: string, submissionData: { project_id?: string; group_id?: string; notes?: string; code_files?: string; circuit_data?: string }): Promise<any> {
  const { data } = await api.post<any>(`/classrooms/${classroomId}/exercises/${exerciseId}/submissions`, submissionData);
  return data;
}

export async function getSubmissions(classroomId: string, exerciseId: string): Promise<any[]> {
  const { data } = await api.get<any[]>(`/classrooms/${classroomId}/exercises/${exerciseId}/submissions`);
  return data;
}

export async function getMySubmission(classroomId: string, exerciseId: string): Promise<any> {
  const { data } = await api.get<any>(`/classrooms/${classroomId}/exercises/${exerciseId}/submissions/my`);
  return data;
}

export async function updateSubmission(classroomId: string, exerciseId: string, submissionId: string, data: any): Promise<any> {
  const { data: result } = await api.patch<any>(`/classrooms/${classroomId}/exercises/${exerciseId}/submissions/${submissionId}`, data);
  return result;
}

export async function gradeSubmission(classroomId: string, exerciseId: string, submissionId: string, grades: any[], total_points: number, feedback?: string): Promise<any> {
  const { data } = await api.post<any>(`/classrooms/${classroomId}/exercises/${exerciseId}/submissions/${submissionId}/grade`, { grades, total_points, feedback });
  return data;
}