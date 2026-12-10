/**
 * CollabProvider — Yjs + WebRTC collaboration provider.
 *
 * Manages:
 * - Yjs Doc (CRDT document for shared state)
 * - WebRTC provider (P2P signaling via simple-peer)
 * - Awareness (cursors, selections, presence)
 * - Connection lifecycle (connect, disconnect, reconnect)
 *
 * Architecture:
 *   Each project gets one CollabProvider instance.
 *   The provider is created when entering a collaborative session
 *   and destroyed when leaving.
 *
 * Signaling:
 *   Uses y-webrtc's built-in signaling via a public signaling server.
 *   For production, deploy your own signaling server (y-webrtc supports
 *   custom signaling URLs).
 */

import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import * as awarenessProtocol from 'y-protocols/awareness.js';
import type { Awareness } from 'y-protocols/awareness.js';

export interface CollabUser {
  id: string;
  name: string;
  color: string;
  avatar?: string;
}

export interface CollabCursor {
  user: CollabUser;
  position: { x: number; y: number } | null;
  selection: { start: number; end: number } | null;
  lastActive: number;
}

export interface CollabState {
  connected: boolean;
  peers: number;
  users: Map<string, CollabUser>;
  cursors: Map<string, CollabCursor>;
  synced: boolean;
}

type CollabEventType =
  | 'connected'
  | 'disconnected'
  | 'peer-joined'
  | 'peer-left'
  | 'user-joined'
  | 'user-left'
  | 'cursor-update'
  | 'selection-update'
  | 'sync'
  | 'error';

type CollabEventListener = (event: { type: CollabEventType; data: any }) => void;

export class CollabProvider {
  private doc: Y.Doc;
  private provider: WebrtcProvider | null = null;
  private awareness: Awareness;
  private projectId: string;
  private user: CollabUser;
  private listeners: Set<CollabEventListener> = new Set();
  private state: CollabState = {
    connected: false,
    peers: 0,
    users: new Map(),
    cursors: new Map(),
    synced: false,
  };
  private localCursor: CollabCursor | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 2000;

  // Shared Yjs types for the project
  public readonly codeMap: Y.Map<string>; // fileId -> code content
  public readonly componentsArray: Y.Array<any>; // circuit components
  public readonly wiresArray: Y.Array<any>; // circuit wires
  public readonly boardsArray: Y.Array<any>; // board instances
  public readonly metadataMap: Y.Map<any>; // project metadata (name, description, etc.)

  constructor(projectId: string, user: CollabUser) {
    this.projectId = projectId;
    this.user = user;

    // Create Yjs document
    this.doc = new Y.Doc();

    // Initialize shared types
    this.codeMap = this.doc.getMap('code');
    this.componentsArray = this.doc.getArray('components');
    this.wiresArray = this.doc.getArray('wires');
    this.boardsArray = this.doc.getArray('boards');
    this.metadataMap = this.doc.getMap('metadata');

    // Initialize awareness
    this.awareness = new awarenessProtocol.Awareness(this.doc);
    this.awareness.setLocalState({
      user: this.user,
      cursor: null,
      selection: null,
    });

    // Listen to awareness changes
    this.awareness.on('change', () => this.handleAwarenessChange());

    // Listen to connection status
    this.doc.on('sync', (isSynced: boolean) => {
      this.state.synced = isSynced;
      this.emit('sync', { synced: isSynced });
    });
  }

  /**
   * Connect to the collaboration session via WebRTC.
   * Creates the WebrtcProvider with the project room name.
   */
  connect(signalingUrl?: string): void {
    if (this.provider) return; // Already connected

    const roomName = `velxio-${this.projectId}`;

    this.provider = new WebrtcProvider(roomName, this.doc, {
      signaling: signalingUrl || ['wss://signaling.yjs.dev', 'wss://y-webrtc-signaling.herokuapp.com'],
      maxConns: 20,
      password: undefined, // Could add room password for private projects
    });

    // Connection status
    this.provider.on('status', (event: { status: string }) => {
      const connected = event.status === 'connected';
      this.state.connected = connected;
      this.state.peers = this.provider?.getPeers().size || 0;

      if (connected) {
        this.reconnectAttempts = 0;
        this.emit('connected', {});
        this.broadcastLocalState();
      } else {
        this.emit('disconnected', {});
        this.handleDisconnect();
      }
    });

    // Peer events
    this.provider.on('peer-join', (peerId: string) => {
      this.state.peers = this.provider?.getPeers().size || 0;
      this.emit('peer-joined', { peerId });
    });

    this.provider.on('peer-leave', (peerId: string) => {
      this.state.peers = this.provider?.getPeers().size || 0;
      this.emit('peer-left', { peerId });
    });

    // Awareness already handles user join/leave via 'change' event
  }

