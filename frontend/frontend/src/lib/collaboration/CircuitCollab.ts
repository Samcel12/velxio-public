/**
 * CircuitCollab — Yjs binding for Circuit Canvas (components, wires, boards).
 *
 * Provides bidirectional sync between SimulatorCanvas state and Yjs shared types.
 * Handles:
 * - Components: position, type, properties, rotation
 * - Wires: endpoints, routing, color
 * - Boards: position, type, properties
 * - Remote cursor/selection on canvas
 */

import * as Y from 'yjs';
import type { CollabProvider, CollabCursor, CollabUser } from './CollabProvider';

export interface CircuitComponent {
  id: string;
  type: string;
  x: number;
  y: number;
  rotation: number;
  properties: Record<string, any>;
  boardId?: string;
}

export interface CircuitWire {
  id: string;
  start: { componentId: string; pinName: string; x: number; y: number };
  end: { componentId: string; pinName: string; x: number; y: number };
  color: string;
  signalType: 'digital' | 'analog' | 'power-vcc' | 'power-gnd';
}

export interface CircuitBoard {
  id: string;
  type: string;
  x: number;
  y: number;
  properties: Record<string, any>;
}

export interface CircuitCollabOptions {
  provider: CollabProvider;
  onComponentsChange?: (components: CircuitComponent[]) => void;
  onWiresChange?: (wires: CircuitWire[]) => void;
  onBoardsChange?: (boards: CircuitBoard[]) => void;
  onRemoteCursor?: (cursor: CollabCursor) => void;
}

export class CircuitCollab {
  private provider: CollabProvider;
  private componentsArray: Y.Array<any>;
  private wiresArray: Y.Array<any>;
  private boardsArray: Y.Array<any>;
  private callbacks: CircuitCollabOptions;
  private localCursor: CollabCursor | null = null;
  private disposed = false;

  // Track observed indices for efficient updates
  private observedComponentIndices = new Set<number>();
  private observedWireIndices = new Set<number>();
  private observedBoardIndices = new Set<number>();

  constructor(options: CircuitCollabOptions) {
    this.provider = options.provider;
    this.callbacks = options;

    // Get shared arrays
    this.componentsArray = this.provider.componentsArray;
    this.wiresArray = this.provider.wiresArray;
    this.boardsArray = this.provider.boardsArray;

    this.initialize();
  }

  private initialize(): void {
    // Observe components array
    this.componentsArray.observe(() => {
      if (!this.disposed) this.handleComponentsChange();
    });

    // Observe wires array
    this.wiresArray.observe(() => {
      if (!this.disposed) this.handleWiresChange();
    });

    // Observe boards array
    this.boardsArray.observe(() => {
      if (!this.disposed) this.handleBoardsChange();
    });

    // Observe remote cursors
    this.provider.getAwareness().on('change', () => {
      if (!this.disposed) this.handleRemoteCursorChange();
    });

    // Initial sync
    this.handleComponentsChange();
    this.handleWiresChange();
    this.handleBoardsChange();
  }

  private handleComponentsChange(): void {
    const components: CircuitComponent[] = [];
    this.componentsArray.forEach((item: any, index: number) => {
      if (item && typeof item === 'object') {
        components.push({
          id: item.id,
          type: item.type,
          x: item.x,
          y: item.y,
          rotation: item.rotation || 0,
          properties: item.properties || {},
          boardId: item.boardId,
        });
      }
    });
    this.callbacks.onComponentsChange?.(components);
  }

  private handleWiresChange(): void {
    const wires: CircuitWire[] = [];
    this.wiresArray.forEach((item: any, index: number) => {
      if (item && typeof item === 'object') {
        wires.push({
          id: item.id,
          start: item.start,
          end: item.end,
          color: item.color,
          signalType: item.signalType,
        });
      }
    });
    this.callbacks.onWiresChange?.(wires);
  }

  private handleBoardsChange(): void {
    const boards: CircuitBoard[] = [];
    this.boardsArray.forEach((item: any, index: number) => {
      if (item && typeof item === 'object') {
        boards.push({
          id: item.id,
          type: item.type,
          x: item.x,
          y: item.y,
          properties: item.properties || {},
        });
      }
    });
    this.callbacks.onBoardsChange?.(boards);
  }

  private handleRemoteCursorChange(): void {
    const awareness = this.provider.getAwareness();
    const states = awareness.getStates();
    const currentClientId = awareness.clientID;

    states.forEach((state, clientId) => {
      if (!state || clientId === currentClientId) return;
      if (!state.user) return;

      const cursor = state.cursor;
      if (cursor && cursor.position && cursor.position.canvas) {
        this.callbacks.onRemoteCursor?.({
          user: state.user as CollabUser,
          position: { x: cursor.position.canvas.x, y: cursor.position.canvas.y },
          selection: cursor.selection,
          lastActive: Date.now(),
        });
      }
    });
  }

  /**
   * Component operations
   */

  addComponent(component: Omit<CircuitComponent, 'id'>): string {
    const id = this.generateId();
    const newComponent = { ...component, id };
    this.componentsArray.push([newComponent]);
    return id;
  }

  updateComponent(id: string, updates: Partial<CircuitComponent>): boolean {
    for (let i = 0; i < this.componentsArray.length; i++) {
      const item = this.componentsArray.get(i);
      if (item && item.id === id) {
        this.componentsArray.delete(i, 1);
        this.componentsArray.insert(i, [{ ...item, ...updates }]);
        return true;
      }
    }
    return false;
  }

  removeComponent(id: string): boolean {
    for (let i = 0; i < this.componentsArray.length; i++) {
      const item = this.componentsArray.get(i);
      if (item && item.id === id) {
        this.componentsArray.delete(i, 1);
        return true;
      }
    }
    return false;
  }

