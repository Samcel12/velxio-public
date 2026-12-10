import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { duplicateProject } from '../../services/projectService';
import type { ProjectVisibility, ProjectResponse } from '../../services/projectService';
import { showMessageDialog } from '../../store/useMessageDialogStore';

interface DuplicateProjectModalProps {
  project: ProjectResponse;
  onClose: () => void;
  onSuccess?: (newProject: ProjectResponse) => void;
}

export const DuplicateProjectModal: React.FC<DuplicateProjectModalProps> = ({
  project,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const [name, setName] = useState(`${project.name} (copy)`);
  const [description, setDescription] = useState(project.description || '');
  const [visibility, setVisibility] = useState<ProjectVisibility>(project.visibility || (project.is_public ? 'public' : 'private'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(`${project.name} (copy)`);
    setDescription(project.description || '');
    setVisibility(project.visibility || (project.is_public ? 'public' : 'private'));
  }, [project]);

  const handleDuplicate = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const newProject = await duplicateProject(project.id, {
        name: name.trim() || `${project.name} (copy)`,
        description: description.trim() || undefined,
        visibility,
        is_public: visibility === 'public',
      });
      showMessageDialog(
        t('editor.duplicate.success', { name: newProject.name }),
        { kind: 'success', title: t('editor.duplicate.duplicated') }
      );
      onSuccess?.(newProject);
      onClose();
    } catch (err) {
      const e = err as { response?: { status?: number; data?: { detail?: string } } };
      const status = e?.response?.status;
      const detail = e?.response?.data?.detail;
      if (status === 403) {
        setError(t('editor.duplicate.noPermission'));
      } else if (status === 404) {
        setError(t('editor.duplicate.notFound'));
      } else {
        setError(detail || t('editor.duplicate.failed'));
      }
    } finally {
      setLoading(false);
    }
  };

  const options: Array<{
    value: ProjectVisibility;
    label: string;
    hint: string;
    badge?: string;
  }> = [
    {
      value: 'public',
      label: t('editor.share.visibility.publicLabel'),
      hint: t('editor.share.visibility.publicHint'),
    },
    {
      value: 'unlisted',
      label: t('editor.share.visibility.unlistedLabel'),
      hint: t('editor.share.visibility.unlistedHint'),
      badge: 'Maker',
    },
    {
      value: 'private',
      label: t('editor.share.visibility.privateLabel'),
      hint: t('editor.share.visibility.privateHint'),
      badge: 'Pro',
    },
  ];

  return createPortal(
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <h2 style={styles.title}>{t('editor.duplicate.title')}</h2>
        <p style={styles.subtitle}>{t('editor.duplicate.subtitle')}</p>

        {error && <div style={styles.error}>{error}</div>}

        <div style={styles.field}>
          <label style={styles.label}>{t('editor.duplicate.name')}</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('editor.duplicate.namePlaceholder')}
            style={styles.input}
            disabled={loading}
            maxLength={100}
          />
        </div>

        <div style={styles.field}>
          <label style={styles.label}>{t('editor.duplicate.description')}</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('editor.duplicate.descriptionPlaceholder')}
            style={{ ...styles.input, minHeight: 80, resize: 'vertical' }}
            disabled={loading}
            maxLength={500}
          />
        </div>

        <div style={styles.field}>
          <label style={styles.label}>{t('editor.duplicate.visibility')}</label>
          <div style={styles.visibilityList}>
            {options.map((opt) => {
              const isActive = visibility === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => setVisibility(opt.value)}
                  disabled={loading}
                  style={{
                    ...styles.visibilityOption,
                    borderColor: isActive ? '#0e639c' : 'var(--wb-6)',
                    background: isActive ? 'rgba(14,99,156,0.12)' : 'var(--wb-2)',
                    opacity: loading ? 0.6 : 1,
                    cursor: loading ? 'wait' : 'pointer',
                  }}
                >
                  <div style={styles.optionHead}>
                    <span style={styles.optionLabel}>{opt.label}</span>
                    {opt.badge && <span style={styles.badge}>{opt.badge}</span>}
                    {isActive && (
                      <svg
                        width="14" height="14" viewBox="0 0 24 24" fill="none"
                        stroke="#4ade80" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </div>
                  <div style={styles.optionHint}>{opt.hint}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div style={styles.actions}>
          <button onClick={onClose} style={styles.cancelBtn} disabled={loading}>
            {t('common.cancel')}
          </button>
          <button onClick={handleDuplicate} style={styles.duplicateBtn} disabled={loading}>
            {loading ? t('editor.duplicate.duplicating') : t('editor.duplicate.duplicate')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
  },
  modal: {
    background: 'var(--wb-3)', border: '1px solid var(--wb-7)', borderRadius: 8,
    padding: '1.75rem', width: 460,
    display: 'flex', flexDirection: 'column', gap: 16,
  },
  title: { color: 'var(--wb-12)', margin: 0, fontSize: 18, fontWeight: 600 },
  subtitle: { color: 'var(--wb-10)', margin: 0, fontSize: 13, lineHeight: 1.5 },
  field: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: { fontSize: 13, fontWeight: 600, color: 'var(--wb-12)' },
  input: {
    background: 'var(--wb-2)', border: '1px solid var(--wb-7)', borderRadius: 6,
    padding: '10px 12px', fontSize: 13, color: 'var(--wb-12)', outline: 'none',
  },
  error: {
    background: 'var(--color-feedback-error-soft)', border: '1px solid var(--color-feedback-error-border)',
    borderRadius: 4, color: 'var(--color-feedback-error)', padding: '8px 12px', fontSize: 12,
  },
  visibilityList: { display: 'flex', flexDirection: 'column', gap: 6 },
  visibilityOption: {
    textAlign: 'left', padding: '10px 12px', borderRadius: 6,
    border: '1px solid var(--wb-6)', background: 'var(--wb-2)', color: 'var(--wb-12)',
    display: 'flex', flexDirection: 'column', gap: 2, transition: 'all .12s ease',
  },
  optionHead: { display: 'flex', alignItems: 'center', gap: 8 },
  optionLabel: { fontWeight: 600, fontSize: 13, color: 'var(--wb-13)' },
  optionHint: { fontSize: 11, color: 'var(--wb-10)', lineHeight: 1.4 },
  badge: {
    fontSize: 10, background: '#0e639c', color: 'var(--color-fg-on-action)',
    padding: '1px 6px', borderRadius: 3, fontWeight: 600,
  },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: 8 },
  cancelBtn: {
    background: 'transparent', border: '1px solid var(--wb-8)', borderRadius: 4,
    color: 'var(--wb-12)', padding: '10px 20px', fontSize: 13, cursor: 'pointer',
  },
  duplicateBtn: {
    background: '#0e639c', border: 'none', borderRadius: 4, color: 'var(--color-fg-on-action)',
    padding: '10px 20px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
  },
};