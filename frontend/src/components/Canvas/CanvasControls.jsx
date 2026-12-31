import { Panel, useReactFlow, useViewport } from '@xyflow/react';
import { COMPACT_FIT_VIEW } from '../../utils/nodeCatalog.js';
import Icon from '../common/Icon.jsx';

export default function CanvasControls({ compact }) {
  const { zoomIn, zoomOut, fitView, zoomTo } = useReactFlow();
  const { zoom } = useViewport();
  const btn =
    'grid h-8 w-8 pointer-coarse:h-10 pointer-coarse:w-10 place-items-center text-ink hover:bg-surface-2 disabled:opacity-40 border-line [&:not(:last-child)]:border-r';
  return (
    <Panel position={compact ? 'top-left' : 'bottom-left'} className="!m-3">
      <div className="flex items-center overflow-hidden rounded-lg border border-line bg-surface shadow-panel">
        <button type="button" className={btn} onClick={() => zoomOut({ duration: 150 })} title="Zoom out" aria-label="Zoom out">
          <Icon name="zoomOut" />
        </button>
        <button
          type="button"
          className="h-8 pointer-coarse:h-10 min-w-14 border-r border-line px-2 text-xs font-medium text-ink tabular-nums hover:bg-surface-2"
          onClick={() => zoomTo(1, { duration: 150 })}
          title="Reset zoom to 100%"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" className={btn} onClick={() => zoomIn({ duration: 150 })} title="Zoom in" aria-label="Zoom in">
          <Icon name="zoomIn" />
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => fitView({ ...(compact ? COMPACT_FIT_VIEW : { padding: '8%', maxZoom: 1.5 }), duration: 200 })}
          title="Fit to view"
          aria-label="Fit to view"
        >
          <Icon name="fit" />
        </button>
      </div>
    </Panel>
  );
}
