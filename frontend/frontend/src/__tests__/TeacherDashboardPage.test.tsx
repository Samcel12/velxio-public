import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { TeacherDashboardPage } from '../pages/TeacherDashboardPage';
import * as classroomService from '../services/classroomService';

// Mock dependencies
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({}),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        'teacher.dashboard': 'Teacher Dashboard',
        'teacher.joinClassroom': 'Join Classroom',
        'teacher.createClassroom': 'Create Classroom',
        'teacher.logout': 'Logout',
        'teacher.loadError': 'Failed to load classrooms',
        'teacher.createError': 'Failed to create classroom',
        'teacher.deleteError': 'Failed to delete classroom',
        'teacher.deleteConfirm': 'Are you sure you want to delete this classroom?',
        'teacher.joinPrompt': 'Enter classroom code:',
        'teacher.noClassrooms': 'No classrooms yet',
        'teacher.noClassroomsDesc': 'Create your first classroom to get started',
        'teacher.createFirstClassroom': 'Create First Classroom',
        'teacher.code': 'Code',
        'teacher.students': 'Students',
        'teacher.exercises': 'Exercises',
        'teacher.open': 'Open',
        'teacher.delete': 'Delete',
        'teacher.back': 'Back',
        'teacher.tabs.overview': 'Overview',
        'teacher.tabs.students': 'Students',
        'teacher.tabs.exercises': 'Exercises',
        'teacher.tabs.groups': 'Groups',
        'teacher.tabs.settings': 'Settings',
        'teacher.stats.students': 'Students',
        'teacher.stats.exercises': 'Exercises',
        'teacher.stats.groups': 'Groups',
        'teacher.stats.pending': 'Pending',
        'teacher.recentExercises': 'Recent Exercises',
        'teacher.noExercises': 'No exercises yet',
        'teacher.student.name': 'Name',
        'teacher.student.email': 'Email',
        'teacher.student.role': 'Role',
        'teacher.student.status': 'Status',
        'teacher.student.joined': 'Joined',
        'teacher.student.actions': 'Actions',
        'teacher.role.student': 'Student',
        'teacher.role.ta': 'TA',
        'teacher.role.teacher': 'Teacher',
        'teacher.enrollmentStatus.active': 'Active',
        'teacher.enrollmentStatus.pending': 'Pending',
        'teacher.enrollmentStatus.removed': 'Removed',
        'teacher.enrollmentStatus.dropped': 'Dropped',
        'teacher.remove': 'Remove',
        'teacher.createExercise': 'Create Exercise',
        'teacher.exercise.title': 'Title',
        'teacher.exercise.type': 'Type',
        'teacher.exercise.status': 'Status',
        'teacher.exercise.dueDate': 'Due Date',
        'teacher.exercise.submissions': 'Submissions',
        'teacher.exercise.actions': 'Actions',
        'teacher.edit': 'Edit',
        'teacher.createGroup': 'Create Group',
        'teacher.groups': 'Groups',
        'teacher.noDescription': 'No description',
        'teacher.members': 'Members',
        'teacher.manage': 'Manage',
        'teacher.settings': 'Settings',
        'teacher.settings.name': 'Name',
        'teacher.settings.description': 'Description',
        'teacher.settings.subject': 'Subject',
        'teacher.settings.semester': 'Semester',
        'teacher.settings.code': 'Code',
        'teacher.settings.dangerZone': 'Danger Zone',
        'teacher.deleteClassroom': 'Delete Classroom',
        'teacher.name': 'Name',
        'teacher.namePlaceholder': 'Enter classroom name',
        'teacher.description': 'Description',
        'teacher.descriptionPlaceholder': 'Enter description',
        'teacher.subject': 'Subject',
        'teacher.subjectPlaceholder': 'Enter subject',
        'teacher.semester': 'Semester',
        'teacher.semesterPlaceholder': 'Enter semester',
        'common.cancel': 'Cancel',
        'teacher.create': 'Create',
        'teacher.unauthorized': 'Unauthorized',
        'teacher.unauthorizedDesc': 'You must be a teacher to access this page',
      };
      return translations[key] || key;
    },
  }),
}));

vi.mock('../components/layout/CollaborationStatus', () => ({
  CollaborationIndicator: () => <div data-testid="collaboration-indicator" />,
}));

// Mock Zustand store
const { mockAuthState, mockLogout } = vi.hoisted(() => ({
  mockAuthState: {
    user: {
      id: 'user-1',
      email: 'teacher@example.com',
      username: 'teacher',
      role: 'teacher',
      avatar_url: null,
      is_active: true,
      is_verified: true,
      created_at: '2024-01-01T00:00:00Z',
    },
    logout: vi.fn(),
    accessToken: 'token',
    refreshToken: 'refresh',
    isAuthenticated: true,
    isLoading: false,
    error: null,
    setAuth: vi.fn(),
    clearAuth: vi.fn(),
    setLoading: vi.fn(),
    setError: vi.fn(),
    register: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    checkAuth: vi.fn(),
    refreshAccessToken: vi.fn(),
  },
  mockLogout: vi.fn(),
}));