  moveComponent(id: string, x: number, y: number): boolean {
    return this.updateComponent(id, { x, y });
  }

  rotateComponent(id: string, rotation: number): boolean {
    return this.updateComponent(id, { rotation: (rotation + 360) % 360 });
  }

  /**
   * Wire operations
   */

  addWire(wire: Omit<CircuitWire, 'id'>): string {
    const id = this.generateId();
    const newWire = { ...wire, id };
    this.wiresArray.push([newWire]);
    return id;
  }

  updateWire(id: string, updates: Partial<CircuitWire>): boolean {
    for (let i = 0; i < this.wiresArray.length; i++) {
      const item = this.wiresArray.get(i);
      if (item && item.id === id) {
        this.wiresArray.delete(i, 1);
        this.wiresArray.insert(i, [{ ...item, ...updates }]);
        return true;
      }
    }
    return false;
  }

  removeWire(id: string): boolean {
    for (let i = 0; i < this.wiresArray.length; i++) {
      const item = this.wiresArray.get(i);
      if (item && item.id === id) {
        this.wiresArray.delete(i, 1);
        return true;
      }
    }
    return false;
  }

  /**
   * Board operations
   */

  addBoard(board: Omit<CircuitBoard, 'id'>): string {
    const id = this.generateId();
    const newBoard = { ...board, id };
    this.boardsArray.push([newBoard]);
    return id;
  }

  updateBoard(id: string, updates: Partial<CircuitBoard>): boolean {
    for (let i = 0; i < this.boardsArray.length; i++) {
      const item = this.boardsArray.get(i);
      if (item && item.id === id) {
        this.boardsArray.delete(i, 1);
        this.boardsArray.insert(i, [{ ...item, ...updates }]);
        return true;
      }
    }
    return false;
  }

  removeBoard(id: string): boolean {
    for (let i = 0; i < this.boardsArray.length; i++) {
      const item = this.boardsArray.get(i);
      if (item && item.id === id) {
        this.boardsArray.delete(i, 1);
        return true;
      }
    }
    return false;
  }

  /**
   * Canvas cursor/selection
   */

  updateCanvasCursor(x: number, y: number): void {
    if (!this.localCursor) {
      this.localCursor = {
        user: this.provider.getAwareness().getLocalState()?.user as any,
        position: { x, y },
        selection: null,
        lastActive: Date.now(),
      };
    } else {
      this.localCursor.position = { x, y };
      this.localCursor.lastActive = Date.now();
    }
    this.broadcastCanvasState();
  }

  updateCanvasSelection(selection: { componentIds: string[] } | null): void {
    if (!this.localCursor) {
      this.localCursor = {
        user: this.provider.getAwareness().getLocalState()?.user as any,
        position: null,
        selection,
        lastActive: Date.now(),
      };
    } else {
      this.localCursor.selection = selection;
      this.localCursor.lastActive = Date.now();
    }
    this.broadcastCanvasState();
  }

  private broadcastCanvasState(): void {
    const awareness = this.provider.getAwareness();
    const localState = awareness.getLocalState() || {};

    awareness.setLocalState({
      ...localState,
      cursor: this.localCursor?.position
        ? {
            fileId: 'canvas',
            canvas: this.localCursor.position,
          }
        : null,
      selection: this.localCursor?.selection
        ? {
            fileId: 'canvas',
            componentIds: this.localCursor.selection.componentIds,
          }
        : null,
    });
  }

  /**
   * Sync from local state to Yjs (initial load)
   */
  syncFromLocal(components: CircuitComponent[], wires: CircuitWire[], boards: CircuitBoard[]): void {
    // Clear and repopulate
    this.componentsArray.delete(0, this.componentsArray.length);
    this.wiresArray.delete(0, this.wiresArray.length);
    this.boardsArray.delete(0, this.boardsArray.length);

    if (components.length > 0) this.componentsArray.push(components);
    if (wires.length > 0) this.wiresArray.push(wires);
    if (boards.length > 0) this.boardsArray.push(boards);
  }

  /**
   * Get current state as plain objects
   */
  getState(): { components: CircuitComponent[]; wires: CircuitWire[]; boards: CircuitBoard[] } {
    const components: CircuitComponent[] = [];
    const wires: CircuitWire[] = [];
    const boards: CircuitBoard[] = [];

    this.componentsArray.forEach((item: any) => {
      if (item) components.push(item);
    });
    this.wiresArray.forEach((item: any) => {
      if (item) wires.push(item);
    });
    this.boardsArray.forEach((item: any) => {
      if (item) boards.push(item);
    });

    return { components, wires, boards };
  }

  /**
   * Utility
   */
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  dispose(): void {
    this.disposed = true;
  }
}

/**
 * Factory for managing CircuitCollab instances.
 */
const circuitCollabInstances = new Map<string, CircuitCollab>();

export function createCircuitCollab(provider: CollabProvider, callbacks: CircuitCollabOptions): CircuitCollab {
  const key = provider['projectId'];
  let instance = circuitCollabInstances.get(key);

  if (instance) {
    instance.dispose();
  }

  instance = new CircuitCollab({ provider, ...callbacks });
  circuitCollabInstances.set(key, instance);
  return instance;
}

export function getCircuitCollab(projectId: string): CircuitCollab | undefined {
  return circuitCollabInstances.get(projectId);
}

export function destroyCircuitCollab(projectId: string): void {
  const instance = circuitCollabInstances.get(projectId);
  if (instance) {
    instance.dispose();
    circuitCollabInstances.delete(projectId);
  }
}