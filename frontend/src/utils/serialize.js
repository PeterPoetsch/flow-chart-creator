import { MarkerType } from '@xyflow/react';
import { NODE_TYPE_INFO } from './nodeCatalog.js';

export const EDGE_MARKER = { type: MarkerType.ArrowClosed, width: 18, height: 18, color: 'var(--edge-color)' };

/** Converts a stored node into a React Flow node. */
export function toFlowNode(node) {
  return {
    id: node.id,
    type: node.type,
    position: { x: node.position.x, y: node.position.y },
    data: {
      label: node.data?.label ?? '',
      description: node.data?.description ?? '',
      accent: node.data?.accent ?? NODE_TYPE_INFO[node.type]?.accent ?? 'blue',
    },
  };
}

/** Converts a stored edge into a React Flow edge. */
export function toFlowEdge(edge) {
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle ?? null,
    targetHandle: edge.targetHandle ?? null,
    type: 'flow',
    label: edge.label ?? '',
    data: { style: edge.style === 'straight' ? 'straight' : 'smoothstep' },
    markerEnd: EDGE_MARKER,
  };
}

/** Strips React Flow runtime fields (selection, measurements, ...) from a node. */
export function fromFlowNode(node) {
  const data = { label: node.data?.label ?? '' };
  if (node.data?.description) data.description = node.data.description;
  if (node.data?.accent) data.accent = node.data.accent;
  return {
    id: node.id,
    type: node.type,
    position: { x: round(node.position.x), y: round(node.position.y) },
    data,
  };
}

export function fromFlowEdge(edge) {
  const out = {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle ?? null,
    targetHandle: edge.targetHandle ?? null,
    style: edge.data?.style === 'straight' ? 'straight' : 'smoothstep',
  };
  if (edge.label) out.label = edge.label;
  return out;
}

/** Payload for `PUT /api/drawings/:id`. */
export function toDrawingPayload({ name, description, viewport, nodes, edges }) {
  return {
    name: name.trim() || 'Untitled drawing',
    description: description ?? '',
    viewport: {
      x: round(viewport?.x ?? 0),
      y: round(viewport?.y ?? 0),
      zoom: clamp(viewport?.zoom ?? 1, 0.01, 10),
    },
    nodes: nodes.map(fromFlowNode),
    edges: edges.map(fromFlowEdge),
  };
}

function round(n) {
  return Math.round(n * 100) / 100;
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}