vi.mock('../store/useAuthStore', () => ({
  useAuthStore: vi.fn(() => mockAuthState),
}));

vi.mock('../services/classroomService');

const mockClassrooms = [
  {
    id: 'c1',
    name: 'Classroom 1',
    code: 'ABC123',
    description: 'First classroom',
    owner_id: 'user-1',
    owner_username: 'teacher',
    is_active: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    enrollment_count: 25,
    exercise_count: 5,
  },
  {
    id: 'c2',
    name: 'Classroom 2',
    code: 'DEF456',
    description: 'Second classroom',
    owner_id: 'user-1',
    owner_username: 'teacher',
    is_active: true,
    created_at: '2024-01-02T00:00:00Z',
    updated_at: '2024-01-02T00:00:00Z',
    enrollment_count: 15,
    exercise_count: 3,
  },
];

const mockClassroomDetail = {
  ...mockClassrooms[0],
  enrollments: [
    { id: 'e1', classroom_id: 'c1', user_id: 'u1', user_username: 'student1', user_email: 'student1@example.com', role: 'student', status: 'active', enrolled_at: '2024-01-01T00:00:00Z', created_at: '2024-01-01T00:00:00Z' },
    { id: 'e2', classroom_id: 'c1', user_id: 'u2', user_username: 'student2', user_email: 'student2@example.com', role: 'student', status: 'active', enrolled_at: '2024-01-01T00:00:00Z', created_at: '2024-01-01T00:00:00Z' },
    { id: 'e3', classroom_id: 'c1', user_id: 'u3', user_username: 'ta1', user_email: 'ta@example.com', role: 'ta', status: 'pending', enrolled_at: '2024-01-02T00:00:00Z', created_at: '2024-01-02T00:00:00Z' },
  ],
  exercises: [
    { id: 'ex1', title: 'Exercise 1', type: 'code', status: 'published', due_date: '2024-12-31', submission_count: 10 },
    { id: 'ex2', title: 'Exercise 2', type: 'circuit', status: 'draft', due_date: '2024-11-30', submission_count: 0 },
  ],
  groups: [
    { id: 'g1', name: 'Group 1', description: 'First group', max_members: 4, member_count: 2, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  ],
  subject: 'Computer Science',
  semester: 'Fall 2024',
};

describe('TeacherDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockAuthState.user = {
      id: 'user-1',
      email: 'teacher@example.com',
      username: 'teacher',
      role: 'teacher',
      avatar_url: null,
      is_active: true,
      is_verified: true,
      created_at: '2024-01-01T00:00:00Z',
    };
    mockAuthState.logout = mockLogout;

    (classroomService.getClassrooms as any).mockResolvedValue(mockClassrooms);
    (classroomService.getClassroom as any).mockResolvedValue(mockClassroomDetail);
    (classroomService.createClassroom as any).mockResolvedValue({ ...mockClassrooms[0], id: 'c3' });
    (classroomService.deleteClassroom as any).mockResolvedValue(undefined);
    (classroomService.updateEnrollment as any).mockResolvedValue({});
    (classroomService.removeEnrollment as any).mockResolvedValue(undefined);
  });

  it('renders unauthorized for non-teacher users', () => {
    mockAuthState.user.role = 'student';

    render(<TeacherDashboardPage />);

    expect(screen.getByText('Unauthorized')).toBeInTheDocument();
    expect(screen.getByText('You must be a teacher to access this page')).toBeInTheDocument();
  });

  it('renders dashboard title and header buttons', () => {
    mockAuthState.user.role = 'teacher';
    render(<TeacherDashboardPage />);

    expect(screen.getByText('Teacher Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Join Classroom')).toBeInTheDocument();
    expect(screen.getByText('Create Classroom')).toBeInTheDocument();
    expect(screen.getByText('Logout')).toBeInTheDocument();
  });

  it('loads classrooms on mount', async () => {
    mockAuthState.user.role = 'teacher';
    render(<TeacherDashboardPage />);

    // Wait for async load
    await new Promise(resolve => setTimeout(resolve, 100));

    expect(classroomService.getClassrooms).toHaveBeenCalled();
    expect(screen.getByText('Classroom 1')).toBeInTheDocument();
    expect(screen.getByText('Classroom 2')).toBeInTheDocument();
  });

  it('shows empty state when no classrooms', async () => {
    mockAuthState.user.role = 'teacher';
    (classroomService.getClassrooms as any).mockResolvedValue([]);

    render(<TeacherDashboardPage />);

    await new Promise(resolve => setTimeout(resolve, 100));

    expect(screen.getByText('No classrooms yet')).toBeInTheDocument();
    expect(screen.getByText('Create First Classroom')).toBeInTheDocument();
  });
});