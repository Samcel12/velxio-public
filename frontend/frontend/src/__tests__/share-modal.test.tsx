import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ShareModal } from '../components/layout/ShareModal';
import { useProjectStore } from '../store/useProjectStore';
import * as projectService from '../services/projectService';
import * as authService from '../services/authService';
import { useMessageDialogStore } from '../store/useMessageDialogStore';

// Mock dependencies
vi.mock('../store/useProjectStore');
vi.mock('../services/projectService');
vi.mock('../services/authService');
vi.mock('../store/useMessageDialogStore');
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, string>) => {
      const translations: Record<string, string> = {
        'editor.share.title': 'Share project',
        'editor.share.copy': 'Copy',
        'editor.share.close': 'Close',
        'editor.share.visibility.publicLabel': 'Public',
        'editor.share.visibility.publicHint': 'Anyone can find this project.',
        'editor.share.visibility.unlistedLabel': 'Unlisted',
        'editor.share.visibility.unlistedHint': 'Hidden from search.',
        'editor.share.visibility.privateLabel': 'Private',
        'editor.share.visibility.privateHint': 'Only you can see this project.',
        'editor.share.invitePlaceholder': 'Search user...',
        'editor.share.invite': 'Invite',
        'editor.share.collaborators': 'Collaborators',
        'editor.share.loadingCollaborators': 'Loading...',
        'editor.share.noCollaborators': 'No collaborators',
        'editor.share.owner': 'Owner',
        'editor.share.ownerBadge': 'Owner',
        'editor.share.remove': 'Remove',
        'editor.share.permission.read': 'Can view',
        'editor.share.permission.write': 'Can edit',
        'editor.share.permission.admin': 'Admin',
        'editor.share.inviteSuccess': '{{username}} invited.',
        'editor.share.invited': 'Invited',
        'editor.share.inviteFailed': 'Invite failed',
        'editor.share.alreadyCollaborator': 'Already collaborator',
        'editor.share.noPermissionInvite': 'No permission',
        'editor.share.userNotFound': 'User not found',
        'editor.share.searchError': 'Search error',
        'editor.share.permissionUpdated': 'Permission updated',
        'editor.share.updated': 'Updated',
        'editor.share.updatePermissionFailed': 'Update failed',
        'editor.share.noPermissionManage': 'No permission to manage',
        'editor.share.collaboratorNotFound': 'Collaborator not found',
        'editor.share.confirmRemove': 'Remove {{name}}?',
        'editor.share.removeCollaborator': 'Remove collaborator',
        'editor.share.removedSuccess': '{{name}} removed.',
        'editor.share.removed': 'Removed',
        'editor.share.removeFailed': 'Remove failed',
        'editor.share.noPermissionRemove': 'No permission to remove',
        'editor.share.noPermissionVisibility': 'No permission to change visibility',
        'editor.share.visibilityUpdated': 'Visibility updated',
        'editor.share.updateFailed': 'Update failed',
        'editor.share.privateWarning': 'Private warning',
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

// Mock navigator.clipboard
Object.assign(navigator, {
  clipboard: {
    writeText: vi.fn().mockResolvedValue(undefined),
  },
});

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

const mockCollaborators = [
  {
    id: 'collab-1',
    project_id: 'project-123',
    user_id: 'user-456',
    permission: 'read' as const,
    invited_by: 'testuser',
    accepted_at: '2024-01-01T00:00:00Z',
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 'collab-2',
    project_id: 'project-123',
    user_id: 'testuser',
    permission: 'admin' as const,
    invited_by: null,
    accepted_at: '2024-01-01T00:00:00Z',
    created_at: '2024-01-01T00:00:00Z',
  },
];

describe('ShareModal', () => {
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    (useProjectStore as any).mockImplementation((selector: any) =>
      selector({
        currentProject: mockProject,
        setVisibility: vi.fn(),
      })
    );

    (projectService.getCollaborators as any).mockResolvedValue(mockCollaborators);
    (projectService.updateProject as any).mockResolvedValue({ ...mockProject, visibility: 'unlisted' });
    (projectService.addCollaborator as any).mockResolvedValue({ ...mockCollaborators[0], user_id: 'user-789' });
    (projectService.updateCollaborator as any).mockResolvedValue({ ...mockCollaborators[0], permission: 'write' });
    (projectService.removeCollaborator as any).mockResolvedValue(undefined);

    (authService.searchUsers as any).mockResolvedValue([
      { id: 'user-789', username: 'newuser', email: 'new@example.com' },
    ]);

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

  it('renders share modal with title and close button', () => {
    render(<ShareModal onClose={onClose} />);

    expect(screen.getByText('Share project')).toBeInTheDocument();
    expect(screen.getByText('Close')).toBeInTheDocument();
  });

  it('renders three visibility options', () => {
    render(<ShareModal onClose={onClose} />);

    expect(screen.getByText('Public')).toBeInTheDocument();
    expect(screen.getByText('Unlisted')).toBeInTheDocument();
    expect(screen.getByText('Private')).toBeInTheDocument();
  });

  it('shows share link with copy button', () => {
    render(<ShareModal onClose={onClose} />);

    expect(screen.getByDisplayValue('http://localhost/project/project-123')).toBeInTheDocument();
    expect(screen.getByText('Copy')).toBeInTheDocument();
  });

  it('copies link to clipboard when copy button clicked', async () => {
    render(<ShareModal onClose={onClose} />);

    await userEvent.click(screen.getByText('Copy'));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('http://localhost/project/project-123');
  });

  it('loads collaborators on mount', async () => {
    render(<ShareModal onClose={onClose} />);

    await waitFor(() => {
      expect(projectService.getCollaborators).toHaveBeenCalledWith('project-123');
    });

    await waitFor(() => {
      expect(screen.getByText('Owner')).toBeInTheDocument();
      expect(screen.getByText('User 456')).toBeInTheDocument();
    });
  });

  it('shows permission dropdown for collaborators', async () => {
    render(<ShareModal onClose={onClose} />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Can view')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Can edit')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Admin')).toBeInTheDocument();
    });
  });

  it('invites a user when invite button clicked', async () => {
    render(<ShareModal onClose={onClose} />);

    await userEvent.type(screen.getByPlaceholderText('Search user...'), 'newuser');
    await waitFor(() => {
      expect(screen.getByText('newuser')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText('Invite'));

    await waitFor(() => {
      expect(projectService.addCollaborator).toHaveBeenCalledWith('project-123', {
        user_id: 'user-789',
        permission: 'read',
      });
    });
  });

  it('removes collaborator after confirmation', async () => {
    const confirmMock = vi.fn().mockResolvedValue(true);
    (useMessageDialogStore as any).mockImplementation((selector: any) =>
      selector({
        show: vi.fn(),
        confirm: confirmMock,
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

    render(<ShareModal onClose={onClose} />);

    await waitFor(() => {
      expect(screen.getByText('User 456')).toBeInTheDocument();
    });

    const removeButtons = screen.getAllByTitle('Remove');
    await userEvent.click(removeButtons[0]);

    await waitFor(() => {
      expect(confirmMock).toHaveBeenCalledWith(
        'Remove "User 456"? They will lose access to this project.',
        expect.objectContaining({ danger: true })
      );
    });

    await waitFor(() => {
      expect(projectService.removeCollaborator).toHaveBeenCalledWith('project-123', 'user-456');
    });
  });

  it('updates visibility when option clicked', async () => {
    render(<ShareModal onClose={onClose} />);

    await userEvent.click(screen.getByText('Unlisted'));

    await waitFor(() => {
      expect(projectService.updateProject).toHaveBeenCalledWith('project-123', {
        visibility: 'unlisted',
        is_public: false,
      });
    });
  });
});