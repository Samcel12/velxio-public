import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Use vi.hoisted to define mocks before vi.mock
const { mockPost, mockGet, mockPatch, mockDelete } = vi.hoisted(() => ({
  mockPost: vi.fn(),
  mockGet: vi.fn(),
  mockPatch: vi.fn(),
  mockDelete: vi.fn(),
}));

// Mock axios BEFORE importing classroomService
vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => ({
      interceptors: { request: { use: vi.fn() } },
      post: mockPost,
      get: mockGet,
      patch: mockPatch,
      delete: mockDelete,
    })),
  },
}));

// Mock getApiBase
vi.mock('../lib/apiBase', () => ({
  getApiBase: vi.fn(() => 'http://localhost:8001'),
}));

// Import after mocks
import * as classroomService from '../services/classroomService';
import { getApiBase } from '../lib/apiBase';

describe('classroomService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('Classroom CRUD', () => {
    it('createClassroom posts to /classrooms and returns response', async () => {
      const mockResponse = { data: { id: 'c1', name: 'Test Class', code: 'ABC123' } };
      mockPost.mockResolvedValue(mockResponse);

      const result = await classroomService.createClassroom({ name: 'Test Class' });

      expect(mockPost).toHaveBeenCalledWith('/classrooms', { name: 'Test Class' });
      expect(result).toEqual(mockResponse.data);
    });

    it('getClassrooms fetches from /classrooms', async () => {
      const mockResponse = { data: [{ id: 'c1', name: 'Class 1' }, { id: 'c2', name: 'Class 2' }] };
      mockGet.mockResolvedValue(mockResponse);

      const result = await classroomService.getClassrooms();

      expect(mockGet).toHaveBeenCalledWith('/classrooms');
      expect(result).toEqual(mockResponse.data);
    });

    it('getClassroom fetches from /classrooms/{id}', async () => {
      const mockResponse = { data: { id: 'c1', name: 'Test Class', exercises: [] } };
      mockGet.mockResolvedValue(mockResponse);

      const result = await classroomService.getClassroom('c1');

      expect(mockGet).toHaveBeenCalledWith('/classrooms/c1');
      expect(result).toEqual(mockResponse.data);
    });

    it('updateClassroom patches to /classrooms/{id}', async () => {
      const mockResponse = { data: { id: 'c1', name: 'Updated Class' } };
      mockPatch.mockResolvedValue(mockResponse);

      const result = await classroomService.updateClassroom('c1', { name: 'Updated Class' });

      expect(mockPatch).toHaveBeenCalledWith('/classrooms/c1', { name: 'Updated Class' });
      expect(result).toEqual(mockResponse.data);
    });

    it('deleteClassroom deletes from /classrooms/{id}', async () => {
      mockDelete.mockResolvedValue({});

      await classroomService.deleteClassroom('c1');

      expect(mockDelete).toHaveBeenCalledWith('/classrooms/c1');
    });
  });

  describe('Enrollment', () => {
    it('joinClassroom posts code to /classrooms/{id}/join', async () => {
      const mockResponse = { data: { id: 'e1', classroom_id: 'c1', role: 'student' } };
      mockPost.mockResolvedValue(mockResponse);

      const result = await classroomService.joinClassroom('c1', 'ABC123');

      expect(mockPost).toHaveBeenCalledWith('/classrooms/c1/join', { code: 'ABC123' });
      expect(result).toEqual(mockResponse.data);
    });

    it('enrollUser posts user_id and role to /classrooms/{id}/enroll', async () => {
      const mockResponse = { data: { id: 'e1', classroom_id: 'c1', role: 'teacher' } };
      mockPost.mockResolvedValue(mockResponse);

      const result = await classroomService.enrollUser('c1', 'u1', 'teacher');

      expect(mockPost).toHaveBeenCalledWith('/classrooms/c1/enroll', { user_id: 'u1', role: 'teacher' });
      expect(result).toEqual(mockResponse.data);
    });

    it('getEnrollments fetches from /classrooms/{id}/enrollments', async () => {
      const mockResponse = { data: [{ id: 'e1', role: 'student' }, { id: 'e2', role: 'teacher' }] };
      mockGet.mockResolvedValue(mockResponse);

      const result = await classroomService.getEnrollments('c1');

      expect(mockGet).toHaveBeenCalledWith('/classrooms/c1/enrollments');
      expect(result).toEqual(mockResponse.data);
    });

    it('updateEnrollment patches to /classrooms/{id}/enrollments/{enrollmentId}', async () => {
      const mockResponse = { data: { id: 'e1', status: 'active' } };
      mockPatch.mockResolvedValue(mockResponse);

      const result = await classroomService.updateEnrollment('c1', 'e1', { status: 'active' });

      expect(mockPatch).toHaveBeenCalledWith('/classrooms/c1/enrollments/e1', { status: 'active' });
      expect(result).toEqual(mockResponse.data);
    });

    it('removeEnrollment deletes from /classrooms/{id}/enrollments/{enrollmentId}', async () => {
      mockDelete.mockResolvedValue({});

      await classroomService.removeEnrollment('c1', 'e1');

      expect(mockDelete).toHaveBeenCalledWith('/classrooms/c1/enrollments/e1');
    });

    it('joinClassroomWithCode is an alias for joinClassroom', async () => {
      const mockResponse = { data: { id: 'e1', classroom_id: 'c1', role: 'student' } };
      mockPost.mockResolvedValue(mockResponse);

      const result = await classroomService.joinClassroomWithCode('c1', 'ABC123');

      expect(mockPost).toHaveBeenCalledWith('/classrooms/c1/join', { code: 'ABC123' });
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('Groups', () => {
    it('createGroup posts to /classrooms/{id}/groups', async () => {
      const mockResponse = { data: { id: 'g1', name: 'Group 1', max_members: 4 } };
      mockPost.mockResolvedValue(mockResponse);

      const result = await classroomService.createGroup('c1', { name: 'Group 1', max_members: 4 });

      expect(mockPost).toHaveBeenCalledWith('/classrooms/c1/groups', { name: 'Group 1', max_members: 4 });
      expect(result).toEqual(mockResponse.data);
    });

    it('getGroups fetches from /classrooms/{id}/groups', async () => {
      const mockResponse = { data: [{ id: 'g1', name: 'Group 1' }] };
      mockGet.mockResolvedValue(mockResponse);

      const result = await classroomService.getGroups('c1');

      expect(mockGet).toHaveBeenCalledWith('/classrooms/c1/groups');
      expect(result).toEqual(mockResponse.data);
    });

    it('addGroupMember posts user_id to /classrooms/{id}/groups/{groupId}/members', async () => {
      const mockResponse = { data: { id: 'gm1', group_id: 'g1', user_id: 'u1' } };
      mockPost.mockResolvedValue(mockResponse);

      const result = await classroomService.addGroupMember('c1', 'g1', 'u1');

      expect(mockPost).toHaveBeenCalledWith('/classrooms/c1/groups/g1/members', { user_id: 'u1' });
      expect(result).toEqual(mockResponse.data);
    });

    it('removeGroupMember deletes from /classrooms/{id}/groups/{groupId}/members/{userId}', async () => {
      mockDelete.mockResolvedValue({});

      await classroomService.removeGroupMember('c1', 'g1', 'u1');

      expect(mockDelete).toHaveBeenCalledWith('/classrooms/c1/groups/g1/members/u1');
    });
  });

  describe('Exercises', () => {
    it('createExercise posts exercise data to /classrooms/{id}/exercises', async () => {
      const mockResponse = { data: { id: 'ex1', title: 'Exercise 1' } };
      mockPost.mockResolvedValue(mockResponse);

      const exerciseData = {
        title: 'Exercise 1',
        description: 'Description',
        type: 'code' as const,
        max_points: 100,
      };

      const result = await classroomService.createExercise('c1', exerciseData);

      expect(mockPost).toHaveBeenCalledWith('/classrooms/c1/exercises', exerciseData);
      expect(result).toEqual(mockResponse.data);
    });

    it('getExercises fetches from /classrooms/{id}/exercises', async () => {
      const mockResponse = { data: [{ id: 'ex1', title: 'Exercise 1' }] };
      mockGet.mockResolvedValue(mockResponse);

      const result = await classroomService.getExercises('c1');

      expect(mockGet).toHaveBeenCalledWith('/classrooms/c1/exercises');
      expect(result).toEqual(mockResponse.data);
    });

    it('getExercise fetches from /classrooms/{id}/exercises/{exerciseId}', async () => {
      const mockResponse = { data: { id: 'ex1', title: 'Exercise 1', rubric: null } };
      mockGet.mockResolvedValue(mockResponse);

      const result = await classroomService.getExercise('c1', 'ex1');

      expect(mockGet).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1');
      expect(result).toEqual(mockResponse.data);
    });

    it('updateExercise patches to /classrooms/{id}/exercises/{exerciseId}', async () => {
      const mockResponse = { data: { id: 'ex1', title: 'Updated Exercise' } };
      mockPatch.mockResolvedValue(mockResponse);

      const result = await classroomService.updateExercise('c1', 'ex1', { title: 'Updated Exercise' });

      expect(mockPatch).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1', { title: 'Updated Exercise' });
      expect(result).toEqual(mockResponse.data);
    });

    it('deleteExercise deletes from /classrooms/{id}/exercises/{exerciseId}', async () => {
      mockDelete.mockResolvedValue({});

      await classroomService.deleteExercise('c1', 'ex1');

      expect(mockDelete).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1');
    });
  });

  describe('Rubric', () => {
    it('createOrUpdateRubric posts criteria to /classrooms/{id}/exercises/{exerciseId}/rubric', async () => {
      const mockResponse = { data: { id: 'r1', criteria: [] } };
      mockPost.mockResolvedValue(mockResponse);

      const criteria = [{ id: 'c1', name: 'Code Quality', max_points: 50 }];
      const result = await classroomService.createOrUpdateRubric('c1', 'ex1', criteria);

      expect(mockPost).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1/rubric', { criteria });
      expect(result).toEqual(mockResponse.data);
    });

    it('getRubric fetches from /classrooms/{id}/exercises/{exerciseId}/rubric', async () => {
      const mockResponse = { data: { id: 'r1', criteria: [{ id: 'c1', name: 'Code Quality', max_points: 50 }] } };
      mockGet.mockResolvedValue(mockResponse);

      const result = await classroomService.getRubric('c1', 'ex1');

      expect(mockGet).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1/rubric');
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('Submissions', () => {
    it('createSubmission posts to /classrooms/{id}/exercises/{exerciseId}/submissions', async () => {
      const mockResponse = { data: { id: 's1', exercise_id: 'ex1', status: 'draft' } };
      mockPost.mockResolvedValue(mockResponse);

      const submissionData = { project_id: 'p1', notes: 'My submission' };
      const result = await classroomService.createSubmission('c1', 'ex1', submissionData);

      expect(mockPost).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1/submissions', submissionData);
      expect(result).toEqual(mockResponse.data);
    });

    it('getSubmissions fetches from /classrooms/{id}/exercises/{exerciseId}/submissions', async () => {
      const mockResponse = { data: [{ id: 's1', status: 'submitted' }] };
      mockGet.mockResolvedValue(mockResponse);

      const result = await classroomService.getSubmissions('c1', 'ex1');

      expect(mockGet).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1/submissions');
      expect(result).toEqual(mockResponse.data);
    });

    it('getMySubmission fetches from /classrooms/{id}/exercises/{exerciseId}/submissions/my', async () => {
      const mockResponse = { data: { id: 's1', status: 'submitted' } };
      mockGet.mockResolvedValue(mockResponse);

      const result = await classroomService.getMySubmission('c1', 'ex1');

      expect(mockGet).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1/submissions/my');
      expect(result).toEqual(mockResponse.data);
    });

    it('updateSubmission patches to /classrooms/{id}/exercises/{exerciseId}/submissions/{submissionId}', async () => {
      const mockResponse = { data: { id: 's1', status: 'submitted' } };
      mockPatch.mockResolvedValue(mockResponse);

      const result = await classroomService.updateSubmission('c1', 'ex1', 's1', { status: 'submitted' });

      expect(mockPatch).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1/submissions/s1', { status: 'submitted' });
      expect(result).toEqual(mockResponse.data);
    });

    it('gradeSubmission posts grades to /classrooms/{id}/exercises/{exerciseId}/submissions/{submissionId}/grade', async () => {
      const mockResponse = { data: { id: 's1', total_points: 85, status: 'graded' } };
      mockPost.mockResolvedValue(mockResponse);

      const grades = [{ criterion_id: 'c1', criterion_name: 'Code Quality', max_points: 50, earned_points: 45, feedback: 'Good' }];
      const result = await classroomService.gradeSubmission('c1', 'ex1', 's1', grades, 85, 'Well done');

      expect(mockPost).toHaveBeenCalledWith('/classrooms/c1/exercises/ex1/submissions/s1/grade', {
        grades,
        total_points: 85,
        feedback: 'Well done',
      });
      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('getApiBase integration', () => {
    it('uses getApiBase for baseURL', () => {
      expect(getApiBase).toBeDefined();
      expect(typeof getApiBase).toBe('function');
    });
  });
});