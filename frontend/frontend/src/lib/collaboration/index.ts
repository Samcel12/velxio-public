/**
 * Collaboration module — Yjs + WebRTC real-time collaboration.
 *
 * Exports:
 * - CollabProvider: Core provider managing Yjs Doc, WebRTC, Awareness
 * - useCollaboration: React hook for easy integration
 * - MonacoCollab: Monaco Editor binding
 * - CircuitCollab: Circuit Canvas binding
 */

export {
  CollabProvider,
  createCollabProvider,
  getCollabProvider,
  destroyCollabProvider,
  type CollabUser,
  type CollabCursor,
  type CollabState,
} from './CollabProvider';

export {
  useCollaboration,
  type UseCollaborationOptions,
  type UseCollaborationReturn,
} from './useCollaboration';

export {
  CollabProviderWrapper,
  useCollabContext,
  type CollabContextValue,
} from './CollabContext';

export {
  MonacoCollab,
  createMonacoCollab,
  getMonacoCollab,
  destroyMonacoCollab,
  type MonacoCollabOptions,
} from './MonacoCollab';

export {
  CircuitCollab,
  createCircuitCollab,
  getCircuitCollab,
  destroyCircuitCollab,
  type CircuitComponent,
  type CircuitWire,
  type CircuitBoard,
  type CircuitCollabOptions,
} from './CircuitCollab';