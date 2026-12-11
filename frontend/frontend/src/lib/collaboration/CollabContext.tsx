import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { useProjectStore } from '../../store/useProjectStore';
import {
  CollabProvider,
  createCollabProvider,
  type CollabUser,
  type CollabState,
  type CollabCursor,
} from './CollabProvider';

/**
 * Generate a consistent color for a user based on their ID.
 */
function getUserColor(userId: string): string {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#FFE66D', '#95E1D3', '#FFA07A',
    '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9', '#F8B500',
    '#00CED1', '#FF69B4',
  ];
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

interface CollabContextValue {
  provider: CollabProvider | null;
  state: CollabState;
  connect: (signalingUrl?: string) => void;
  disconnect: () => void;
  updateCursor: (x: number, y: number) => void;
  updateSelection: (start: number, end: number) => void;
  clearCursor: () => void;
  getRemoteCursors: () => CollabCursor[];
  getRemoteUsers: () => CollabUser[];
  isConnected: boolean;
  isSynced: boolean;
}

const CollabContext = createContext<CollabContextValue | null>(null);

/**
 * CollabProviderWrapper — creates a single CollabProvider per project
 * and exposes its state/actions via React context.
 *
 * Place this at the project level (e.g., in EditorPage) so both
 * CodeEditor and SimulatorCanvas can share the same Yjs Doc and WebRTC connection.
 */
interface CollabProviderWrapperProps {
  projectId: string;
  autoConnect?: boolean;
  signalingUrl?: string;
  children: React.ReactNode;
}

export function CollabProviderWrapper({
  projectId,
  autoConnect = true,
  signalingUrl,
  children,
}: CollabProviderWrapperProps) {
  const authUser = useAuthStore((s) => s.user);
  // Force usage to prevent minifier from eliminating the binding (OSS: always null)
  void authUser;
  const [provider, setProvider] = useState<CollabProvider | null>(null);
  const [state, setState] = useState<CollabState>({
    connected: false,
    peers: 0,
    users: new Map(),
    cursors: new Map(),
    synced: false,
  });
  const unsubscribersRef = useRef<(() => void)[]>([]);

  useEffect(() => {
    if (!authUser || !projectId) {
      if (provider) {
        provider.disconnect();
      }
      setProvider(null);
      setState({
        connected: false,
        peers: 0,
        users: new Map(),
        cursors: new Map(),
        synced: false,
      });
      return;
    }

    const user: CollabUser = {
      id: authUser.id,
      name: authUser.username || authUser.email || 'Anonymous',
      color: getUserColor(authUser.id),
    };

    const collabProvider = createCollabProvider(projectId, user);
    setProvider(collabProvider);

    const unsub = collabProvider.on(({ type, data }) => {
      switch (type) {
        case 'connected':
          setState((s) => ({ ...s, connected: true }));
          break;
        case 'disconnected':
          setState((s) => ({ ...s, connected: false, peers: 0 }));
          break;
        case 'peer-joined':
        case 'peer-left':
          setState((s) => ({ ...s, peers: collabProvider.getState().peers }));
          break;
        case 'user-joined':
          setState((s) => ({ ...s, users: collabProvider.getState().users }));
          break;
        case 'user-left':
          setState((s) => ({ ...s, users: collabProvider.getState().users }));
          break;
        case 'cursor-update':
          setState((s) => ({ ...s, cursors: collabProvider.getState().cursors }));
          break;
        case 'sync':
          setState((s) => ({ ...s, synced: data.synced }));
          break;
      }
    });
    unsubscribersRef.current.push(unsub);

    setState(collabProvider.getState());

    if (autoConnect) {
      collabProvider.connect(signalingUrl);
    }

    return () => {
      unsubscribersRef.current.forEach((unsub) => unsub());
      unsubscribersRef.current = [];
      collabProvider.disconnect();
    };
  }, [projectId, authUser?.id, autoConnect, signalingUrl]);

  const connect = useCallback(() => {
    provider?.connect(signalingUrl);
  }, [provider, signalingUrl]);

  const disconnect = useCallback(() => {
    provider?.disconnect();
  }, [provider]);

  const updateCursor = useCallback((x: number, y: number) => {
    provider?.updateCursor(x, y);
  }, [provider]);

  const updateSelection = useCallback((start: number, end: number) => {
    provider?.updateSelection(start, end);
  }, [provider]);

  const clearCursor = useCallback(() => {
    provider?.clearCursor();
  }, [provider]);

  const getRemoteCursors = useCallback((): CollabCursor[] => {
    return Array.from(state.cursors.values());
  }, [state.cursors]);

  const getRemoteUsers = useCallback((): CollabUser[] => {
    return Array.from(state.users.values());
  }, [state.users]);

  const value: CollabContextValue = {
    provider,
    state,
    connect,
    disconnect,
    updateCursor,
    updateSelection,
    clearCursor,
    getRemoteCursors,
    getRemoteUsers,
    isConnected: state.connected,
    isSynced: state.synced,
  };

  return <CollabContext.Provider value={value}>{children}</CollabContext.Provider>;
}

export function useCollabContext(): CollabContextValue {
  const context = useContext(CollabContext);
  if (!context) {
    throw new Error('useCollabContext must be used within a CollabProviderWrapper');
  }
  return context;
}