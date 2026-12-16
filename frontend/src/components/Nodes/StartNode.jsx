import { Handle, Position } from '@xyflow/react';
import { memo } from 'react';
import Icon from '../common/Icon.jsx';
import NodeText from './NodeText.jsx';

function StartNode({ data }) {
  return (
    <div className="fs-node fs-node--pill fs-node--start" data-accent={data.accent ?? 'green'}>
      <div className="fs-node__body">
        <span className="fs-node__icon">
          <Icon name="play" size={12} />
        </span>
        <NodeText data={data} />
      </div>
      <Handle id="output" type="source" position={Position.Right} className="fs-handle" />
    </div>
  );
}

export default memo(StartNode);
