/**
 * ShareModal — shows a shareable project link, 3-level visibility picker,
 * and collaborator management.
 *
 * Phase 1 D1.4 — replaced the binary public/private toggle with a
 * three-option enum (public / unlisted / private). The UI is intentionally
 * "optimistic": every option renders for every user, regardless of plan.
 * The backend gates by `user.plan_id` and responds with HTTP 403 +
 * `{ error: "visibility_not_allowed", upgrade_to: "Maker"|"Pro" }` when
 * the user picks something their plan doesn't cover. We surface that as
 * a redirect to /pricing with a `from=visibility_<level>` hint so the
 * pricing page can lead the right pitch.
 *
 * Why "optimistic-then-redirect" instead of locked buttons:
 *   1. Discovery — Free / Maker users SEE that Pro unlocks 'private',
 *      which is exactly the conversion signal we want surfaced.
 *   2. Discovery without surprise — clicking the locked option goes
 *      somewhere actionable (/pricing) rather than a no-op or generic
 *      modal.
 *   3. Less plan-coupling — this upstream component doesn't need to
 *      import from the pro overlay's auth store. The backend is the
 *      single source of truth.
 *
 * Phase 2 — added collaborator management (invite, remove, permissions).
 */

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useProjectStore } from '../../store/useProjectStore';
import { updateProject, getCollaborators, addCollaborator, updateCollaborator, removeCollaborator } from '../../services/projectService';
import type { ProjectVisibility, CollaboratorPermission, CollaboratorResponse } from '../../services/projectService';
import { searchUsers } from '../../services/authService';
import type { UserSearchResult } from '../../services/authService';
import { showMessageDialog, showConfirmDialog } from '../../store/useMessageDialogStore';

interface ShareModalProps {
  onClose: () => void;
}

type VisibilityErrorDetail = {
  error?: string;
  upgrade_to?: 'Maker' | 'Pro';
  upgrade_url?: string;
  requested_visibility?: ProjectVisibility;
};

