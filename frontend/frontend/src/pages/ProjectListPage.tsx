import React, { useEffect, useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { getMyProjects, getPublicProjects } from '../services/projectService';
import type { ProjectResponse } from '../services/projectService';
import { DuplicateProjectModal } from '../components/layout/DuplicateProjectModal';

type FilterTab = 'mine' | 'shared' | 'public';

export const ProjectListPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState<FilterTab>('mine');
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Duplicate modal state
  const [duplicateProject, setDuplicateProject] = useState<ProjectResponse | null>(null);

  const loadProjects = async () => {
    setLoading(true);
    setError(null);
    try {
      let data: ProjectResponse[];
      if (activeTab === 'public') {
        data = await getPublicProjects();
      } else {
        // For 'mine' and 'shared', both come from /projects (owned + collaborated)
        // The backend distinguishes via ownership; we can filter locally if needed
        data = await getMyProjects();
        if (activeTab === 'shared') {
          data = data.filter(p => p.owner_username !== user?.username);
        } else if (activeTab === 'mine') {
          data = data.filter(p => p.owner_username === user?.username);
        }
      }
      setProjects(data);
    } catch (err) {
      const e = err as { response?: { data?: { detail?: string } } };
      setError(e?.response?.data?.detail || t('projects.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, [activeTab, user?.username]);

  const handleProjectClick = (project: ProjectResponse) => {
    navigate(`/editor/${project.id}`);
  };

  const handleNewProject = () => {
    navigate('/editor');
  };

  const handleDuplicate = (project: ProjectResponse, e: React.MouseEvent) => {
    e.stopPropagation();
    setDuplicateProject(project);
  };

  const handleDuplicateSuccess = (newProject: ProjectResponse) => {
    // Refresh the project list
    loadProjects();
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>{t('projects.title')}</h1>
        <button onClick={handleNewProject} style={styles.newButton}>
          {t('projects.newProject')}
        </button>
      </header>

      {error && <div style={styles.error}>{error}</div>}

      {/* Filter tabs */}
      <div style={styles.tabs}>
        <button
          onClick={() => setActiveTab('mine')}
          style={{
            ...styles.tab,
            ...(activeTab === 'mine' ? styles.tabActive : {}),
          }}
        >
          {t('projects.filter.mine')}
        </button>
        <button
          onClick={() => setActiveTab('shared')}
          style={{
            ...styles.tab,
            ...(activeTab === 'shared' ? styles.tabActive : {}),
          }}
        >
          {t('projects.filter.shared')}
        </button>
        <button
          onClick={() => setActiveTab('public')}
          style={{
            ...styles.tab,
            ...(activeTab === 'public' ? styles.tabActive : {}),
          }}
        >
          {t('projects.filter.public')}
        </button>
      </div>

      {loading ? (
        <div style={styles.loading}>{t('projects.loading')}</div>
      ) : projects.length === 0 ? (
        <div style={styles.empty}>
          {activeTab === 'mine'
            ? t('projects.empty.mine')
            : activeTab === 'shared'
            ? t('projects.empty.shared')
            : t('projects.empty.public')}
        </div>
      ) : (
        <div style={styles.grid}>
          {projects.map((project) => (
            <div
              key={project.id}
              style={styles.card}
              onClick={() => handleProjectClick(project)}
            >
              <div style={styles.cardHeader}>
                <h3 style={styles.cardTitle}>{project.name}</h3>
                <div style={styles.cardActions}>
                  <span
                    style={{
                      ...styles.visibilityBadge,
                      background:
                        project.visibility === 'public'
                          ? '#0e639c'
                          : project.visibility === 'unlisted'
                          ? '#f59e0b'
                          : '#6b7280',
                    }}
                  >
                    {project.visibility === 'public'
                      ? t('projects.visibility.public')
                      : project.visibility === 'unlisted'
                      ? t('projects.visibility.unlisted')
                      : t('projects.visibility.private')}
                  </span>
                  {(project.owner_username === user?.username || activeTab === 'public') && (
                    <button
                      onClick={(e) => handleDuplicate(project, e)}
                      style={styles.duplicateBtn}
                      title={t('editor.duplicate.title')}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
              <p style={styles.cardDescription}>
                {project.description || t('projects.noDescription')}
              </p>
              <div style={styles.cardMeta}>
                <span>{t('projects.board')}: {project.board_type}</span>
                <span>{t('projects.updated')}: {formatDate(project.updated_at)}</span>
              </div>
              {project.owner_username !== user?.username && (
                <div style={styles.cardOwner}>
                  {t('projects.owner')}: {project.owner_username}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {duplicateProject && (
        <DuplicateProjectModal
          project={duplicateProject}
          onClose={() => setDuplicateProject(null)}
          onSuccess={handleDuplicateSuccess}
        />
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '1.5rem',
    maxWidth: 1000,
    margin: '0 auto',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '1.5rem',
  },
  title: {
    margin: 0,
    fontSize: 24,
    fontWeight: 700,
    color: 'var(--wb-12)',
  },
  newButton: {
    background: '#0e639c',
    border: 'none',
    borderRadius: 8,
    color: 'var(--color-fg-on-action)',
    padding: '10px 20px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'background 0.15s, transform 0.05s',
  },
  error: {
    background: 'var(--color-feedback-error-soft)',
    border: '1px solid var(--color-feedback-error-border)',
    borderRadius: 8,
    color: 'var(--color-feedback-error)',
    padding: '12px 16px',
    marginBottom: '1rem',
    fontSize: 13,
  },
  tabs: {
    display: 'flex',
    gap: 4,
    marginBottom: '1.5rem',
    borderBottom: '1px solid var(--wb-6)',
    paddingBottom: 4,
  },
  tab: {
    background: 'transparent',
    border: 'none',
    color: 'var(--wb-10)',
    padding: '8px 16px',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    borderRadius: 6,
    transition: 'all 0.15s',
  },
  tabActive: {
    color: '#0e639c',
    background: 'rgba(14,99,156,0.1)',
  },
  loading: {
    textAlign: 'center',
    padding: '3rem',
    color: 'var(--wb-10)',
    fontSize: 14,
  },
  empty: {
    textAlign: 'center',
    padding: '3rem',
    color: 'var(--wb-9)',
    fontSize: 14,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '1rem',
  },
  card: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-6)',
    borderRadius: 12,
    padding: '1.25rem',
    cursor: 'pointer',
    transition: 'border-color 0.15s, box-shadow 0.15s, transform 0.05s',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '0.5rem',
  },
  cardTitle: {
    margin: 0,
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--wb-12)',
  },
  visibilityBadge: {
    fontSize: 10,
    fontWeight: 600,
    color: 'var(--color-fg-on-action)',
    padding: '2px 8px',
    borderRadius: 10,
    textTransform: 'capitalize',
  },
  cardDescription: {
    margin: '0 0 0.75rem',
    fontSize: 13,
    color: 'var(--wb-10)',
    lineHeight: 1.5,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  cardMeta: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    fontSize: 12,
    color: 'var(--wb-9)',
  },
  cardOwner: {
    marginTop: '0.75rem',
    paddingTop: '0.75rem',
    borderTop: '1px solid var(--wb-6)',
    fontSize: 12,
    color: 'var(--wb-9)',
  },
  cardActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  duplicateBtn: {
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    color: 'var(--wb-10)',
    padding: '6px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.15s',
  },
};