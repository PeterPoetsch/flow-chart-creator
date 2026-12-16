import { Handle, Position, useNodeConnections } from '@xyflow/react';
import { memo } from 'react';
import { diamondPoints } from '../../utils/drawingPreview.js';
import NodeText from './NodeText.jsx';

const WIDTH = 184;
const HEIGHT = 120;

function DecisionNode({ data }) {
  const yesConnected = useNodeConnections({ handleType: 'source', handleId: 'yes' }).length > 0;
  const noConnected = useNodeConnections({ handleType: 'source', handleId: 'no' }).length > 0;
  return (
    <div className="fs-node fs-node--decision" data-accent={data.accent ?? 'amber'}>
      <svg className="fs-node__diamond" width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <polygon points={diamondPoints(1, 1, WIDTH - 2, HEIGHT - 2)} />
      </svg>
      <div className="fs-node__content">
        <NodeText data={data} />
      </div>
      <Handle id="input" type="target" position={Position.Left} className="fs-handle" />
      <Handle id="yes" type="source" position={Position.Right} className="fs-handle fs-handle--yes" title="Yes" />
      {/* Branch tags are hidden once connected: the edge label names the branch then. */}
      {yesConnected ? null : <span className="fs-handle-tag fs-handle-tag--yes">Yes</span>}
      <Handle id="no" type="source" position={Position.Bottom} className="fs-handle fs-handle--no" title="No" />
      {noConnected ? null : <span className="fs-handle-tag fs-handle-tag--no">No</span>}
    </div>
  );
}

export default memo(DecisionNode);