export const ShareModal: React.FC<ShareModalProps> = ({ onClose }) => {
  const { t } = useTranslation();
  const currentProject = useProjectStore((s) => s.currentProject);
  const setVisibility = useProjectStore((s) => s.setVisibility);
  const [copied, setCopied] = useState(false);
  const [savingTo, setSavingTo] = useState<ProjectVisibility | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Collaborator state
  const [collaborators, setCollaborators] = useState<CollaboratorResponse[]>([]);
  const [loadingCollaborators, setLoadingCollaborators] = useState(false);
  const [inviteSearch, setInviteSearch] = useState('');
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [invitePermission, setInvitePermission] = useState<CollaboratorPermission>('read');
  const [inviting, setInviting] = useState(false);
  const [updatingPermission, setUpdatingPermission] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  // Pick the project's current effective visibility. The backend fills
  // this in post-migration; old payloads (or cached pages from before the
  // deploy) might be missing it — fall back to is_public so the modal
  // never renders empty.
  const initialVisibility: ProjectVisibility =
    currentProject?.visibility ?? (currentProject?.isPublic ? 'public' : 'private');
  const [active, setActive] = useState<ProjectVisibility>(initialVisibility);

  useEffect(() => {
    setActive(initialVisibility);
  }, [initialVisibility]);

  // Load collaborators on mount
  useEffect(() => {
    if (!currentProject) return;
    const loadCollaborators = async () => {
      setLoadingCollaborators(true);
      try {
        const data = await getCollaborators(currentProject.id);
        setCollaborators(data);
      } catch {
        // Ignore errors - maybe no permission
      } finally {
        setLoadingCollaborators(false);
      }
    };
    loadCollaborators();
  }, [currentProject?.id]);

  if (!currentProject) return null;

  const shareUrl = `${window.location.origin}/project/${currentProject.id}`;

  const handlePick = async (next: ProjectVisibility) => {
    if (next === active || savingTo) return;
    setError(null);
    setSavingTo(next);
    try {
      await updateProject(currentProject.id, {
        visibility: next,
        is_public: next === 'public',
      });
      setActive(next);
      setVisibility(next === 'public');
      showMessageDialog(
        t('editor.share.visibilityUpdated', { visibility: t(`editor.share.visibility.${next}`) }),
        { kind: 'success', title: t('editor.share.updated') }
      );
    } catch (err) {
      const e = err as { response?: { status?: number; data?: { detail?: VisibilityErrorDetail } } };
      const status = e?.response?.status;
      const detail = e?.response?.data?.detail;
      if (status === 403 && detail?.error === 'visibility_not_allowed') {
        const url = detail.upgrade_url || '/pricing';
        const from = `visibility_${next}`;
        window.location.href = `${url}?from=${from}`;
        return;
      }
      if (status === 403) {
        showMessageDialog(t('editor.share.noPermissionVisibility'), { kind: 'error', title: t('common.error') });
      } else {
        showMessageDialog(t('editor.share.updateFailed'), { kind: 'error', title: t('common.error') });
      }
    } finally {
      setSavingTo(null);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Render collaborator list as a separate function to avoid JSX parsing issues
  const renderCollaboratorList = () => {
    if (loadingCollaborators) {
      return <div style={styles.loading}>{t('editor.share.loadingCollaborators')}</div>;
    }
    if (collaborators.length === 0) {
      return <div style={styles.emptyCollaborators}>{t('editor.share.noCollaborators')}</div>;
    }
    return (
      collaborators.map((collab) => (
        <div key={collab.user_id} style={styles.collaboratorItem}>
          <div style={styles.collaboratorInfo}>
            <span style={styles.collaboratorName}>
              {collab.user_id === currentProject?.owner_id
                ? t('editor.share.owner')
                : `User ${collab.user_id.slice(0, 8)}`}
            </span>
            {collab.user_id === currentProject?.owner_id && (
              <span style={styles.ownerBadge}>{t('editor.share.ownerBadge')}</span>
            )}
          </div>
          <div style={styles.collaboratorActions}>
            {collab.user_id !== currentProject?.owner_id && (
              <>
                <select
                  value={collab.permission}
                  onChange={(e) => handleUpdatePermission(collab.user_id, e.target.value as CollaboratorPermission)}
                  disabled={updatingPermission === collab.user_id}
                  style={styles.permissionSelect}
                >
                  <option value="read">{t('editor.share.permission.read')}</option>
                  <option value="write">{t('editor.share.permission.write')}</option>
                  <option value="admin">{t('editor.share.permission.admin')}</option>
                </select>
                <button
                  onClick={() => handleRemoveCollaborator(collab.user_id)}
                  disabled={removing === collab.user_id}
                  style={styles.removeButton}
                  title={t('editor.share.remove')}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                </button>
              </>
            )}
          </div>
        </div>
      ))
    );
  };

  const handleSearchUsers = async (query: string) => {
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const results = await searchUsers(query);
      setSearchResults(results.filter(r => r.id !== currentProject?.owner_id));
    } catch (err) {
      const e = err as { response?: { status?: number; data?: { detail?: string } } };
      if (e?.response?.status && e.response.status >= 500) {
        showMessageDialog(t('editor.share.searchError'), { kind: 'error', title: t('common.error') });
      }
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleInvite = async (user: UserSearchResult) => {
    setInviting(true);
    try {
      await addCollaborator(currentProject.id, {
        user_id: user.id,
        permission: invitePermission,
      });
      setInviteSearch('');
      setSearchResults([]);
      const data = await getCollaborators(currentProject.id);
      setCollaborators(data);
      showMessageDialog(
        t('editor.share.inviteSuccess', { username: user.username }),
        { kind: 'success', title: t('editor.share.invited') }
      );
    } catch (err) {
      const e = err as { response?: { status?: number; data?: { detail?: string } } };
      const status = e?.response?.status;
      const detail = e?.response?.data?.detail;
      if (status === 409) {
        showMessageDialog(t('editor.share.alreadyCollaborator'), { kind: 'error', title: t('common.error') });
      } else if (status === 403) {
        showMessageDialog(t('editor.share.noPermissionInvite'), { kind: 'error', title: t('common.error') });
      } else if (status === 404) {
        showMessageDialog(t('editor.share.userNotFound'), { kind: 'error', title: t('common.error') });
      } else {
        showMessageDialog(detail || t('editor.share.inviteFailed'), { kind: 'error', title: t('common.error') });
      }
    } finally {
      setInviting(false);
    }
  };

  const handleUpdatePermission = async (userId: string, permission: CollaboratorPermission) => {
    setUpdatingPermission(userId);
    try {
      await updateCollaborator(currentProject.id, userId, { permission });
      setCollaborators(prev => prev.map(c => c.user_id === userId ? { ...c, permission } : c));
      showMessageDialog(
        t('editor.share.permissionUpdated', { permission: t(`editor.share.permission.${permission}`) }),
        { kind: 'success', title: t('editor.share.updated') }
      );
    } catch (err) {
      const e = err as { response?: { status?: number; data?: { detail?: string } } };
      const status = e?.response?.status;
      const detail = e?.response?.data?.detail;
      if (status === 403) {
        showMessageDialog(t('editor.share.noPermissionManage'), { kind: 'error', title: t('common.error') });
      } else if (status === 404) {
        showMessageDialog(t('editor.share.collaboratorNotFound'), { kind: 'error', title: t('common.error') });
      } else {
        showMessageDialog(detail || t('editor.share.updatePermissionFailed'), { kind: 'error', title: t('common.error') });
      }
      // Revert optimistic update on error
      const data = await getCollaborators(currentProject.id);
      setCollaborators(data);
    } finally {
      setUpdatingPermission(null);
    }
  };

  const handleRemoveCollaborator = async (userId: string) => {
    const collaborator = collaborators.find(c => c.user_id === userId);
    const displayName = collaborator?.user_id === currentProject?.owner_id
      ? t('editor.share.owner')
      : `User ${userId.slice(0, 8)}`;

    const confirmed = await showConfirmDialog(
      t('editor.share.confirmRemove', { name: displayName }),
      {
        kind: 'error',
        title: t('editor.share.removeCollaborator'),
        confirmLabel: t('editor.share.remove'),
        cancelLabel: t('common.cancel'),
        danger: true,
      }
    );

    if (!confirmed) return;

    setRemoving(userId);
    try {
      await removeCollaborator(currentProject.id, userId);
      setCollaborators(prev => prev.filter(c => c.user_id !== userId));
      showMessageDialog(
        t('editor.share.removedSuccess', { name: displayName }),
        { kind: 'success', title: t('editor.share.removed') }
      );
    } catch (err) {
      const e = err as { response?: { status?: number; data?: { detail?: string } } };
      const status = e?.response?.status;
      const detail = e?.response?.data?.detail;
      if (status === 403) {
        showMessageDialog(t('editor.share.noPermissionRemove'), { kind: 'error', title: t('common.error') });
      } else if (status === 404) {
        showMessageDialog(t('editor.share.collaboratorNotFound'), { kind: 'error', title: t('common.error') });
      } else {
        showMessageDialog(detail || t('editor.share.removeFailed'), { kind: 'error', title: t('common.error') });
      }
      // Revert optimistic update on error
      const data = await getCollaborators(currentProject.id);
      setCollaborators(data);
    } finally {
      setRemoving(null);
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
        <h2 style={styles.title}>{t('editor.share.title')}</h2>

        {/* Three-option visibility picker */}
        <div style={styles.visibilityList}>
          {options.map((opt) => {
            const isActive = active === opt.value;
            const isSaving = savingTo === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => handlePick(opt.value)}
                disabled={isSaving}
                style={{
                  ...styles.visibilityOption,
                  borderColor: isActive ? '#0e639c' : 'var(--wb-6)',
                  background: isActive ? 'rgba(14,99,156,0.12)' : 'var(--wb-2)',
                  opacity: isSaving ? 0.6 : 1,
                  cursor: isSaving ? 'wait' : 'pointer',
                }}
              >
                <div style={styles.optionHead}>
                  <span style={styles.optionLabel}>{opt.label}</span>
                  {opt.badge && (
                    <span style={styles.badge}>{opt.badge}</span>
                  )}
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

        {error && <div style={styles.warning}>{error}</div>}

        {/* Share link */}
        <div style={styles.linkRow}>
          <input
            type="text"
            value={shareUrl}
            readOnly
            style={styles.linkInput}
            onClick={(e) => (e.target as HTMLInputElement).select()}
          />
          <button onClick={handleCopy} style={styles.copyBtn}>
            {copied ? (
              <svg
                width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="#4ade80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              t('editor.share.copy')
            )}
          </button>
        </div>

        {active === 'private' && (
          <div style={styles.warning}>{t('editor.share.privateWarning')}</div>
        )}

        {/* Collaborator management */}
        <div style={styles.collaboratorSection}>
          <h3 style={styles.sectionTitle}>{t('editor.share.collaborators')}</h3>

          {/* Invite form */}
          <div style={styles.inviteForm}>
            <div style={styles.inviteSearchWrapper}>
              <input
                type="text"
                value={inviteSearch}
                onChange={(e) => {
                  setInviteSearch(e.target.value);
                  handleSearchUsers(e.target.value);
                }}
                placeholder={t('editor.share.invitePlaceholder')}
                style={styles.inviteInput}
                disabled={inviting}
              />
              {searching && <span style={styles.searchSpinner} />}
            </div>
            {searchResults.length > 0 && (
              <div style={styles.searchResults}>
                {searchResults.map((user) => (
                  <button
                    key={user.id}
                    onClick={() => handleInvite(user)}
                    disabled={inviting}
                    style={styles.searchResultItem}
                  >
                    <div style={styles.searchResultInfo}>
                      <span style={styles.searchResultName}>{user.username}</span>
                      <span style={styles.searchResultEmail}>{user.email}</span>
                    </div>
                    <span style={styles.inviteButton}>{t('editor.share.invite')}</span>
                  </button>
                ))}
              </div>
            )}

          {/* Collaborator list */}
          <div style={styles.collaboratorList}>
            {renderCollaboratorList()}
          </div>
        </div>

      </div>

        {active === 'private' && (
          <div style={styles.warning}>{t('editor.share.privateWarning')}</div>
        )}

        <div style={styles.actions}>
          <button onClick={onClose} style={styles.closeBtn}>
            {t('editor.share.close')}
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
  visibilityList: { display: 'flex', flexDirection: 'column', gap: 6 },
  visibilityOption: {
    textAlign: 'left',
    padding: '10px 12px',
    borderRadius: 6,
    border: '1px solid var(--wb-6)',
    background: 'var(--wb-2)',
    color: 'var(--wb-12)',
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    transition: 'all .12s ease',
  },
  optionHead: { display: 'flex', alignItems: 'center', gap: 8 },
  optionLabel: { fontWeight: 600, fontSize: 13, color: 'var(--wb-13)' },
  optionHint: { fontSize: 11, color: 'var(--wb-10)', lineHeight: 1.4 },
  badge: {
    fontSize: 10,
    background: '#0e639c',
    color: 'var(--color-fg-on-action)',
    padding: '1px 6px',
    borderRadius: 3,
    fontWeight: 600,
  },
  linkRow: { display: 'flex', gap: 6 },
  linkInput: {
    flex: 1, background: 'var(--wb-2)', border: '1px solid var(--wb-7)', borderRadius: 4,
    padding: '8px 10px', color: '#4fc3f7', fontSize: 13,
    fontFamily: 'monospace', outline: 'none',
  },
  copyBtn: {
    background: '#0e639c', border: 'none', borderRadius: 4, color: 'var(--color-fg-on-action)',
    padding: '8px 16px', fontSize: 13, cursor: 'pointer', fontWeight: 500,
    display: 'flex', alignItems: 'center',
  },
  warning: {
    background: 'var(--color-feedback-warning-soft)', border: '1px solid #f59e0b44', borderRadius: 4,
    color: '#f59e0b', padding: '8px 12px', fontSize: 12,
  },
  actions: { display: 'flex', justifyContent: 'flex-end' },
  closeBtn: {
    background: 'transparent', border: '1px solid var(--wb-8)', borderRadius: 4,
    color: 'var(--wb-12)', padding: '8px 16px', fontSize: 13, cursor: 'pointer',
  },

  // Collaborator section styles
  collaboratorSection: {
    borderTop: '1px solid var(--wb-6)',
    paddingTop: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  sectionTitle: {
    margin: 0,
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--wb-12)',
  },
  inviteForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  inviteSearchWrapper: {
    position: 'relative',
  },
  inviteInput: {
    width: '100%',
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 6,
    padding: '10px 12px',
    fontSize: 13,
    color: 'var(--wb-12)',
    outline: 'none',
  },
  searchSpinner: {
    position: 'absolute',
    right: 12,
    top: '50%',
    transform: 'translateY(-50%)',
    width: 16,
    height: 16,
    border: '2px solid var(--wb-6)',
    borderTopColor: '#0e639c',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  searchResults: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    maxHeight: 200,
    overflowY: 'auto',
    border: '1px solid var(--wb-6)',
    borderRadius: 6,
    background: 'var(--wb-2)',
  },
  searchResultItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 12px',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--wb-12)',
    textAlign: 'left',
    width: '100%',
  },
  searchResultInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  searchResultName: {
    fontWeight: 600,
    fontSize: 13,
    color: 'var(--wb-13)',
  },
  searchResultEmail: {
    fontSize: 11,
    color: 'var(--wb-10)',
  },
  inviteButton: {
    background: '#0e639c',
    color: 'var(--color-fg-on-action)',
    border: 'none',
    borderRadius: 4,
    padding: '4px 10px',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
  },
  collaboratorList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  loading: {
    textAlign: 'center',
    padding: '1rem',
    color: 'var(--wb-10)',
    fontSize: 13,
  },
  emptyCollaborators: {
    textAlign: 'center',
    padding: '1rem',
    color: 'var(--wb-9)',
    fontSize: 13,
  },
  collaboratorItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 12px',
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-6)',
    borderRadius: 6,
  },
  collaboratorInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  collaboratorName: {
    fontSize: 13,
    color: 'var(--wb-13)',
    fontWeight: 500,
  },
  ownerBadge: {
    background: '#0e639c',
    color: 'var(--color-fg-on-action)',
    fontSize: 9,
    fontWeight: 600,
    padding: '1px 6px',
    borderRadius: 3,
  },
  collaboratorActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  permissionSelect: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-7)',
    borderRadius: 4,
    padding: '4px 8px',
    fontSize: 12,
    color: 'var(--wb-12)',
    cursor: 'pointer',
  },
  removeButton: {
    background: 'transparent',
    border: 'none',
    color: 'var(--wb-9)',
    padding: '4px',
    borderRadius: 4,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButtonHover: {
    color: '#f44747',
  },
};