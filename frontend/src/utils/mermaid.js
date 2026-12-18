/**
 * Reads Mermaid flowcharts (`flowchart` / `graph`) into FlowSketch nodes and edges.
 *
 * Shapes: `{text}` / `{{text}}` → Decision; `([text])` / `((text))` / `(((text)))` → Start (no
 * incoming connections) or End (no outgoing ones); everything else → Step. Supported links:
 * `-->`, `---`, `-.->`, `==>`, `--x`, `--o`, `<-->`, with labels as `-->|text|` or `-- text -->`;
 * chains (`A --> B --> C`) and `&` (`A & B --> C`). Styling, classes, clicks and subgraph
 * boundaries are ignored (the nodes inside subgraphs are kept).
 */
import { ImportError, normalizeDiagram } from './importDiagram.js';

const IGNORED = /^(classDef|class|style|linkStyle|click|direction|accTitle|accDescr|title)\b/;
// Single hyphens are allowed inside ids ("my-node"); "--" always starts a link.
const ID = /^[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*/u;

// Longest openers first. [opener, closer, kind]
const SHAPES = [
  ['(((', ')))', 'terminal'],
  ['([', '])', 'terminal'],
  ['((', '))', 'terminal'],
  ['[[', ']]', 'step'],
  ['[(', ')]', 'step'],
  ['{{', '}}', 'decision'],
  ['[/', '/]', 'step'],
  ['[/', '\\]', 'step'],
  ['[\\', '\\]', 'step'],
  ['[\\', '/]', 'step'],
  ['[', ']', 'step'],
  ['(', ')', 'step'],
  ['{', '}', 'decision'],
  ['>', ']', 'step'],
];

/** Extracts the diagram from a ```mermaid code block if the text is Markdown. */
export function extractMermaid(text) {
  const block = /```\s*mermaid\s*\n([\s\S]*?)```/i.exec(text);
  return block ? block[1] : text;
}

export function parseMermaid(text, { name } = {}) {
  const source = extractMermaid(String(text ?? ''));
  const statements = splitStatements(source);
  if (!statements.length) throw new ImportError('Paste a Mermaid flowchart or choose a file first.');

  const header = /^(flowchart|graph)\b/i.exec(statements[0]);
  if (!header) {
    const kind = statements[0].split(/\s/)[0];
    throw new ImportError(`Only Mermaid flowcharts can be imported (starting with "flowchart" or "graph"), not "${kind}".`);
  }
  statements.shift();

  const nodes = new Map(); // id → { id, label, kind }
  const edges = [];
  const warnings = [];

  const define = (id, label, kind) => {
    const existing = nodes.get(id);
    if (!existing) nodes.set(id, { id, label: label ?? id, kind: kind ?? null });
    else {
      if (label != null) existing.label = label;
      if (kind) existing.kind = kind;
    }
  };

  for (const statement of statements) {
    if (/^subgraph\b/.test(statement) || statement === 'end' || IGNORED.test(statement)) continue;
    try {
      parseStatement(statement, define, edges);
    } catch (e) {
      warnings.push(`Skipped "${statement.slice(0, 60)}": ${e.message}`);
    }
  }
  if (!nodes.size) throw new ImportError('No nodes found in the Mermaid flowchart.');

  const hasIn = new Set(edges.map((e) => e.to));
  const hasOut = new Set(edges.map((e) => e.from));
  const result = normalizeDiagram({
    name,
    nodes: [...nodes.values()].map((n) => ({
      id: n.id,
      label: n.label,
      type:
        n.kind === 'decision'
          ? 'decision'
          : n.kind === 'terminal'
            ? !hasIn.has(n.id)
              ? 'start'
              : !hasOut.has(n.id)
                ? 'end'
                : 'step'
            : 'step',
    })),
    edges,
  });
  result.warnings.unshift(...warnings);
  return result;
}

/** Splits on new lines and `;`, dropping comments and blank lines. Keeps quoted text intact. */
function splitStatements(source) {
  const out = [];
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.replace(/%%.*$/, '').trim();
    if (!line) continue;
    let current = '';
    let quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      if (ch === ';' && !quoted) {
        if (current.trim()) out.push(current.trim());
        current = '';
      } else current += ch;
    }
    if (current.trim()) out.push(current.trim());
  }
  return out;
}

