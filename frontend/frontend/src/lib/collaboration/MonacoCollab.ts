/**
 * MonacoCollab — Yjs binding for Monaco Editor.
 *
 * Provides bidirectional sync between Monaco Editor models and Yjs Y.Text.
 * Handles:
 * - Remote changes → Monaco
 * - Monaco changes → Yjs
 * - Cursor/selection awareness
 * - Undo/redo coordination
 */

import * as Y from 'yjs';
import { MonacoBinding } from 'y-monaco';
import type { editor, Position, Range } from 'monaco-editor';
import type { CollabProvider } from './CollabProvider';

export interface MonacoCollabOptions {
  /** File ID within the project (e.g., 'sketch.ino') */
  fileId: string;
  /** Monaco editor instance */
  editor: editor.IStandaloneCodeEditor;
  /** CollabProvider instance */
  provider: CollabProvider;
  /** Whether to sync remote changes to this editor */
  enabled?: boolean;
}

export class MonacoCollab {
  private fileId: string;
  private editor: editor.IStandaloneCodeEditor;
  private provider: CollabProvider;
  private yText: Y.Text;
  private binding: MonacoBinding | null = null;
  private enabled: boolean = true;
  private isComposing = false;
  private disposed = false;

  // Track remote cursors/selections in Monaco
  private remoteCursors: Map<string, { decorationIds: string[]; label: editor.IModelDecorationOptions }> = new Map();

  constructor(options: MonacoCollabOptions) {
    this.fileId = options.fileId;
    this.editor = options.editor;
    this.provider = options.provider;
    this.enabled = options.enabled ?? true;

    // Get or create Y.Text for this file
    this.yText = this.provider.codeMap.get(this.fileId) ?? new Y.Text();
    if (!this.provider.codeMap.has(this.fileId)) {
      this.provider.codeMap.set(this.fileId, this.yText);
    }

    this.initialize();
  }

  private initialize(): void {
    if (this.disposed) return;

    // Create MonacoBinding for bidirectional sync
    this.binding = new MonacoBinding(
      this.yText,
      this.editor.getModel()!,
      new Set([this.editor]),
      this.provider.getAwareness()
    );

    // Set up awareness for cursor/selection
    this.setupAwareness();

    // Listen for editor cursor/selection changes
    this.editor.onDidChangeCursorPosition((e) => {
      if (!this.enabled || this.isComposing) return;
      this.updateAwarenessCursor(e.position);
    });

    this.editor.onDidChangeCursorSelection((e) => {
      if (!this.enabled || this.isComposing) return;
      this.updateAwarenessSelection(e.selection);
    });

    // Handle composition events (IME input)
    this.editor.onDidCompositionStart(() => {
      this.isComposing = true;
    });

    this.editor.onDidCompositionEnd(() => {
      this.isComposing = false;
      // Force sync after composition
      const model = this.editor.getModel();
      if (model) {
        const content = model.getValue();
        this.yText.delete(0, this.yText.length);
        this.yText.insert(0, content);
      }
    });
  }

  /**
   * Set up awareness to display remote cursors/selections in Monaco.
   */
  private setupAwareness(): void {
    const awareness = this.provider.getAwareness();

    awareness.on('change', () => {
      if (!this.enabled || this.disposed) return;
      this.updateRemoteCursors();
    });

    // Initial render
    this.updateRemoteCursors();
  }

  /**
   * Update local awareness with current cursor position.
   */
  private updateAwarenessCursor(position: Position): void {
    const awareness = this.provider.getAwareness();
    const localState = awareness.getLocalState() || {};

    awareness.setLocalState({
      ...localState,
      cursor: {
        fileId: this.fileId,
        position: { lineNumber: position.lineNumber, column: position.column },
      },
    });
  }

  /**
   * Update local awareness with current selection.
   */
  private updateAwarenessSelection(selection: Range | null): void {
    const awareness = this.provider.getAwareness();
    const localState = awareness.getLocalState() || {};

    awareness.setLocalState({
      ...localState,
      selection: selection
        ? {
            fileId: this.fileId,
            startLineNumber: selection.startLineNumber,
            startColumn: selection.startColumn,
            endLineNumber: selection.endLineNumber,
            endColumn: selection.endColumn,
          }
        : null,
    });
  }

