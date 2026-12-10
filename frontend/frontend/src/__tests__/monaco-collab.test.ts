import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMonacoCollab, destroyMonacoCollab, MonacoCollab, type MonacoCollabOptions } from '../lib/collaboration/MonacoCollab';
import { createCollabProvider, destroyCollabProvider, type CollabUser, type CollabProvider } from '../lib/collaboration/CollabProvider';

// Mock Monaco Editor
const mockEditor = {
  getModel: vi.fn(() => ({
    getValue: vi.fn(() => 'int main() {}'),
    onDidChangeContent: vi.fn(),
    onDidChangeCursorPosition: vi.fn(),
    onDidChangeCursorSelection: vi.fn(),
    onDidCompositionStart: vi.fn(),
    onDidCompositionEnd: vi.fn(),
  })),
  onDidChangeCursorPosition: vi.fn(),
  onDidChangeCursorSelection: vi.fn(),
  onDidCompositionStart: vi.fn(),
  onDidCompositionEnd: vi.fn(),
  focus: vi.fn(),
  trigger: vi.fn(),
  getAction: vi.fn(() => ({ run: vi.fn() })),
};

vi.mock('yjs', () => {
  const mockText = {
    length: 0,
    delete: vi.fn(),
    insert: vi.fn(),
    toString: vi.fn(() => ''),
    on: vi.fn(),
  };
  const mockDoc = {
    getMap: vi.fn(() => new Map()),
    getArray: vi.fn(() => []),
    on: vi.fn(),
    destroy: vi.fn(),
  };
  return {
    Doc: vi.fn(() => mockDoc),
    Text: vi.fn(() => mockText),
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

vi.mock('y-monaco', () => ({
  MonacoBinding: vi.fn(() => ({
    destroy: vi.fn(),
  })),
}));

describe('MonacoCollab', () => {
  const mockUser = {
    id: 'user-123',
    name: 'Test User',
    color: '#FF6B6B',
  };

  let mockProvider: CollabProvider;

  beforeEach(() => {
    vi.clearAllMocks();
    destroyCollabProvider('project-1', 'user-123');
    mockProvider = createCollabProvider('project-1', {
      id: 'user-123',
      name: 'Test User',
      color: '#FF6B6B',
    });
  });

  afterEach(() => {
    destroyCollabProvider('project-1', 'user-123');
    destroyMonacoCollab('project-1', 'sketch.ino');
  });

  it('creates MonacoCollab instance', () => {
    const options: MonacoCollabOptions = {
      fileId: 'sketch.ino',
      editor: mockEditor as any,
      provider: mockProvider,
      enabled: true,
    };

    const collab = new (await import('../lib/collaboration/MonacoCollab')).MonacoCollab(options);
    expect(collab).toBeDefined();
    collab.dispose();
  });

  it('gets Y.Text for file', () => {
    const collab = new (await import('../lib/collaboration/MonacoCollab')).MonacoCollab({
      fileId: 'sketch.ino',
      editor: mockEditor as any,
      provider: mockProvider,
    });

    const yText = collab.getYText();
    expect(yText).toBeDefined();
    collab.dispose();
  });

  it('enables and disables collaboration', () => {
    const collab = new (await import('../lib/collaboration/MonacoCollab')).MonacoCollab({
      fileId: 'sketch.ino',
      editor: mockEditor as any,
      provider: mockProvider,
    });

    collab.setEnabled(false);
    collab.setEnabled(true);
    collab.dispose();
  });

  it('disposes properly', () => {
    const collab = new (await import('../lib/collaboration/MonacoCollab')).MonacoCollab({
      fileId: 'sketch.ino',
      editor: mockEditor as any,
      provider: mockProvider,
    });

    collab.dispose();
    // Should not throw on double dispose
    collab.dispose();
  });
});

describe('MonacoCollab factory', () => {
  const mockUser = {
    id: 'user-123',
    name: 'Test User',
    color: '#FF6B6B',
  };

  afterEach(() => {
    destroyCollabProvider('project-1', 'user-123');
    destroyMonacoCollab('project-1', 'sketch.ino');
  });

  it('creates and caches instances', async () => {
    const { createMonacoCollab, getMonacoCollab } = await import('../lib/collaboration/MonacoCollab');
    const mockProvider = createCollabProvider('project-1', mockUser);

    const collab1 = createMonacoCollab('sketch.ino', mockEditor as any, mockProvider);
    const collab2 = getMonacoCollab('project-1', 'sketch.ino');

    expect(collab1).toBe(collab2);
    collab1.dispose();
  });

  it('destroys and removes from cache', async () => {
    const { createMonacoCollab, getMonacoCollab, destroyMonacoCollab } = await import('../lib/collaboration/MonacoCollab');
    const mockProvider = createCollabProvider('project-1', mockUser);

    createMonacoCollab('sketch.ino', mockEditor as any, mockProvider);
    destroyMonacoCollab('project-1', 'sketch.ino');
    const collab = getMonacoCollab('project-1', 'sketch.ino');

    expect(collab).toBeUndefined();
  });
});