/** `group (link group)*` where `group` is `node (& node)*`. */
function parseStatement(statement, define, edges) {
  const reader = { text: statement, pos: 0 };
  let previous = readGroup(reader, define);
  if (!previous.length) throw new Error('expected a node');
  for (;;) {
    skipSpace(reader);
    if (reader.pos >= reader.text.length) return;
    const link = readLink(reader);
    if (!link) throw new Error(`unexpected "${reader.text.slice(reader.pos, reader.pos + 12)}"`);
    const next = readGroup(reader, define);
    if (!next.length) throw new Error('a connection needs a target node');
    for (const from of previous) for (const to of next) edges.push({ from, to, label: link.label });
    previous = next;
  }
}

function readGroup(reader, define) {
  const ids = [];
  for (;;) {
    skipSpace(reader);
    const id = readNode(reader, define);
    if (!id) break;
    ids.push(id);
    skipSpace(reader);
    if (reader.text[reader.pos] !== '&') break;
    reader.pos += 1;
  }
  return ids;
}

function readNode(reader, define) {
  const match = ID.exec(reader.text.slice(reader.pos));
  if (!match) return null;
  const trimmed = match[0];
  reader.pos += trimmed.length;
  if (reader.text.startsWith(':::', reader.pos)) {
    reader.pos += 3;
    reader.pos += (ID.exec(reader.text.slice(reader.pos))?.[0].length ?? 0);
  }
  // New shape syntax: A@{ shape: diamond, label: "Text" }
  if (reader.text.startsWith('@{', reader.pos)) {
    const close = reader.text.indexOf('}', reader.pos);
    if (close === -1) throw new Error('unclosed "@{"');
    const body = reader.text.slice(reader.pos + 2, close);
    reader.pos = close + 1;
    const shape = /shape\s*:\s*([\w-]+)/.exec(body)?.[1] ?? '';
    const label = /label\s*:\s*"([^"]*)"/.exec(body)?.[1];
    const kind = /diam|decision|question|hex/.test(shape) ? 'decision' : /stadium|pill|circle|terminal|start|stop|rounded/.test(shape) ? 'terminal' : 'step';
    define(trimmed, label != null ? cleanLabel(label) : undefined, kind);
    return trimmed;
  }
  for (const [open, close, kind] of SHAPES) {
    if (!reader.text.startsWith(open, reader.pos)) continue;
    const start = reader.pos + open.length;
    let end;
    if (reader.text[start] === '"') {
      const q = reader.text.indexOf('"', start + 1);
      end = q === -1 ? -1 : reader.text.indexOf(close, q + 1);
    } else {
      end = reader.text.indexOf(close, start);
    }
    if (end === -1) continue;
    reader.pos = end + close.length;
    define(trimmed, cleanLabel(reader.text.slice(start, end)), kind);
    return trimmed;
  }
  define(trimmed);
  return trimmed;
}

/** Links: optional `<`, a line of `-`, `=` or `.`, optional head, optional label. */
function readLink(reader) {
  const rest = reader.text.slice(reader.pos);
  // Text in the middle: A -- text --> B, A == text ==> B, A -. text .-> B
  const inline = /^<?(--|==|-\.)(?![-=.>])\s*([^-=.|][^|]*?)\s*(-{2,}[>xo]?|={2,}[>xo]?|\.-+[>xo]?)/.exec(rest);
  if (inline) {
    reader.pos += inline[0].length;
    return { label: cleanLabel(inline[2]) };
  }
  const plain = /^<?(?:-{2,}|={2,}|-\.+-)[>xo]?|^~~~/.exec(rest);
  if (!plain) return null;
  reader.pos += plain[0].length;
  const piped = /^\s*\|(?:\s*"([^"]*)"\s*|([^|]*))\|/.exec(reader.text.slice(reader.pos));
  if (piped) reader.pos += piped[0].length;
  return { label: piped ? cleanLabel(piped[1] ?? piped[2]) : '' };
}

function skipSpace(reader) {
  while (reader.pos < reader.text.length && /\s/.test(reader.text[reader.pos])) reader.pos += 1;
}

function cleanLabel(text) {
  return text
    .trim()
    .replace(/^"(.*)"$/s, '$1')
    .replace(/^`(.*)`$/s, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/#quot;/g, '"')
    .replace(/#amp;/g, '&')
    .replace(/#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .trim();
}