  /**
   * Disconnect from the collaboration session.
   */
  disconnect(): void {
    if (!this.provider) return;

    this.provider.destroy();
    this.provider = null;
    this.state.connected = false;
    this.state.peers = 0;
    this.state.users.clear();
    this.state.cursors.clear();
    this.emit('disconnected', {});
  }

  /**
   * Update local cursor position.
   */
  updateCursor(x: number, y: number): void {
    if (!this.localCursor) {
      this.localCursor = {
        user: this.user,
        position: { x, y },
        selection: null,
        lastActive: Date.now(),
      };
    } else {
      this.localCursor.position = { x, y };
      this.localCursor.lastActive = Date.now();
    }
    this.broadcastLocalState();
  }

  /**
   * Update local text selection (for code editor).
   */
  updateSelection(start: number, end: number): void {
    if (!this.localCursor) {
      this.localCursor = {
        user: this.user,
        position: null,
        selection: { start, end },
        lastActive: Date.now(),
      };
    } else {
      this.localCursor.selection = { start, end };
      this.localCursor.lastActive = Date.now();
    }
    this.broadcastLocalState();
  }

  /**
   * Clear local cursor/selection (e.g., when user leaves editor).
   */
  clearCursor(): void {
    if (this.localCursor) {
      this.localCursor.position = null;
      this.localCursor.selection = null;
      this.broadcastLocalState();
    }
  }

  /**
   * Broadcast local awareness state to peers.
   */
  private broadcastLocalState(): void {
    this.awareness.setLocalState({
      user: this.user,
      cursor: this.localCursor?.position || null,
      selection: this.localCursor?.selection || null,
    });
  }

  /**
   * Handle awareness changes (remote users joining/leaving, cursor updates).
   */
  private handleAwarenessChange(): void {
    const states = this.awareness.getStates();

    // Clear old users/cursors
    const activeUsers = new Map<string, CollabUser>();
    const activeCursors = new Map<string, CollabCursor>();

    states.forEach((state, clientId) => {
      if (!state || clientId === this.awareness.clientID) return;

      const user = state.user as CollabUser;
      if (user) {
        activeUsers.set(clientId, user);
        activeCursors.set(clientId, {
          user,
          position: state.cursor || null,
          selection: state.selection || null,
          lastActive: Date.now(),
        });
      }
    });

    // Detect new users
    for (const [clientId, user] of activeUsers) {
      if (!this.state.users.has(clientId)) {
        this.emit('user-joined', { clientId, user });
      }
    }

    // Detect left users
    for (const clientId of this.state.users.keys()) {
      if (!activeUsers.has(clientId)) {
        this.emit('user-left', { clientId });
      }
    }

    this.state.users = activeUsers;
    this.state.cursors = activeCursors;
    this.emit('cursor-update', { cursors: this.state.cursors });
  }

  /**
   * Handle disconnection with auto-reconnect.
   */
  private handleDisconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      setTimeout(() => {
        this.connect();
      }, this.reconnectDelay * this.reconnectAttempts);
    }
  }

  /**
   * Event emitter methods.
   */
  on(listener: CollabEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(type: CollabEventType, data: any): void {
    this.listeners.forEach((listener) => {
      try {
        listener({ type, data });
      } catch (e) {
        console.error('[CollabProvider] Listener error:', e);
      }
    });
  }

  /**
   * Get current collaboration state.
   */
  getState(): CollabState {
    return { ...this.state };
  }

  /**
   * Get Yjs Doc for direct manipulation.
   */
  getDoc(): Y.Doc {
    return this.doc;
  }

  /**
   * Get awareness instance for advanced usage.
   */
  getAwareness(): Awareness {
    return this.awareness;
  }

  /**
   * Destroy the provider and clean up.
   */
  destroy(): void {
    this.disconnect();
    this.doc.destroy();
    this.listeners.clear();
  }
}

/**
 * Factory for creating CollabProvider instances.
 * Ensures single instance per project.
 */
const providerInstances = new Map<string, CollabProvider>();

export function createCollabProvider(projectId: string, user: CollabUser): CollabProvider {
  const key = `${projectId}-${user.id}`;
  let provider = providerInstances.get(key);

  if (!provider) {
    provider = new CollabProvider(projectId, user);
    providerInstances.set(key, provider);
  }

  return provider;
}

export function getCollabProvider(projectId: string, userId: string): CollabProvider | undefined {
  return providerInstances.get(`${projectId}-${userId}`);
}

export function destroyCollabProvider(projectId: string, userId: string): void {
  const key = `${projectId}-${userId}`;
  const provider = providerInstances.get(key);
  if (provider) {
    provider.destroy();
    providerInstances.delete(key);
  }
}