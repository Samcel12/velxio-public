import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ExerciseEditorPage } from '../pages/ExerciseEditorPage';
import { useAuthStore } from '../store/useAuthStore';
import * as classroomService from '../services/classroomService';

// Mock dependencies
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ classroomId: 'c1', exerciseId: 'ex1' }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, string>) => {
      const translations: Record<string, string> = {
        'common.back': 'Back',
        'exercise.editTitle': 'Edit Exercise: {{title}}',
        'exercise.createTitle': 'Create Exercise',
        'exercise.loading': 'Loading...',
        'exercise.loadError': 'Failed to load exercise',
        'exercise.saveError': 'Failed to save exercise',
        'exercise.rubricSaveError': 'Failed to save rubric',
        'exercise.sections.details': 'Details',
        'exercise.sections.rubric': 'Rubric',
        'exercise.sections.settings': 'Settings',
        'exercise.title': 'Title',
        'exercise.titlePlaceholder': 'Enter exercise title',
        'exercise.type': 'Type',
        'exercise.type.code': 'Code',
        'exercise.type.circuit': 'Circuit',
        'exercise.type.hybrid': 'Hybrid',
        'exercise.type.quiz': 'Quiz',
        'exercise.status': 'Status',
        'exercise.status.draft': 'Draft',
        'exercise.status.published': 'Published',
        'exercise.status.archived': 'Archived',
        'exercise.maxPoints': 'Max Points',
        'exercise.description': 'Description',
        'exercise.descriptionPlaceholder': 'Enter description',
        'exercise.instructions': 'Instructions',
        'exercise.instructionsPlaceholder': 'Enter instructions',
        'exercise.maxGroupSize': 'Max Group Size',
        'exercise.allowGroupSubmission': 'Allow Group Submission',
        'exercise.dueDate': 'Due Date',
        'exercise.availableFrom': 'Available From',
        'exercise.availableUntil': 'Available Until',
        'exercise.allowLateSubmission': 'Allow Late Submission',
        'exercise.latePenalty': 'Late Penalty (%)',
        'exercise.starterProject': 'Starter Project',
        'common.save': 'Save',
        'common.saving': 'Saving...',
        'common.delete': 'Delete',
        'exercise.rubric': 'Rubric',
        'exercise.addCriterion': 'Add Criterion',
        'exercise.criterion.name': 'Name',
        'exercise.criterion.description': 'Description',
        'exercise.criterion.maxPoints': 'Max Points',
        'exercise.criterion.namePlaceholder': 'Criterion name',
        'exercise.criterion.descriptionPlaceholder': 'Criterion description',
        'exercise.saveRubric': 'Save Rubric',
        'exercise.rubricTotal': 'Rubric Total',
        'exercise.settings': 'Settings',
        'exercise.settings.visibility': 'Visibility',
        'exercise.settings.availability': 'Availability',
        'exercise.settings.groupWork': 'Group Work',
        'exercise.unauthorized': 'Unauthorized',
        'exercise.unauthorizedDesc': 'You must be a teacher to access this page',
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

vi.mock('../store/useAuthStore');
vi.mock('../services/classroomService');

const mockTeacherUser = {
  id: 'teacher-1',
  email: 'teacher@example.com',
  username: 'teacher',
  role: 'teacher',
  avatar_url: null,
  is_active: true,
  is_verified: true,
  created_at: '2024-01-01T00:00:00Z',
};

const mockExercise = {
  id: 'ex1',
  classroom_id: 'c1',
  title: 'Test Exercise',
  description: 'A test exercise',
  instructions: 'Complete the exercise',
  type: 'code',
  status: 'draft',
  max_points: 100,
  allow_group_submission: false,
  max_group_size: 4,
  due_date: '2024-12-31T23:59:00',
  available_from: '2024-01-01T00:00:00',
  available_until: '2024-12-31T23:59:00',
  allow_late_submission: true,
  late_penalty_percent: 10,
  starter_project_id: '',
  submission_count: 0,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

const mockRubric = {
  id: 'r1',
  exercise_id: 'ex1',
  criteria: [
    { id: 'c1', name: 'Code Quality', description: 'Clean code', max_points: 50 },
    { id: 'c2', name: 'Functionality', description: 'Works correctly', max_points: 50 },
  ],
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

describe('ExerciseEditorPage', () => {
  const navigate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    (useAuthStore as any).mockImplementation((selector: any) =>
      selector({ user: mockTeacherUser })
    );

    (classroomService.getExercise as any).mockResolvedValue(mockExercise);
    (classroomService.getRubric as any).mockResolvedValue(mockRubric);
    (classroomService.updateExercise as any).mockResolvedValue({ ...mockExercise, title: 'Updated Exercise' });
    (classroomService.createOrUpdateRubric as any).mockResolvedValue(mockRubric);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders unauthorized for non-teacher users', () => {
    (useAuthStore as any).mockImplementation((selector: any) =>
      selector({ user: { ...mockTeacherUser, role: 'student' } })
    );

    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    expect(screen.getByText('Unauthorized')).toBeInTheDocument();
    expect(screen.getByText('You must be a teacher to access this page')).toBeInTheDocument();
  });

  it('renders loading state initially', () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('loads exercise and rubric on mount', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await waitFor(() => {
      expect(classroomService.getExercise).toHaveBeenCalledWith('c1', 'ex1');
      expect(classroomService.getRubric).toHaveBeenCalledWith('c1', 'ex1');
    });

    await waitFor(() => {
      expect(screen.getByText('Edit Exercise: Test Exercise')).toBeInTheDocument();
    });
  });

  it('renders three section tabs', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await waitFor(() => {
      expect(screen.getByText('Details')).toBeInTheDocument();
      expect(screen.getByText('Rubric')).toBeInTheDocument();
      expect(screen.getByText('Settings')).toBeInTheDocument();
    });
  });

  it('shows details form on details tab', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Enter exercise title')).toHaveValue('Test Exercise');
      expect(screen.getByPlaceholderText('Enter description')).toHaveValue('A test exercise');
      expect(screen.getByPlaceholderText('Enter instructions')).toHaveValue('Complete the exercise');
    });
  });

  it('updates form data when inputs change', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Enter exercise title')).toHaveValue('Test Exercise');
    });

    await userEvent.clear(screen.getByPlaceholderText('Enter exercise title'));
    await userEvent.type(screen.getByPlaceholderText('Enter exercise title'), 'New Title');

    expect(screen.getByPlaceholderText('Enter exercise title')).toHaveValue('New Title');
  });

  it('saves details when save button clicked', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await waitFor(() => {
      expect(screen.getByText('Save')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText('Save'));

    await waitFor(() => {
      expect(classroomService.updateExercise).toHaveBeenCalledWith('c1', 'ex1', expect.objectContaining({
        title: 'Test Exercise',
      }));
    });
  });

  it('shows rubric criteria on rubric tab', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await userEvent.click(screen.getByText('Rubric'));

    await waitFor(() => {
      expect(screen.getByText('Rubric')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Code Quality')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Functionality')).toBeInTheDocument();
    });
  });

  it('adds new criterion when add button clicked', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await userEvent.click(screen.getByText('Rubric'));
    await userEvent.click(screen.getByText('Add Criterion'));

    await waitFor(() => {
      // Should have 3 criteria now (2 original + 1 new)
      const criterionInputs = screen.getAllByPlaceholderText('Criterion name');
      expect(criterionInputs.length).toBe(3);
    });
  });

  it('removes criterion when delete clicked (if more than 1)', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await userEvent.click(screen.getByText('Rubric'));

    // Should have 2 criteria initially
    await waitFor(() => {
      const criterionInputs = screen.getAllByPlaceholderText('Criterion name');
      expect(criterionInputs.length).toBe(2);
    });

    // Click delete on first criterion
    const deleteButtons = screen.getAllByText('Delete');
    await userEvent.click(deleteButtons[0]);

    await waitFor(() => {
      const criterionInputs = screen.getAllByPlaceholderText('Criterion name');
      expect(criterionInputs.length).toBe(1);
    });
  });

  it('does not remove criterion when only one left', async () => {
    // Modify mock to have only 1 criterion
    (classroomService.getRubric as any).mockResolvedValue({
      ...mockRubric,
      criteria: [{ id: 'c1', name: 'Only Criterion', description: '', max_points: 100 }],
    });

    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await userEvent.click(screen.getByText('Rubric'));

    await waitFor(() => {
      const criterionInputs = screen.getAllByPlaceholderText('Criterion name');
      expect(criterionInputs.length).toBe(1);
    });

    // Click delete - should not remove
    const deleteButtons = screen.getAllByText('Delete');
    await userEvent.click(deleteButtons[0]);

    await waitFor(() => {
      const criterionInputs = screen.getAllByPlaceholderText('Criterion name');
      expect(criterionInputs.length).toBe(1);
    });
  });

  it('saves rubric when save rubric button clicked', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await userEvent.click(screen.getByText('Rubric'));
    await userEvent.click(screen.getByText('Save Rubric'));

    await waitFor(() => {
      expect(classroomService.createOrUpdateRubric).toHaveBeenCalledWith('c1', 'ex1', expect.objectContaining({
        criteria: expect.arrayContaining([
          expect.objectContaining({ name: 'Code Quality', max_points: 50 }),
          expect.objectContaining({ name: 'Functionality', max_points: 50 }),
        ]),
      }));
    });
  });

  it('shows rubric total', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await userEvent.click(screen.getByText('Rubric'));

    await waitFor(() => {
      expect(screen.getByText('Rubric Total: 100 / 100')).toBeInTheDocument();
    });
  });

  it('shows settings on settings tab', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await userEvent.click(screen.getByText('Settings'));

    await waitFor(() => {
      expect(screen.getByText('Settings')).toBeInTheDocument();
      expect(screen.getByText('Visibility')).toBeInTheDocument();
      expect(screen.getByText('Availability')).toBeInTheDocument();
      expect(screen.getByText('Group Work')).toBeInTheDocument();
    });
  });

  it('shows error banner when load fails', async () => {
    (classroomService.getExercise as any).mockRejectedValue(new Error('Network error'));

    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await waitFor(() => {
      expect(screen.getByText('Failed to load exercise')).toBeInTheDocument();
    });
  });

  it('navigates back when back button clicked', async () => {
    render(<ExerciseEditorPage classroomId="c1" exerciseId="ex1" />);

    await waitFor(() => {
      expect(screen.getByText('Back')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText('Back'));

    expect(navigate).toHaveBeenCalledWith('/teacher/c1');
  });
});