  /**
   * Update Monaco decorations for remote cursors/selections.
   */
  private updateRemoteCursors(): void {
    if (this.disposed) return;

    const awareness = this.provider.getAwareness();
    const states = awareness.getStates();
    const model = this.editor.getModel();
    if (!model) return;

    const currentClientId = awareness.clientID;

    // Track which client IDs we've seen
    const seenClientIds = new Set<string>();

    states.forEach((state, clientId) => {
      if (!state || clientId === currentClientId) return;
      if (!state.user) return;

      const cursor = state.cursor;
      const selection = state.selection;

      // Only show cursors for this file
      if (cursor?.fileId !== this.fileId && selection?.fileId !== this.fileId) return;

      seenClientIds.add(clientId);

      const user = state.user as { id: string; name: string; color: string };
      const decorations: editor.IModelDeltaDecoration[] = [];

      // Remote cursor
      if (cursor?.position) {
        const range = new Range(
          cursor.position.lineNumber,
          cursor.position.column,
          cursor.position.lineNumber,
          cursor.position.column
        );
        decorations.push({
          range,
          options: {
            className: 'remote-cursor',
            beforeContentClassName: 'remote-cursor-caret',
            before: `​ ${user.name}`,
            stickiness: editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
            showIfCollapsed: true,
            hoverMessage: { value: `${user.name} (cursor)` },
          },
        });
      }

      // Remote selection
      if (selection && selection.startLineNumber !== selection.endLineNumber) {
        const range = new Range(
          selection.startLineNumber,
          selection.startColumn,
          selection.endLineNumber,
          selection.endColumn
        );
        decorations.push({
          range,
          options: {
            className: 'remote-selection',
            inlineClassName: `remote-selection-${user.color.replace('#', '')}`,
            stickiness: editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          },
        });
      }

      if (decorations.length > 0) {
        const existing = this.remoteCursors.get(clientId);
        if (existing) {
          // Update existing decorations
          const newIds = model.deltaDecorations(existing.decorationIds, decorations);
          this.remoteCursors.set(clientId, { ...existing, decorationIds: newIds });
        } else {
          // Create new decorations
          const newIds = model.deltaDecorations([], decorations);
          this.remoteCursors.set(clientId, { decorationIds: newIds, label: decorations[0].options });
        }
      }
    });

    // Remove decorations for clients no longer present
    for (const [clientId, { decorationIds }] of this.remoteCursors) {
      if (!seenClientIds.has(clientId)) {
        model.deltaDecorations(decorationIds, []);
        this.remoteCursors.delete(clientId);
      }
    }
  }

  /**
   * Enable/disable collaboration sync.
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearRemoteCursors();
    } else {
      this.updateRemoteCursors();
    }
  }

  /**
   * Clear all remote cursor decorations.
   */
  private clearRemoteCursors(): void {
    const model = this.editor.getModel();
    if (!model) return;

    for (const { decorationIds } of this.remoteCursors.values()) {
      model.deltaDecorations(decorationIds, []);
    }
    this.remoteCursors.clear();
  }

  /**
   * Get the Y.Text for direct manipulation.
   */
  getYText(): Y.Text {
    return this.yText;
  }

  /**
   * Dispose and clean up.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.clearRemoteCursors();
    this.binding?.destroy();
    this.binding = null;
  }
}

/**
 * Factory for managing MonacoCollab instances per file.
 */
const monacoCollabInstances = new Map<string, MonacoCollab>();

export function createMonacoCollab(
  fileId: string,
  editor: editor.IStandaloneCodeEditor,
  provider: CollabProvider
): MonacoCollab {
  const key = `${provider['projectId']}-${fileId}`;
  let instance = monacoCollabInstances.get(key);

  if (instance) {
    instance.dispose();
  }

  instance = new MonacoCollab({ fileId, editor, provider });
  monacoCollabInstances.set(key, instance);
  return instance;
}

export function getMonacoCollab(projectId: string, fileId: string): MonacoCollab | undefined {
  return monacoCollabInstances.get(`${projectId}-${fileId}`);
}

export function destroyMonacoCollab(projectId: string, fileId: string): void {
  const key = `${projectId}-${fileId}`;
  const instance = monacoCollabInstances.get(key);
  if (instance) {
    instance.dispose();
    monacoCollabInstances.delete(key);
  }
}