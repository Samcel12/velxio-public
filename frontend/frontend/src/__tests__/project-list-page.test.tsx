import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProjectListPage } from '../pages/ProjectListPage';
import * as projectService from '../services/projectService';
import { useAuthStore } from '../store/useAuthStore';

vi.mock('../services/projectService');
vi.mock('../store/useAuthStore');
vi.mock('react-router-dom', () => ({
  ...vi.requireActual('react-router-dom'),
  useNavigate: () => vi.fn(),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        'projects.title': 'My Projects',
        'projects.newProject': 'New project',
        'projects.loading': 'Loading projects...',
        'projects.loadFailed': 'Failed to load projects.',
        'projects.noDescription': 'No description',
        'projects.board': 'Board',
        'projects.updated': 'Updated',
        'projects.owner': 'Owner',
        'projects.filter.mine': 'Mine',
        'projects.filter.shared': 'Shared with me',
        'projects.filter.public': 'Public',
        'projects.empty.mine': 'No projects yet. Create your first project!',
        'projects.empty.shared': 'No projects shared with you.',
        'projects.empty.public': 'No public projects yet.',
        'projects.visibility.public': 'Public',
        'projects.visibility.unlisted': 'Unlisted',
        'projects.visibility.private': 'Private',
        'editor.duplicate.title': 'Duplicate project',
      };
      return translations[key] || key;
    },
  }),
}));

const mockProjects = [
  {
    id: 'project-1',
    name: 'My Project',
    slug: 'my-project',
    description: 'My first project',
    is_public: true,
    visibility: 'public' as const,
    board_type: 'arduino:avr:uno',
    owner_username: 'testuser',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-15T00:00:00Z',
    files: [],
    file_groups: [],
    code: '',
    components_json: '[]',
    wires_json: '[]',
    boards_json: '[]',
  },
  {
    id: 'project-2',
    name: 'Shared Project',
    slug: 'shared-project',
    description: 'A project shared with me',
    is_public: false,
    visibility: 'unlisted' as const,
    board_type: 'arduino:avr:mega',
    owner_username: 'otheruser',
    created_at: '2024-01-02T00:00:00Z',
    updated_at: '2024-01-10T00:00:00Z',
    files: [],
    file_groups: [],
    code: '',
    components_json: '[]',
    wires_json: '[]',
    boards_json: '[]',
  },
  {
    id: 'project-3',
    name: 'Public Project',
    slug: 'public-project',
    description: 'A public project',
    is_public: true,
    visibility: 'public' as const,
    board_type: 'rp2040:rp2040:rpipico',
    owner_username: 'anotheruser',
    created_at: '2024-01-03T00:00:00Z',
    updated_at: '2024-01-05T00:00:00Z',
    files: [],
    file_groups: [],
    code: '',
    components_json: '[]',
    wires_json: '[]',
    boards_json: '[]',
  },
];

describe('ProjectListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    (useAuthStore as any).mockImplementation((selector: any) =>
      selector({
        user: { id: 'user-1', username: 'testuser', email: 'test@example.com' },
      })
    );

    (projectService.getMyProjects as any).mockResolvedValue(mockProjects);
    (projectService.getPublicProjects as any).mockResolvedValue([mockProjects[2]]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders project list page with title and new project button', () => {
    render(<ProjectListPage />);

    expect(screen.getByText('My Projects')).toBeInTheDocument();
    expect(screen.getByText('New project')).toBeInTheDocument();
  });

  it('shows three filter tabs', () => {
    render(<ProjectListPage />);

    expect(screen.getByText('Mine')).toBeInTheDocument();
    expect(screen.getByText('Shared with me')).toBeInTheDocument();
    expect(screen.getByText('Public')).toBeInTheDocument();
  });

  it('loads projects on mount', async () => {
    render(<ProjectListPage />);

    await waitFor(() => {
      expect(projectService.getMyProjects).toHaveBeenCalled();
    });
  });

  it('displays project cards with correct info', async () => {
    render(<ProjectListPage />);

    await waitFor(() => {
      expect(screen.getByText('My Project')).toBeInTheDocument();
      expect(screen.getByText('Shared Project')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('arduino:avr:uno')).toBeInTheDocument();
      expect(screen.getByText('arduino:avr:mega')).toBeInTheDocument();
    });
  });

  it('shows visibility badges on cards', async () => {
    render(<ProjectListPage />);

    await waitFor(() => {
      expect(screen.getByText('Public')).toBeInTheDocument();
      expect(screen.getByText('Unlisted')).toBeInTheDocument();
    });
  });

  it('filters to "Mine" projects when Mine tab selected', async () => {
    render(<ProjectListPage />);

    await waitFor(() => {
      expect(screen.getByText('My Project')).toBeInTheDocument();
    });

    // Click Shared tab
    await userEvent.click(screen.getByText('Shared with me'));

    await waitFor(() => {
      expect(screen.getByText('Shared Project')).toBeInTheDocument();
      expect(screen.queryByText('My Project')).not.toBeInTheDocument();
    });

    // Click Mine tab
    await userEvent.click(screen.getByText('Mine'));

    await waitFor(() => {
      expect(screen.getByText('My Project')).toBeInTheDocument();
      expect(screen.queryByText('Shared Project')).not.toBeInTheDocument();
    });
  });

  it('loads public projects when Public tab selected', async () => {
    render(<ProjectListPage />);

    await userEvent.click(screen.getByText('Public'));

    await waitFor(() => {
      expect(projectService.getPublicProjects).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(screen.getByText('Public Project')).toBeInTheDocument();
    });
  });

  it('opens duplicate modal when duplicate button clicked', async () => {
    render(<ProjectListPage />);

    await waitFor(() => {
      expect(screen.getByText('My Project')).toBeInTheDocument();
    });

    // Find and click duplicate button for first project
    const duplicateButtons = screen.getAllByTitle('Duplicate project');
    await userEvent.click(duplicateButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Duplicate project')).toBeInTheDocument();
    });
  });

  it('shows owner name for projects not owned by current user', async () => {
    render(<ProjectListPage />);

    await waitFor(() => {
      expect(screen.getByText('Owner: otheruser')).toBeInTheDocument();
    });
  });

  it('does not show owner name for own projects', async () => {
    render(<ProjectListPage />);

    await waitFor(() => {
      expect(screen.queryByText('Owner: testuser')).not.toBeInTheDocument();
    });
  });

  it('shows empty state when no projects', async () => {
    (projectService.getMyProjects as any).mockResolvedValueOnce([]);

    render(<ProjectListPage />);

    await waitFor(() => {
      expect(screen.getByText('No projects yet. Create your first project!')).toBeInTheDocument();
    });
  });

  it('shows loading state while fetching', async () => {
    let resolveFn: (value: any) => void;
    const promise = new Promise((resolve) => {
      resolveFn = resolve;
    });
    (projectService.getMyProjects as any).mockReturnValueOnce(promise);

    render(<ProjectListPage />);

    expect(screen.getByText('Loading projects...')).toBeInTheDocument();

    await act(async () => {
      resolveFn!(mockProjects);
    });

    await waitFor(() => {
      expect(screen.getByText('My Project')).toBeInTheDocument();
    });
  });
});