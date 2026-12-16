import { Handle, Position } from '@xyflow/react';
import { memo } from 'react';
import NodeText from './NodeText.jsx';

function StepNode({ data }) {
  return (
    <div className="fs-node fs-node--step" data-accent={data.accent ?? 'blue'}>
      <Handle id="input" type="target" position={Position.Left} className="fs-handle" />
      <div className="fs-node__body">
        <NodeText data={data} />
      </div>
      <Handle id="output" type="source" position={Position.Right} className="fs-handle" />
    </div>
  );
}

export default memo(StepNode);
