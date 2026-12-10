import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { StudentDashboardPage } from '../pages/StudentDashboardPage';
import * as classroomService from '../services/classroomService';

// Mock dependencies
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({}),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, string>) => {
      const translations: Record<string, string> = {
        'student.dashboard': 'Student Dashboard',
        'student.joinClassroom': 'Join Classroom',
        'student.logout': 'Logout',
        'student.loadError': 'Failed to load classrooms',
        'student.joinError': 'Failed to join classroom',
        'student.noClassrooms': 'No classrooms yet',
        'student.noClassroomsDesc': 'Join a classroom to get started',
        'student.code': 'Code',
        'student.exercises': 'Exercises',
        'student.noDescription': 'No description',
        'student.back': 'Back',
        'student.tabs.myclasses': 'My Classes',
        'student.tabs.myexercises': 'My Exercises',
        'student.tabs.mysubmissions': 'My Submissions',
        'student.myExercises': 'My Exercises',
        'student.noExercises': 'No exercises yet',
        'student.exercise.title': 'Title',
        'student.exercise.type': 'Type',
        'student.exercise.dueDate': 'Due Date',
        'student.exercise.status': 'Status',
        'student.exercise.actions': 'Actions',
        'student.view': 'View',
        'student.mySubmissions': 'My Submissions',
        'student.submission.exercise': 'Exercise',
        'student.submission.status': 'Status',
        'student.submission.submittedAt': 'Submitted At',
        'student.submission.grade': 'Grade',
        'student.submission.actions': 'Actions',
        'student.submissionStatus.graded': 'Graded',
        'student.submissionStatus.submitted': 'Submitted',
        'student.submissionStatus.late': 'Late',
        'student.submissionStatus.draft': 'Draft',
        'student.joinCode': 'Classroom Code',
        'student.joinCodePlaceholder': 'Enter 8-character code',
        'student.join': 'Join',
        'common.cancel': 'Cancel',
        'student.unauthorized': 'Unauthorized',
        'student.unauthorizedDesc': 'You must be a student to access this page',
      };
      let result = translations[key] || key;
      if (opts) {
        Object.entries(opts).forEach(([k, v]) => {
          result = result.replace(`{{${k}}}`, v);
        });
      }
      return result;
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
      id: 'student-1',
      email: 'student@example.com',
      username: 'student1',
      role: 'student',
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
    owner_id: 'teacher-1',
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
    owner_id: 'teacher-1',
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
    { id: 'e1', classroom_id: 'c1', user_id: 'student-1', user_username: 'student1', user_email: 'student1@example.com', role: 'student', status: 'active', enrolled_at: '2024-01-01T00:00:00Z', created_at: '2024-01-01T00:00:00Z' },
  ],
  exercises: [
    { id: 'ex1', title: 'Exercise 1', type: 'code', status: 'published', due_date: '2024-12-31', max_points: 100, submission_count: 10 },
    { id: 'ex2', title: 'Exercise 2', type: 'circuit', status: 'published', due_date: '2024-11-30', max_points: 50, submission_count: 5 },
  ],
  groups: [
    { id: 'g1', name: 'Group 1', description: 'First group', max_members: 4, member_count: 2, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' },
  ],
  subject: 'Computer Science',
  semester: 'Fall 2024',
};

describe('StudentDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockAuthState.user = {
      id: 'student-1',
      email: 'student@example.com',
      username: 'student1',
      role: 'student',
      avatar_url: null,
      is_active: true,
      is_verified: true,
      created_at: '2024-01-01T00:00:00Z',
    };
    mockAuthState.logout = mockLogout;

    (classroomService.getClassrooms as any).mockResolvedValue(mockClassrooms);
    (classroomService.getClassroom as any).mockResolvedValue(mockClassroomDetail);
    (classroomService.joinClassroomWithCode as any).mockResolvedValue({});
  });

  it('renders unauthorized for non-student users', () => {
    mockAuthState.user.role = 'teacher';

    render(<StudentDashboardPage />);

    expect(screen.getByText('Unauthorized')).toBeInTheDocument();
    expect(screen.getByText('You must be a student to access this page')).toBeInTheDocument();
  });

  it('renders dashboard title and header buttons', () => {
    mockAuthState.user.role = 'student';
    render(<StudentDashboardPage />);

    expect(screen.getByText('Student Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Join Classroom')).toBeInTheDocument();
    expect(screen.getByText('Logout')).toBeInTheDocument();
  });

  it('loads classrooms on mount', async () => {
    mockAuthState.user.role = 'student';
    render(<StudentDashboardPage />);

    await new Promise(resolve => setTimeout(resolve, 100));

    expect(classroomService.getClassrooms).toHaveBeenCalled();
    expect(screen.getByText('Classroom 1')).toBeInTheDocument();
    expect(screen.getByText('Classroom 2')).toBeInTheDocument();
  });

  it('shows empty state when no classrooms', async () => {
    mockAuthState.user.role = 'student';
    (classroomService.getClassrooms as any).mockResolvedValue([]);

    render(<StudentDashboardPage />);

    await new Promise(resolve => setTimeout(resolve, 100));

    expect(screen.getByText('No classrooms yet')).toBeInTheDocument();
    expect(screen.getByText('Join a classroom to get started')).toBeInTheDocument();
  });
});