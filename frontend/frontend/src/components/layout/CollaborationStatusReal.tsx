import React from 'react';
import { useTranslation } from 'react-i18next';
import { useCollabContext } from '../../lib/collaboration';
import type { CollabState } from '../../lib/collaboration';

const STATUS_COLORS = {
  connected: '#4ade80',
  connecting: '#f59e0b',
  disconnected: '#f44747',
  error: '#f44747',
} as const;

const STATUS_ICONS = {
  connected: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  connecting: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite' }}>
      <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
      <path d="M12 2a10 10 0 0 1 10 10" strokeOpacity="1" />
    </svg>
  ),
  disconnected: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" />
      <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" />
      <path d="M10.71 5.05A16 16 0 0 1 22.58 9" />
      <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" />
      <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
      <line x1="12" y1="20" x2="12.01" y2="20" />
    </svg>
  ),
  error: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  ),
};

/**
 * CollaborationStatusReal — displays real collaboration state from Yjs/WebRTC.
 * Uses useCollabContext to get actual connection state.
 *
 * Will be used in:
 * - EditorPage.tsx (toolbar) - replacing CollaborationIndicator
 * - TeacherDashboardPage.tsx, StudentDashboardPage.tsx, ExerciseEditorPage.tsx, SubmissionGradingPage.tsx - replacing mock state
 */
export const CollaborationStatusReal: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { t } = useTranslation();
  const { state, connect, disconnect, isConnected } = useCollabContext();

  const status = state.connected
    ? 'connected'
    : state.synced
    ? 'connecting'
    : 'disconnected';

  const color = STATUS_COLORS[status];
  const icon = STATUS_ICONS[status];

  const userCount = state.users.size;

  if (compact) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          borderRadius: 12,
          background: `${color}15`,
          border: `1px solid ${color}40`,
        }}
        title={t(`editor.collaboration.${status}`)}
      >
        <span style={{ color, display: 'flex' }}>{icon}</span>
        <span style={{ color, fontSize: 11, fontWeight: 600 }}>
          {t(`editor.collaboration.${status}`)}
        </span>
        {state.peers > 0 && (
          <span style={{ color: 'var(--wb-10)', fontSize: 10 }}>
            ({state.peers})
          </span>
        )}
        {!isConnected && (
          <button
            onClick={connect}
            style={{
              marginLeft: 4,
              padding: '2px 6px',
              fontSize: 10,
              background: 'var(--color-action-primary)',
              color: 'white',
              border: 'none',
              borderRadius: 4,
              cursor: 'pointer',
            }}
          >
            {t('editor.collaboration.connect')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: '12px 16px',
        borderRadius: 8,
        background: 'var(--wb-2)',
        border: `1px solid ${color}40`,
        minWidth: 200,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ color, fontSize: 14 }}>{icon}</span>
        <span style={{ color, fontWeight: 600, fontSize: 13 }}>
          {t(`editor.collaboration.${status}`)}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--wb-10)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{t('editor.collaboration.peersLabel')}</span>
          <span style={{ color: 'var(--wb-12)', fontWeight: 500 }}>{state.peers}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{t('editor.collaboration.collaboratorsLabel')}</span>
          <span style={{ color: 'var(--wb-12)', fontWeight: 500 }}>{userCount}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{t('editor.collaboration.syncedLabel')}</span>
          <span style={{ color: state.synced ? '#4ade80' : '#f59e0b', fontWeight: 500 }}>
            {state.synced ? t('editor.collaboration.synced') : t('editor.collaboration.syncing')}
          </span>
        </div>
      </div>

      {state.peers > 0 && (
        <div style={{ marginTop: 4, paddingTop: 8, borderTop: '1px solid var(--wb-6)' }}>
          <div style={{ fontSize: 11, color: 'var(--wb-9)', marginBottom: 4 }}>
            {t('editor.collaboration.activeCollaborators')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {Array.from(state.users.values()).map((user) => (
              <span
                key={user.id}
                style={{
                  fontSize: 10,
                  color: 'var(--wb-12)',
                  background: `${user.color}30`,
                  padding: '2px 6px',
                  borderRadius: 4,
                }}
              >
                {user.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {!isConnected && (
        <button
          onClick={connect}
          style={{
            marginTop: 8,
            padding: '8px 12px',
            background: 'var(--color-action-primary)',
            color: 'white',
            border: 'none',
            borderRadius: 6,
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 500,
          }}
        >
          {t('editor.collaboration.connect')}
        </button>
      )}

      {isConnected && (
        <button
          onClick={disconnect}
          style={{
            marginTop: 8,
            padding: '8px 12px',
            background: 'var(--wb-3)',
            color: 'var(--wb-12)',
            border: '1px solid var(--wb-7)',
            borderRadius: 6,
            cursor: 'pointer',
            fontSize: 12,
          }}
        >
          {t('editor.collaboration.disconnect')}
        </button>
      )}
    </div>
  );
};

/**
 * CollaborationIndicatorReal — compact indicator for header toolbar with real state.
 * Will replace CollaborationIndicator in EditorPage.tsx unifiedToolbar
 */
export const CollaborationIndicatorReal: React.FC<{
  onClick?: () => void;
}> = ({ onClick }) => {
  const { t } = useTranslation();
  const { state, connect, isConnected } = useCollabContext();

  const status = state.connected
    ? 'connected'
    : state.synced
    ? 'connecting'
    : 'disconnected';

  const color = STATUS_COLORS[status];
  const icon = STATUS_ICONS[status];

  return (
    <button
      onClick={onClick ?? (isConnected ? undefined : connect)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 10px',
        borderRadius: 12,
        background: `${color}15`,
        border: `1px solid ${color}40`,
        cursor: onClick || !isConnected ? 'pointer' : 'default',
        transition: 'all 0.15s',
      }}
      title={t(`editor.collaboration.${status}`) + (state.peers > 0 ? ` (${state.peers} ${t('editor.collaboration.peersShort')})` : '')}
    >
      <span style={{ color, display: 'flex' }}>{icon}</span>
      {state.peers > 0 && (
        <span style={{ color, fontSize: 11, fontWeight: 600 }}>
          {state.peers}
        </span>
      )}
    </button>
  );
};