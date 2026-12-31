import { BaseEdge, EdgeLabelRenderer, Position, getSmoothStepPath, getStraightPath } from '@xyflow/react';
import { memo } from 'react';
import { useIsTouch } from '../../hooks/useMediaQuery.js';
import { useEditorStore } from '../../store/editorStore.js';

/** Half the handle size: how far an edge end sits outside the node border. */
const HANDLE_RADIUS = 6;
const INWARD = {
  [Position.Left]: [1, 0],
  [Position.Right]: [-1, 0],
  [Position.Top]: [0, 1],
  [Position.Bottom]: [0, -1],
};

/** Moves an edge end from the outside of its handle to the node border. */
function toBorder(x, y, position) {
  const [dx, dy] = INWARD[position] ?? [0, 0];
  return [x + dx * HANDLE_RADIUS, y + dy * HANDLE_RADIUS];
}

/** Directional edge with an optional pill label. Style comes from `data.style`. */
function FlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  sourceHandleId,
  label,
  data,
  markerEnd,
  selected,
}) {
  // Handles are hidden in exports, so edges then run all the way to the node border.
  const exporting = useEditorStore((s) => s.exporting);
  if (exporting) {
    [sourceX, sourceY] = toBorder(sourceX, sourceY, sourcePosition);
    [targetX, targetY] = toBorder(targetX, targetY, targetPosition);
  }
  const [path, labelX, labelY] =
    data?.style === 'straight'
      ? getStraightPath({ sourceX, sourceY, targetX, targetY })
      : getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 10, offset: 24 });

  const touch = useIsTouch();
  const selectOnly = useEditorStore((s) => s.selectOnly);
  const variant = sourceHandleId === 'yes' || sourceHandleId === 'no' ? `fs-edge-label--${sourceHandleId}` : '';

  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} className="fs-edge-path" interactionWidth={touch ? 36 : 18} />
      {label ? (
        <EdgeLabelRenderer>
          <div
            className={`fs-edge-label nodrag nopan ${variant} ${selected ? 'fs-edge-label--selected' : ''}`}
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
            data-edge-id={id}
            onClick={(event) => {
              event.stopPropagation();
              selectOnly({ edgeIds: [id] });
            }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}

export const edgeTypes = { flow: memo(FlowEdge) };
