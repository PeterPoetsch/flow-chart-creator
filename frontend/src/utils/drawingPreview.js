import { NODE_SIZE } from './nodeCatalog.js';

const PADDING = 40;

/**
 * Turns the lightweight preview stored in a drawing summary into SVG-ready geometry.
 * `preview.nodes` holds top-left positions; `preview.edges` holds index pairs.
 */
export function buildPreviewGeometry(preview) {
  const nodes = (preview?.nodes ?? []).map((n) => {
    const size = NODE_SIZE[n.type] ?? NODE_SIZE.step;
    return { ...n, width: size.width, height: size.height, cx: n.x + size.width / 2, cy: n.y + size.height / 2 };
  });
  if (nodes.length === 0) return null;

  const minX = Math.min(...nodes.map((n) => n.x)) - PADDING;
  const minY = Math.min(...nodes.map((n) => n.y)) - PADDING;
  const maxX = Math.max(...nodes.map((n) => n.x + n.width)) + PADDING;
  const maxY = Math.max(...nodes.map((n) => n.y + n.height)) + PADDING;

  const edges = (preview.edges ?? [])
    .filter(([s, t]) => nodes[s] && nodes[t])
    .map(([s, t]) => ({ x1: nodes[s].cx, y1: nodes[s].cy, x2: nodes[t].cx, y2: nodes[t].cy }));

  return {
    viewBox: `${minX} ${minY} ${maxX - minX} ${maxY - minY}`,
    width: maxX - minX,
    height: maxY - minY,
    nodes,
    edges,
  };
}

/** SVG points for a diamond inscribed in the given box. */
export function diamondPoints(x, y, width, height) {
  return `${x + width / 2},${y} ${x + width},${y + height / 2} ${x + width / 2},${y + height} ${x},${y + height / 2}`;
}
