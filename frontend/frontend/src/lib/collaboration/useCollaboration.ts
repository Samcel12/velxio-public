/**
 * useCollaboration — React hook for Yjs collaboration.
 *
 * Provides:
 * - CollabProvider instance management (lifecycle)
 * - Connection state (connected, peers, synced)
 * - User presence (cursors, selections)
 * - Shared Yjs types (code, components, wires)
 * - Actions (updateCursor, updateSelection, connect, disconnect)
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import {
  CollabProvider,
  createCollabProvider,
  destroyCollabProvider,
  type CollabUser,
  type CollabState,
  type CollabCursor,
} from './CollabProvider';

export interface UseCollaborationOptions {
  projectId: string;
  autoConnect?: boolean;
  signalingUrl?: string;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onUserJoin?: (user: CollabUser) => void;
  onUserLeave?: (userId: string) => void;
}

export interface UseCollaborationReturn {
  // State
  state: CollabState;
  provider: CollabProvider | null;

  // Shared Yjs types (for direct manipulation)
  codeMap: Y.Map<string> | null;
  componentsArray: Y.Array<any> | null;
  wiresArray: Y.Array<any> | null;
  boardsArray: Y.Array<any> | null;
  metadataMap: Y.Map<any> | null;

  // Actions
  connect: () => void;
  disconnect: () => void;
  updateCursor: (x: number, y: number) => void;
  updateSelection: (start: number, end: number) => void;
  clearCursor: () => void;

  // Helpers
  getRemoteCursors: () => CollabCursor[];
  getRemoteUsers: () => CollabUser[];
  isConnected: boolean;
  isSynced: boolean;
}

// Import Y for types
import * as Y from 'yjs';

export function useCollaboration(options: UseCollaborationOptions): UseCollaborationReturn {
  const { projectId, autoConnect = true, signalingUrl, onConnect, onDisconnect, onUserJoin, onUserLeave } = options;
  const authUser = useAuthStore((s) => s.user);
  // Force usage to prevent minifier from eliminating the binding (OSS: always null)
  void authUser;

  const [state, setState] = useState<CollabState>({
    connected: false,
    peers: 0,
    users: new Map(),
    cursors: new Map(),
    synced: false,
  });

  const providerRef = useRef<CollabProvider | null>(null);
  const unsubscribersRef = useRef<(() => void)[]>([]);

  // Create or get provider when projectId/user changes
  useEffect(() => {
    if (!authUser) return;

    const user: CollabUser = {
      id: authUser.id,
      name: authUser.username || authUser.email || 'Anonymous',
      color: getUserColor(authUser.id),
    };

    const provider = createCollabProvider(projectId, user);
    providerRef.current = provider;

    // Subscribe to provider events
    const unsub = provider.on(({ type, data }) => {
      switch (type) {
        case 'connected':
          setState((s) => ({ ...s, connected: true }));
          onConnect?.();
          break;
        case 'disconnected':
          setState((s) => ({ ...s, connected: false, peers: 0 }));
          onDisconnect?.();
          break;
        case 'peer-joined':
        case 'peer-left':
          setState((s) => ({ ...s, peers: provider.getState().peers }));
          break;
        case 'user-joined':
          setState((s) => ({ ...s, users: provider.getState().users }));
          onUserJoin?.(data.user);
          break;
        case 'user-left':
          setState((s) => ({ ...s, users: provider.getState().users }));
          onUserLeave?.(data.clientId);
          break;
        case 'cursor-update':
          setState((s) => ({ ...s, cursors: provider.getState().cursors }));
          break;
        case 'sync':
          setState((s) => ({ ...s, synced: data.synced }));
          break;
      }
    });
    unsubscribersRef.current.push(unsub);

    // Initial state sync
    setState(provider.getState());

    // Auto-connect
    if (autoConnect) {
      provider.connect(signalingUrl);
    }

    return () => {
      // Cleanup
      unsubscribersRef.current.forEach((unsub) => unsub());
      unsubscribersRef.current = [];
      provider.disconnect();
      // Don't destroy here - keep for potential reuse
      // destroyCollabProvider(projectId, user.id);
    };
  }, [projectId, authUser?.id, autoConnect, signalingUrl, onConnect, onDisconnect, onUserJoin, onUserLeave]);

  // Actions
  const connect = useCallback(() => {
    providerRef.current?.connect(signalingUrl);
  }, [signalingUrl]);

  const disconnect = useCallback(() => {
    providerRef.current?.disconnect();
  }, []);

  const updateCursor = useCallback((x: number, y: number) => {
    providerRef.current?.updateCursor(x, y);
  }, []);

  const updateSelection = useCallback((start: number, end: number) => {
    providerRef.current?.updateSelection(start, end);
  }, []);

  const clearCursor = useCallback(() => {
    providerRef.current?.clearCursor();
  }, []);

  // Helpers
  const getRemoteCursors = useCallback((): CollabCursor[] => {
    return Array.from(state.cursors.values());
  }, [state.cursors]);

  const getRemoteUsers = useCallback((): CollabUser[] => {
    return Array.from(state.users.values());
  }, [state.users]);

  return {
    // State
    state,
    provider: providerRef.current,

    // Shared Yjs types
    codeMap: providerRef.current?.codeMap || null,
    componentsArray: providerRef.current?.componentsArray || null,
    wiresArray: providerRef.current?.wiresArray || null,
    boardsArray: providerRef.current?.boardsArray || null,
    metadataMap: providerRef.current?.metadataMap || null,

    // Actions
    connect,
    disconnect,
    updateCursor,
    updateSelection,
    clearCursor,

    // Helpers
    getRemoteCursors,
    getRemoteUsers,
    isConnected: state.connected,
    isSynced: state.synced,
  };
}

/**
 * Generate a consistent color for a user based on their ID.
 */
function getUserColor(userId: string): string {
  const colors = [
    '#FF6B6B', // Red
    '#4ECDC4', // Teal
    '#FFE66D', // Yellow
    '#95E1D3', // Mint
    '#FFA07A', // Light salmon
    '#98D8C8', // Seafoam
    '#F7DC6F', // Gold
    '#BB8FCE', // Lavender
    '#85C1E9', // Sky blue
    '#F8B500', // Amber
    '#00CED1', // Dark turquoise
    '#FF69B4', // Hot pink
  ];

  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}