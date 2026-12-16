import DecisionNode from './DecisionNode.jsx';
import EndNode from './EndNode.jsx';
import StartNode from './StartNode.jsx';
import StepNode from './StepNode.jsx';

export const nodeTypes = {
  start: StartNode,
  step: StepNode,
  decision: DecisionNode,
  end: EndNode,
};
