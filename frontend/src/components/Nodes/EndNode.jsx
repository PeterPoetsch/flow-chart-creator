import { Handle, Position } from '@xyflow/react';
import { memo } from 'react';
import Icon from '../common/Icon.jsx';
import NodeText from './NodeText.jsx';

function EndNode({ data }) {
  return (
    <div className="fs-node fs-node--pill fs-node--end" data-accent={data.accent ?? 'red'}>
      <Handle id="input" type="target" position={Position.Left} className="fs-handle" />
      <div className="fs-node__body">
        <span className="fs-node__icon">
          <Icon name="stop" size={11} />
        </span>
        <NodeText data={data} />
      </div>
    </div>
  );
}

export default memo(EndNode);
