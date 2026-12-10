import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DuplicateProjectModal } from '../components/layout/DuplicateProjectModal';
import * as projectService from '../services/projectService';
import { useMessageDialogStore } from '../store/useMessageDialogStore';

vi.mock('../services/projectService');
vi.mock('../store/useMessageDialogStore');
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, string>) => {
      const translations: Record<string, string> = {
        'editor.duplicate.title': 'Duplicate project',
        'editor.duplicate.subtitle': 'Create a copy of this project in your account.',
        'editor.duplicate.name': 'Name',
        'editor.duplicate.namePlaceholder': 'My project (copy)',
        'editor.duplicate.description': 'Description (optional)',
        'editor.duplicate.descriptionPlaceholder': 'Add a description...',
        'editor.duplicate.visibility': 'Visibility',
        'editor.duplicate.duplicate': 'Duplicate',
        'editor.duplicate.duplicating': 'Duplicating...',
        'editor.duplicate.duplicated': 'Duplicated',
        'editor.duplicate.success': '"{{name}}" has been duplicated.',
        'editor.duplicate.failed': 'Failed to duplicate project.',
        'editor.duplicate.noPermission': 'You don not have permission to duplicate this project.',
        'editor.duplicate.notFound': 'Project not found.',
        'editor.share.visibility.publicLabel': 'Public',
        'editor.share.visibility.publicHint': 'Anyone can find this project.',
        'editor.share.visibility.unlistedLabel': 'Unlisted',
        'editor.share.visibility.unlistedHint': 'Hidden from search.',
        'editor.share.visibility.privateLabel': 'Private',
        'editor.share.visibility.privateHint': 'Only you can see this project.',
        'common.cancel': 'Cancel',
        'common.error': 'Error',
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

const mockProject = {
  id: 'project-123',
  name: 'Test Project',
  slug: 'test-project',
  description: 'A test project',
  is_public: true,
  visibility: 'public' as const,
  board_type: 'arduino:avr:uno',
  owner_username: 'testuser',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  files: [],
  file_groups: [],
  code: '',
  components_json: '[]',
  wires_json: '[]',
  boards_json: '[]',
};

describe('DuplicateProjectModal', () => {
  const onClose = vi.fn();
  const onSuccess = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    (projectService.duplicateProject as any).mockResolvedValue({
      ...mockProject,
      id: 'project-456',
      name: 'Test Project (copy)',
    });

    (useMessageDialogStore as any).mockImplementation((selector: any) =>
      selector({
        show: vi.fn(),
        confirm: vi.fn().mockResolvedValue(true),
        close: vi.fn(),
        open: false,
        mode: 'alert',
        kind: 'info',
        title: null,
        message: '',
        confirmLabel: 'OK',
        cancelLabel: 'Cancel',
        danger: false,
        resolve: null,
      })
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders duplicate modal with title and fields', () => {
    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    expect(screen.getByText('Duplicate project')).toBeInTheDocument();
    expect(screen.getByText('Create a copy of this project in your account.')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Description (optional)')).toBeInTheDocument();
    expect(screen.getByText('Visibility')).toBeInTheDocument();
  });

  it('pre-fills name with "(copy)" suffix', () => {
    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    expect(screen.getByDisplayValue('Test Project (copy)')).toBeInTheDocument();
  });

  it('pre-fills description', () => {
    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    expect(screen.getByDisplayValue('A test project')).toBeInTheDocument();
  });

  it('shows three visibility options', () => {
    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    expect(screen.getByText('Public')).toBeInTheDocument();
    expect(screen.getByText('Unlisted')).toBeInTheDocument();
    expect(screen.getByText('Private')).toBeInTheDocument();
  });

  it('calls duplicateProject with correct params on submit', async () => {
    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    await userEvent.click(screen.getByText('Duplicate'));

    await waitFor(() => {
      expect(projectService.duplicateProject).toHaveBeenCalledWith('project-123', {
        name: 'Test Project (copy)',
        description: 'A test project',
        visibility: 'public',
        is_public: true,
      });
    });
  });

  it('closes modal and calls onSuccess on successful duplication', async () => {
    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    await userEvent.click(screen.getByText('Duplicate'));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({
        id: 'project-456',
        name: 'Test Project (copy)',
      }));
    });

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('shows error when duplication fails with 403', async () => {
    (projectService.duplicateProject as any).mockRejectedValueOnce({
      response: { status: 403, data: { detail: 'Forbidden' } },
    });

    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    await userEvent.click(screen.getByText('Duplicate'));

    await waitFor(() => {
      expect(screen.getByText('You don not have permission to duplicate this project.')).toBeInTheDocument();
    });
  });

  it('shows error when duplication fails with 404', async () => {
    (projectService.duplicateProject as any).mockRejectedValueOnce({
      response: { status: 404, data: { detail: 'Not found' } },
    });

    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    await userEvent.click(screen.getByText('Duplicate'));

    await waitFor(() => {
      expect(screen.getByText('Project not found.')).toBeInTheDocument();
    });
  });

  it('shows generic error on other failures', async () => {
    (projectService.duplicateProject as any).mockRejectedValueOnce({
      response: { status: 500, data: { detail: 'Server error' } },
    });

    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    await userEvent.click(screen.getByText('Duplicate'));

    await waitFor(() => {
      expect(screen.getByText('Server error')).toBeInTheDocument();
    });
  });

  it('disables button while loading', async () => {
    let resolveFn: (value: any) => void;
    const promise = new Promise((resolve) => {
      resolveFn = resolve;
    });
    (projectService.duplicateProject as any).mockReturnValueOnce(promise);

    render(<DuplicateProjectModal project={mockProject} onClose={onClose} onSuccess={onSuccess} />);

    await userEvent.click(screen.getByText('Duplicate'));

    expect(screen.getByText('Duplicating...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /duplicating/i })).toBeDisabled();

    await act(async () => {
      resolveFn!({ ...mockProject, id: 'project-456' });
    });
  });
});