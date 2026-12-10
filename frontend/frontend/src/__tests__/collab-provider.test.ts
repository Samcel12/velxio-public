import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CollabProvider, createCollabProvider, destroyCollabProvider, getCollabProvider, type CollabUser } from '../lib/collaboration/CollabProvider';

// Mock yjs and y-webrtc
vi.mock('yjs', () => {
  const mockDoc = {
    getMap: vi.fn(() => new Map()),
    getArray: vi.fn(() => []),
    on: vi.fn(),
    destroy: vi.fn(),
  };
  return {
    Doc: vi.fn(() => mockDoc),
  };
});

vi.mock('y-webrtc', () => ({
  WebrtcProvider: vi.fn(() => ({
    on: vi.fn(),
    destroy: vi.fn(),
    getPeers: vi.fn(() => new Map()),
  })),
}));

vi.mock('y-protocols/awareness.js', () => ({
  Awareness: vi.fn(() => ({
    setLocalState: vi.fn(),
    getStates: vi.fn(() => new Map()),
    on: vi.fn(),
    clientID: 1,
  })),
}));

describe('CollabProvider', () => {
  const mockUser: CollabUser = {
    id: 'user-123',
    name: 'Test User',
    color: '#FF6B6B',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Clear the singleton instances
    destroyCollabProvider('project-1', 'user-123');
  });

  afterEach(() => {
    destroyCollabProvider('project-1', 'user-123');
  });

  it('creates a CollabProvider instance', () => {
    const provider = new CollabProvider('project-1', mockUser);
    expect(provider).toBeInstanceOf(CollabProvider);
    expect(provider.getState().connected).toBe(false);
    expect(provider.getState().peers).toBe(0);
    expect(provider.getState().synced).toBe(false);
  });

  it('returns shared Yjs types', () => {
    const provider = new CollabProvider('project-1', mockUser);
    expect(provider.codeMap).toBeDefined();
    expect(provider.componentsArray).toBeDefined();
    expect(provider.wiresArray).toBeDefined();
    expect(provider.boardsArray).toBeDefined();
    expect(provider.metadataMap).toBeDefined();
  });

  it('connects and emits connected event', () => {
    const provider = new CollabProvider('project-1', mockUser);
    const events: any[] = [];
    const unsubscribe = provider.on((event) => events.push(event));

    provider.connect();

    // Simulate connection
    const webRTCProvider = (provider as any).provider;
    const statusHandler = webRTCProvider.on.mock.calls.find((c: any) => c[0] === 'status')?.[1];
    if (statusHandler) {
      statusHandler({ status: 'connected' });
    }

    expect(events.some((e) => e.type === 'connected')).toBe(true);
    unsubscribe();
  });

  it('disconnects and cleans up state', () => {
    const provider = new CollabProvider('project-1', mockUser);
    provider.connect();
    provider.disconnect();

    expect(provider.getState().connected).toBe(false);
    expect(provider.getState().peers).toBe(0);
    expect(provider.getState().users.size).toBe(0);
    expect(provider.getState().cursors.size).toBe(0);
  });

  it('updates local cursor and broadcasts', () => {
    const provider = new CollabProvider('project-1', mockUser);
    const awareness = provider.getAwareness();
    const setLocalStateSpy = vi.spyOn(awareness, 'setLocalState');

    provider.updateCursor(100, 200);

    expect(setLocalStateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { x: 100, y: 200 },
      })
    );
  });

  it('updates local selection and broadcasts', () => {
    const provider = new CollabProvider('project-1', mockUser);
    const awareness = provider.getAwareness();
    const setLocalStateSpy = vi.spyOn(awareness, 'setLocalState');

    provider.updateSelection(10, 20);

    expect(setLocalStateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        selection: { start: 10, end: 20 },
      })
    );
  });

  it('clears cursor', () => {
    const provider = new CollabProvider('project-1', mockUser);
    const awareness = provider.getAwareness();
    const setLocalStateSpy = vi.spyOn(awareness, 'setLocalState');

    provider.updateCursor(100, 200);
    provider.clearCursor();

    expect(setLocalStateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: null,
        selection: null,
      })
    );
  });

  it('destroys properly', () => {
    const provider = new CollabProvider('project-1', mockUser);
    provider.connect();
    provider.destroy();

    expect(provider.getState().connected).toBe(false);
  });
});

describe('Factory functions', () => {
  const mockUser: CollabUser = {
    id: 'user-123',
    name: 'Test User',
    color: '#FF6B6B',
  };

  afterEach(() => {
    destroyCollabProvider('project-1', 'user-123');
  });

  it('creates and caches provider instances', () => {
    const provider1 = createCollabProvider('project-1', mockUser);
    const provider2 = createCollabProvider('project-1', mockUser);

    expect(provider1).toBe(provider2);
  });

  it('returns cached provider', () => {
    createCollabProvider('project-1', mockUser);
    const provider = getCollabProvider('project-1', 'user-123');

    expect(provider).toBeDefined();
  });

  it('destroys and removes from cache', () => {
    createCollabProvider('project-1', mockUser);
    destroyCollabProvider('project-1', 'user-123');
    const provider = getCollabProvider('project-1', 'user-123');

    expect(provider).toBeUndefined();
  });
});