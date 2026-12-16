function randomPart() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(36).slice(2, 10);
}

/** Short client-side ids for nodes and edges (drawing ids come from the server). */
export function newNodeId() {
  return `node-${randomPart()}`;
}

export function newEdgeId() {
  return `edge-${randomPart()}`;
}
