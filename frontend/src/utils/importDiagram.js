/**
 * Import and export of drawings as files: FlowSketch JSON (lossless), a simplified JSON that
 * an AI can write from a picture, and Mermaid flowcharts. Everything goes through
 * `normalizeDiagram`, which repairs what it can and reports what it changed.
 */
import { ACCENTS, NODE_SIZE, NODE_TYPE_INFO } from './nodeCatalog.js';

export const FILE_FORMAT = 'flowsketch';
export const FILE_VERSION = 1;
export const MAX_NODES = 2000;
export const MAX_EDGES = 4000;
const COORD_LIMIT = 1_000_000;

export class ImportError extends Error {}

// ---------------------------------------------------------------------------
// Export

/** The downloadable file for a drawing (as stored by the server or built from the editor). */
export function toExportFile(drawing) {
  return {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    exportedAt: new Date().toISOString(),
    name: drawing.name,
    description: drawing.description ?? '',
    viewport: drawing.viewport ?? { x: 0, y: 0, zoom: 1 },
    nodes: drawing.nodes,
    edges: drawing.edges,
  };
}

export function downloadJson(drawing, filename) {
  const blob = new Blob([JSON.stringify(toExportFile(drawing), null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------------------------------------------------------------------
// JSON import

/**
 * Accepts a FlowSketch export, or the simplified format from the AI prompt:
 * `{ name?, nodes: [{ id, type?, label, description?, position? }], edges: [{ from|source, to|target, label? }] }`.
 * Markdown code fences around the JSON (as chat assistants add them) are ignored.
 */
export function parseDrawingJson(text) {
  const source = stripCodeFence(String(text ?? '').trim());
  if (!source) throw new ImportError('Paste JSON or choose a file first.');
  let data;
  try {
    data = JSON.parse(source);
  } catch (e) {
    throw new ImportError(`This is not valid JSON: ${e.message}`);
  }
  if (Array.isArray(data)) throw new ImportError('Expected an object with "nodes" and "edges", not a list.');
  if (!data || typeof data !== 'object') throw new ImportError('Expected an object with "nodes" and "edges".');
  if (data.format && data.format !== FILE_FORMAT) throw new ImportError(`Unknown file format "${data.format}".`);
  if (!Array.isArray(data.nodes)) throw new ImportError('The JSON has no "nodes" list.');
  return normalizeDiagram({
    name: data.name ?? data.title,
    description: data.description,
    viewport: data.viewport,
    nodes: data.nodes,
    edges: Array.isArray(data.edges) ? data.edges : (data.links ?? data.connections ?? []),
  });
}

function stripCodeFence(text) {
  const fence = /^```[\w-]*\s*\n([\s\S]*?)\n```\s*$/.exec(text);
  return fence ? fence[1].trim() : text;
}

// ---------------------------------------------------------------------------
// Normalisation

const TYPE_ALIASES = {
  start: 'start', begin: 'start', entry: 'start', trigger: 'start',
  end: 'end', stop: 'end', finish: 'end', terminal: 'end', terminator: 'end', outcome: 'end', exit: 'end',
  decision: 'decision', condition: 'decision', choice: 'decision', question: 'decision', diamond: 'decision',
  if: 'decision', gateway: 'decision', branch: 'decision',
};
const YES = /^(yes|y|ja|j|true|ok|oui|si|sí)\b/i;
const NO = /^(no|n|nein|false|non)\b/i;

/**
 * Turns loosely structured nodes and edges into a valid drawing: known node types, unique
 * ids, correct handles (Decision: yes/no), labels within limits, positions (auto layout when
 * any are missing). Returns `{ name, description, viewport, nodes, edges, warnings, laidOut }`.
 */
export function normalizeDiagram({ name, description, viewport, nodes: rawNodes, edges: rawEdges = [] }) {
  const warnings = [];
  if (!rawNodes?.length) throw new ImportError('The diagram has no nodes.');
  if (rawNodes.length > MAX_NODES) throw new ImportError(`Too many nodes (${rawNodes.length}, at most ${MAX_NODES}).`);
  if (rawEdges.length > MAX_EDGES) throw new ImportError(`Too many connections (${rawEdges.length}, at most ${MAX_EDGES}).`);

  // Nodes ------------------------------------------------------------------
  const ids = new UniqueIds('n');
  const idMap = new Map(); // original id → new id
  const nodes = [];
  for (const raw of rawNodes) {
    if (!raw || typeof raw !== 'object') continue;
    const originalId = raw.id != null ? String(raw.id) : '';
    if (originalId && idMap.has(originalId)) {
      warnings.push(`Duplicate node id "${originalId}": kept the first one.`);
      continue;
    }
    const id = ids.take(originalId);
    if (originalId) idMap.set(originalId, id);
    const rawData = raw.data && typeof raw.data === 'object' ? raw.data : {};
    const type = toNodeType(raw.type ?? raw.kind ?? raw.shape);
    const label = cleanText(rawData.label ?? raw.label ?? raw.text ?? raw.title ?? raw.name, 500);
    const descriptionText = cleanText(rawData.description ?? raw.description ?? raw.note, 2000);
    const accent = rawData.accent ?? raw.accent ?? raw.color;
    const node = {
      id,
      type,
      position: toPosition(raw.position ?? (raw.x != null ? { x: raw.x, y: raw.y } : null)),
      data: { label: label || NODE_TYPE_INFO[type].defaultLabel },
    };
    if (descriptionText) node.data.description = descriptionText;
    if (ACCENTS.includes(accent)) node.data.accent = accent;
    nodes.push(node);
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));

  // Edges ------------------------------------------------------------------
  const edgeIds = new UniqueIds('e');
  let edges = [];
  for (const raw of rawEdges) {
    if (!raw || typeof raw !== 'object') continue;
    const from = String(raw.source ?? raw.from ?? '');
    const to = String(raw.target ?? raw.to ?? '');
    const source = idMap.get(from);
    const target = idMap.get(to);
    if (!source || !target) {
      warnings.push(`Skipped a connection ${from || '?'} → ${to || '?'}: unknown node.`);
      continue;
    }
    edges.push({
      id: edgeIds.take(raw.id != null ? String(raw.id) : ''),
      source,
      target,
      sourceHandle: raw.sourceHandle ?? null,
      targetHandle: raw.targetHandle ?? null,
      label: cleanText(raw.label ?? raw.text, 200),
      style: raw.style === 'straight' ? 'straight' : 'smoothstep',
    });
  }

  // A Start node has no input and an End node no output: turn misused ones into steps.
  for (const node of nodes) {
    const incoming = edges.some((e) => e.target === node.id);
    const outgoing = edges.some((e) => e.source === node.id);
    if ((node.type === 'start' && incoming) || (node.type === 'end' && outgoing)) {
      warnings.push(`"${node.data.label}" has ${node.type === 'start' ? 'incoming' : 'outgoing'} connections, so it became a Step.`);
      node.type = 'step';
    }
  }

  // Handles: Decision outputs are "yes" / "no" (from the label when possible).
  const usedDecisionHandles = new Map();
  edges = edges.map((edge) => {
    const sourceNode = byId.get(edge.source);
    let sourceHandle = 'output';
    if (sourceNode.type === 'decision') {
      const used = usedDecisionHandles.get(edge.source) ?? new Set();
      if (edge.sourceHandle === 'yes' || edge.sourceHandle === 'no') sourceHandle = edge.sourceHandle;
      else if (YES.test(edge.label)) sourceHandle = 'yes';
      else if (NO.test(edge.label)) sourceHandle = 'no';
      else sourceHandle = used.has('yes') ? 'no' : 'yes';
      used.add(sourceHandle);
      usedDecisionHandles.set(edge.source, used);
    }
    const out = { id: edge.id, source: edge.source, target: edge.target, sourceHandle, targetHandle: 'input', style: edge.style };
    const label = edge.label || (sourceNode.type === 'decision' ? (sourceHandle === 'yes' ? 'Yes' : 'No') : '');
    if (label) out.label = label;
    return out;
  });
  for (const nodeId of usedDecisionHandles.keys()) {
    const count = edges.filter((e) => e.source === nodeId).length;
    if (count > 2) warnings.push(`Decision "${byId.get(nodeId).data.label}" has ${count} outgoing connections; Decisions have only Yes and No.`);
  }

  // Positions ----------------------------------------------------------------
  const laidOut = nodes.some((n) => !n.position);
  if (laidOut) {
    const positions = autoLayout(nodes, edges);
    for (const node of nodes) node.position = positions.get(node.id);
  }

  const vp = viewport && Number.isFinite(viewport.x) && Number.isFinite(viewport.y) && Number.isFinite(viewport.zoom) && !laidOut
    ? { x: viewport.x, y: viewport.y, zoom: Math.min(10, Math.max(0.01, viewport.zoom)) }
    : { x: 0, y: 0, zoom: 1 };

  return {
    name: cleanText(name, 200) || 'Imported drawing',
    description: cleanText(description, 2000),
    viewport: vp,
    nodes,
    edges,
    warnings,
    laidOut,
  };
}

function toNodeType(value) {
  const key = String(value ?? '').trim().toLowerCase();
  if (NODE_TYPE_INFO[key]) return key;
  return TYPE_ALIASES[key] ?? 'step';
}

function toPosition(position) {
  if (!position || typeof position !== 'object') return null;
  const x = Number(position.x);
  const y = Number(position.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const clamp = (n) => Math.round(Math.min(COORD_LIMIT, Math.max(-COORD_LIMIT, n)) * 100) / 100;
  return { x: clamp(x), y: clamp(y) };
}

function cleanText(value, max) {
  if (value == null) return '';
  return String(value).replace(/\s+/g, ' ').trim().slice(0, max);
}

class UniqueIds {
  constructor(prefix) {
    this.prefix = prefix;
    this.used = new Set();
    this.counter = 0;
  }

  /** Keeps a usable original id, otherwise makes one up. */
  take(original) {
    let id = /^[\w-]{1,100}$/.test(original) && !this.used.has(original) ? original : '';
    while (!id) {
      this.counter += 1;
      const candidate = `${this.prefix}${this.counter}`;
      if (!this.used.has(candidate)) id = candidate;
    }
    this.used.add(id);
    return id;
  }
}

// ---------------------------------------------------------------------------
// Auto layout

const COLUMN_GAP = 110;
const ROW_GAP = 60;

/**
 * Layered left-to-right layout (nodes connect on their left and right sides): a node's column
 * is its longest distance from a node without inputs; within a column nodes are ordered by the
 * average row of their predecessors; columns are centred on each other.
 */
export function autoLayout(nodes, edges) {
  const incoming = new Map(nodes.map((n) => [n.id, []]));
  const outgoing = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    if (e.source === e.target) continue;
    outgoing.get(e.source)?.push(e);
    incoming.get(e.target)?.push(e);
  }

  // Drop edges that close a cycle (DFS back edges) so the ranking terminates.
  const order = new Map(nodes.map((n, i) => [n.id, i]));
  const state = new Map();
  const forward = new Map(nodes.map((n) => [n.id, []]));
  const roots = nodes.filter((n) => incoming.get(n.id).length === 0);
  const visit = (id) => {
    state.set(id, 1);
    for (const e of outgoing.get(id)) {
      const s = state.get(e.target);
      if (s === 1) continue; // back edge
      forward.get(id).push(e);
      if (!s) visit(e.target);
    }
    state.set(id, 2);
  };
  for (const n of [...roots, ...nodes]) if (!state.get(n.id)) visit(n.id);

  // Longest-path ranks, in topological order of the acyclic edges.
  const indegree = new Map(nodes.map((n) => [n.id, 0]));
  for (const list of forward.values()) for (const e of list) indegree.set(e.target, indegree.get(e.target) + 1);
  const rank = new Map(nodes.map((n) => [n.id, 0]));
  const queue = nodes.filter((n) => indegree.get(n.id) === 0).map((n) => n.id);
  while (queue.length) {
    const id = queue.shift();
    for (const e of forward.get(id)) {
      rank.set(e.target, Math.max(rank.get(e.target), rank.get(id) + 1));
      indegree.set(e.target, indegree.get(e.target) - 1);
      if (indegree.get(e.target) === 0) queue.push(e.target);
    }
  }

  // Group into columns; order each column by the mean row of its predecessors ("No" below "Yes").
  const columns = [];
  for (const n of nodes) (columns[rank.get(n.id)] ??= []).push(n);
  const row = new Map();
  for (const column of columns) {
    if (!column) continue;
    const key = (n) => {
      const preds = incoming.get(n.id).filter((e) => row.has(e.source));
      if (!preds.length) return order.get(n.id);
      return preds.reduce((sum, e) => sum + row.get(e.source) + (e.sourceHandle === 'no' ? 0.5 : 0), 0) / preds.length;
    };
    column.sort((a, b) => key(a) - key(b) || order.get(a.id) - order.get(b.id));
    column.forEach((n, i) => row.set(n.id, i));
  }

  const positions = new Map();
  const heights = columns.map((col) => (col ?? []).reduce((h, n) => h + NODE_SIZE[n.type].height + ROW_GAP, -ROW_GAP));
  const tallest = Math.max(0, ...heights);
  let x = 0;
  columns.forEach((column, c) => {
    if (!column) return;
    const width = Math.max(...column.map((n) => NODE_SIZE[n.type].width));
    let y = (tallest - heights[c]) / 2;
    for (const n of column) {
      const size = NODE_SIZE[n.type];
      positions.set(n.id, { x: Math.round(x + (width - size.width) / 2), y: Math.round(y) });
      y += size.height + ROW_GAP;
    }
    x += width + COLUMN_GAP;
  });
  return positions;
}
