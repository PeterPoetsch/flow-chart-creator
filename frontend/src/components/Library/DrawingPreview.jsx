import { memo, useMemo } from 'react';
import { buildPreviewGeometry, diamondPoints } from '../../utils/drawingPreview.js';
import { NODE_TYPE_INFO } from '../../utils/nodeCatalog.js';

/** Lightweight SVG preview generated from saved node positions (no server rendering). */
function DrawingPreview({ preview }) {
  const geo = useMemo(() => buildPreviewGeometry(preview), [preview]);

  if (!geo) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-muted">Empty drawing</div>
    );
  }

  const stroke = Math.max(2, geo.width / 220);
  return (
    <svg viewBox={geo.viewBox} className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {geo.edges.map((e, i) => (
        <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke="var(--edge-color)" strokeWidth={stroke} opacity="0.7" />
      ))}
      {geo.nodes.map((n, i) => {
        const accent = n.accent ?? NODE_TYPE_INFO[n.type]?.accent ?? 'blue';
        const fill = `var(--accent-${accent}-soft)`;
        const color = `var(--accent-${accent})`;
        if (n.type === 'decision') {
          return (
            <polygon key={i} points={diamondPoints(n.x, n.y, n.width, n.height)} fill={fill} stroke={color} strokeWidth={stroke} />
          );
        }
        const pill = n.type === 'start' || n.type === 'end';
        return (
          <rect
            key={i}
            x={n.x}
            y={n.y}
            width={n.width}
            height={n.height}
            rx={pill ? n.height / 2 : 12}
            fill={pill ? fill : 'var(--node-bg)'}
            stroke={pill ? color : 'var(--node-border)'}
            strokeWidth={stroke}
          />
        );
      })}
      {geo.nodes
        .filter((n) => n.type === 'step')
        .map((n, i) => (
          <rect key={`s${i}`} x={n.x} y={n.y + 4} width={6} height={n.height - 8} rx={3} fill={`var(--accent-${n.accent ?? 'blue'})`} />
        ))}
    </svg>
  );
}

export default memo(DrawingPreview);
