/**
 * Structural checks for a drawing. Results are warnings only; they never block saving.
 * Works on stored or React Flow nodes/edges (only id, type, data.label, source,
 * target and handles are used).
 */
export function validateDrawing(nodes, edges) {
  const warnings = [];
  if (nodes.length === 0) return warnings;

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const label = (n) => (n.data?.label?.trim() ? `“${n.data.label.trim()}”` : `Untitled ${n.type}`);
  const add = (code, message, target = {}) =>
    warnings.push({ id: `${code}:${target.nodeId ?? target.edgeId ?? ''}`, code, message, ...target });

  const incoming = new Map(nodes.map((n) => [n.id, []]));
  const outgoing = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    if (!nodeById.has(e.source) || !nodeById.has(e.target)) continue;
    outgoing.get(e.source).push(e);
    incoming.get(e.target).push(e);
  }

  const starts = nodes.filter((n) => n.type === 'start');
  if (starts.length === 0) add('no-start', 'The drawing has no Start node.');
  if (!nodes.some((n) => n.type === 'end')) add('no-end', 'The drawing has no End node.');

  for (const n of nodes) {
    const ins = incoming.get(n.id);
    const outs = outgoing.get(n.id);
    switch (n.type) {
      case 'start':
        if (outs.length === 0) add('no-outgoing', `Start node ${label(n)} has no outgoing connection.`, { nodeId: n.id });
        break;
      case 'step':
        if (ins.length === 0) add('no-incoming', `Step ${label(n)} has no incoming connection.`, { nodeId: n.id });
        if (outs.length === 0) add('no-outgoing', `Step ${label(n)} has no outgoing connection.`, { nodeId: n.id });
        break;
      case 'decision': {
        if (ins.length === 0) add('no-incoming', `Decision ${label(n)} has no incoming connection.`, { nodeId: n.id });
        const hasYes = outs.some((e) => e.sourceHandle === 'yes');
        const hasNo = outs.some((e) => e.sourceHandle === 'no');
        if (!hasYes && !hasNo) {
          add('decision-branches', `Decision ${label(n)} is missing its Yes and No branches.`, { nodeId: n.id });
        } else if (!hasYes) {
          add('decision-branches', `Decision ${label(n)} is missing its Yes branch.`, { nodeId: n.id });
        } else if (!hasNo) {
          add('decision-branches', `Decision ${label(n)} is missing its No branch.`, { nodeId: n.id });
        }
        break;
      }
      case 'end':
        if (ins.length === 0) add('no-incoming', `End node ${label(n)} has no incoming connection.`, { nodeId: n.id });
        if (outs.length > 0) add('end-outgoing', `End node ${label(n)} has outgoing connections.`, { nodeId: n.id });
        break;
      default:
        break;
    }
  }

  // Reachability from any Start node (multiple entry points are allowed).
  if (starts.length > 0) {
    const reached = new Set(starts.map((s) => s.id));
    const queue = [...reached];
    while (queue.length) {
      const id = queue.shift();
      for (const e of outgoing.get(id) ?? []) {
        if (!reached.has(e.target)) {
          reached.add(e.target);
          queue.push(e.target);
        }
      }
    }
    for (const n of nodes) {
      if (!reached.has(n.id)) {
        add('unreachable', `${capitalize(n.type)} ${label(n)} cannot be reached from any Start node.`, { nodeId: n.id });
      }
    }
  }

  // Duplicate edges between the same source and target handles.
  const seen = new Map();
  for (const e of edges) {
    const key = `${e.source}|${e.sourceHandle ?? ''}|${e.target}|${e.targetHandle ?? ''}`;
    if (seen.has(key)) {
      const s = nodeById.get(e.source);
      const t = nodeById.get(e.target);
      add(
        'duplicate-edge',
        `Duplicate connection from ${s ? label(s) : e.source} to ${t ? label(t) : e.target}.`,
        { edgeId: e.id },
      );
    } else {
      seen.set(key, e.id);
    }
  }

  return warnings;
}

function capitalize(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
