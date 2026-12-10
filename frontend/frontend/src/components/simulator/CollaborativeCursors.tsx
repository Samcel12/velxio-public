import React, { useMemo } from 'react';
import type { CollabCursor, CollabUser } from '../../lib/collaboration';

interface CollaborativeCursorsProps {
  cursors: CollabCursor[];
  currentUserId: string;
  zoom: number;
  pan: { x: number; y: number };
  canvasRef: React.RefObject<HTMLDivElement>;
}

/**
 * CollaborativeCursors — renders remote user cursors and selections on the canvas.
 *
 * Each remote user gets a colored cursor with their name label.
 * Selections are shown as highlighted rectangles.
 */
export const CollaborativeCursors: React.FC<CollaborativeCursorsProps> = ({
  cursors,
  currentUserId,
  zoom,
  pan,
  canvasRef,
}) => {
  // Filter out current user and cursors without position
  const remoteCursors = useMemo(() => {
    return cursors.filter(
      (cursor) => cursor.user.id !== currentUserId && cursor.position !== null
    );
  }, [cursors, currentUserId]);

  if (remoteCursors.length === 0) return null;

  const canvasRect = canvasRef.current?.getBoundingClientRect();

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 100,
      }}
    >
      {remoteCursors.map((cursor) => {
        if (!cursor.position) return null;

        // Convert world coordinates to screen coordinates
        const screenX = canvasRect
          ? cursor.position.x * zoom + pan.x
          : cursor.position.x;
        const screenY = canvasRect
          ? cursor.position.y * zoom + pan.y
          : cursor.position.y;

        return (
          <div
            key={cursor.user.id}
            style={{
              position: 'absolute',
              left: screenX,
              top: screenY,
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
              zIndex: 100,
            }}
          >
            {/* Cursor caret */}
            <div
              style={{
                width: 2,
                height: 20 * zoom,
                background: cursor.user.color,
                borderRadius: 1,
                boxShadow: '0 0 4px rgba(0,0,0,0.3)',
              }}
            />

            {/* User name label */}
            <div
              style={{
                position: 'absolute',
                top: -22 * zoom,
                left: 0,
                transform: 'translateX(-50%)',
                background: cursor.user.color,
                color: '#fff',
                padding: '2px 6px',
                borderRadius: 4,
                fontSize: `${11 * zoom}px`,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
              }}
            >
              {cursor.user.name}
            </div>

            {/* Selection highlight */}
            {cursor.selection && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: 100 * zoom,
                  height: 50 * zoom,
                  background: `${cursor.user.color}40`,
                  border: `2px solid ${cursor.user.color}`,
                  borderRadius: 4,
                  pointerEvents: 'none',
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

/**
 * CollaborativeCursorsLegacy — simpler version for non-zoomed canvas
 * (kept for compatibility)
 */
export const CollaborativeCursorsLegacy: React.FC<{
  cursors: CollabCursor[];
  currentUserId: string;
}> = ({ cursors, currentUserId }) => {
  const remoteCursors = cursors.filter(
    (cursor) => cursor.user.id !== currentUserId && cursor.position !== null
  );

  if (remoteCursors.length === 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 9999,
      }}
    >
      {remoteCursors.map((cursor) => (
        <div
          key={cursor.user.id}
          style={{
            position: 'absolute',
            left: cursor.position?.x || 0,
            top: cursor.position?.y || 0,
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              width: 2,
              height: 20,
              background: cursor.user.color,
              borderRadius: 1,
              boxShadow: '0 0 4px rgba(0,0,0,0.3)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: -22,
              left: 0,
              transform: 'translateX(-50%)',
              background: cursor.user.color,
              color: '#fff',
              padding: '2px 6px',
              borderRadius: 4,
              fontSize: 11,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
            }}
          >
            {cursor.user.name}
          </div>
        </div>
      ))}
    </div>
  );
};