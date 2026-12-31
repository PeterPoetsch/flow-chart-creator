import { HANDLES } from './nodeCatalog.js';

const HANDLE_NAMES = { yes: 'Yes', no: 'No' };

/** Outputs a node can start a connection from, with full and short button texts for the touch UI. */
export function connectOptions(nodeType) {
  return (HANDLES[nodeType]?.outputs ?? []).map((handle) => ({
    handle,
    short: HANDLE_NAMES[handle] ?? 'Connect',
    label: HANDLE_NAMES[handle] ? `Connect ${HANDLE_NAMES[handle]}` : 'Connect',
  }));
}

/**
 * Turns "from this output to that node" into a connection.
 * Returns `{ connection }`, or `{ reason }` when the node cannot be the target.
 */
export function resolveConnection(from, target, isValidConnection) {
  if (from.nodeId === target.id) return { reason: 'Tap a different node to connect to.' };
  const targetHandle = HANDLES[target.type]?.inputs[0];
  if (!targetHandle) return { reason: 'A Start node has no input. Tap another node.' };
  const connection = { source: from.nodeId, sourceHandle: from.handle, target: target.id, targetHandle };
  if (!isValidConnection(connection)) return { reason: 'These nodes are already connected.' };
  return { connection };
}
