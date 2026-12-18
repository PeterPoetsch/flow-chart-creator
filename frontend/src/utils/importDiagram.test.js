import { describe, expect, it } from 'vitest';
import { ImportError, normalizeDiagram, parseDrawingJson, toExportFile } from './importDiagram.js';
import { parseMermaid } from './mermaid.js';

const handlesOk = (d) => {
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  for (const e of d.edges) {
    const s = byId.get(e.source);
    expect(s, `edge ${e.id} source`).toBeTruthy();
    expect(byId.get(e.target)).toBeTruthy();
    expect(s.type).not.toBe('end');
    expect(byId.get(e.target).type).not.toBe('start');
    expect(e.targetHandle).toBe('input');
    expect(s.type === 'decision' ? ['yes', 'no'] : ['output']).toContain(e.sourceHandle);
  }
};

describe('JSON import', () => {
  it('round-trips a FlowSketch export unchanged', () => {
    const drawing = {
      name: 'Journey',
      description: 'd',
      viewport: { x: 5, y: 6, zoom: 1.2 },
      nodes: [
        { id: 'a', type: 'start', position: { x: 0, y: 0 }, data: { label: 'Go', accent: 'teal' } },
        { id: 'b', type: 'decision', position: { x: 300, y: 0 }, data: { label: 'Ok?', description: 'check' } },
        { id: 'c', type: 'end', position: { x: 600, y: 0 }, data: { label: 'Done' } },
      ],
      edges: [
        { id: 'e1', source: 'a', target: 'b', sourceHandle: 'output', targetHandle: 'input', style: 'smoothstep' },
        { id: 'e2', source: 'b', target: 'c', sourceHandle: 'no', targetHandle: 'input', label: 'Nope', style: 'straight' },
      ],
    };
    const result = parseDrawingJson(JSON.stringify(toExportFile(drawing)));
    expect(result.nodes).toEqual(drawing.nodes);
    expect(result.edges).toEqual(drawing.edges);
    expect(result.viewport).toEqual(drawing.viewport);
    expect(result.laidOut).toBe(false);
    expect(result.warnings).toEqual([]);
  });

  it('accepts the simplified AI format inside a code fence and lays it out', () => {
    const text = '```json\n' + JSON.stringify({
      name: 'Checkout',
      nodes: [
        { id: 'start', type: 'start', label: 'Cart' },
        { id: 'pay', type: 'decision', label: 'Paid?' },
        { id: 'ok', type: 'end', label: 'Thanks' },
        { id: 'retry', type: 'step', label: 'Retry payment' },
      ],
      edges: [
        { from: 'start', to: 'pay' },
        { from: 'pay', to: 'ok', label: 'Yes' },
        { from: 'pay', to: 'retry', label: 'No' },
        { from: 'retry', to: 'pay' },
      ],
    }) + '\n```';
    const d = parseDrawingJson(text);
    expect(d.name).toBe('Checkout');
    expect(d.laidOut).toBe(true);
    expect(d.nodes.every((n) => Number.isFinite(n.position.x) && Number.isFinite(n.position.y))).toBe(true);
    expect(d.edges.find((e) => e.target === 'ok').sourceHandle).toBe('yes');
    expect(d.edges.find((e) => e.target === 'retry').sourceHandle).toBe('no');
    // Columns run left to right.
    const x = Object.fromEntries(d.nodes.map((n) => [n.id, n.position.x]));
    expect(x.start).toBeLessThan(x.pay);
    expect(x.pay).toBeLessThan(x.ok);
    handlesOk(d);
  });

  it('repairs types, ids and connections, and says so', () => {
    const d = normalizeDiagram({
      nodes: [
        { id: 'x y', type: 'Condition', label: 'Q' },
        { id: 'b', type: 'stop', text: 'B' },
        { id: 'b', label: 'dup' },
        { id: 'c', type: 'begin' },
      ],
      edges: [
        { source: 'x y', target: 'b' },
        { source: 'b', target: 'c' },
        { source: 'c', target: 'missing' },
      ],
    });
    expect(d.nodes.map((n) => n.type)).toEqual(['decision', 'step', 'step']);
    expect(d.nodes[0].id).toMatch(/^[\w-]+$/);
    expect(d.nodes[2].data.label).toBe('Start');
    expect(d.edges).toHaveLength(2);
    expect(d.edges[0].label).toBe('Yes');
    expect(d.warnings.length).toBeGreaterThanOrEqual(3);
    handlesOk(d);
  });

  it('rejects things that are not diagrams', () => {
    expect(() => parseDrawingJson('')).toThrow(ImportError);
    expect(() => parseDrawingJson('{nope')).toThrow(/not valid JSON/);
    expect(() => parseDrawingJson('[]')).toThrow(ImportError);
    expect(() => parseDrawingJson('{"nodes": []}')).toThrow(/no nodes/);
    expect(() => parseDrawingJson('{"format":"other","nodes":[{}]}')).toThrow(/Unknown file format/);
  });
});

describe('Mermaid import', () => {
  it('reads shapes, labels, chains and & groups', () => {
    const d = parseMermaid(`
      flowchart TD
        %% a comment
        A([Visit shop]) --> B[Browse products] --> C{Add to cart?}
        C -->|Yes| D[Checkout]
        C -- No --> E((Leave))
        D & B -.-> F["Newsletter <br/> signup"]
        F ==> G(((Done)))
        classDef red fill:#f00
        class A red
    `);
    const byLabel = Object.fromEntries(d.nodes.map((n) => [n.data.label, n]));
    expect(byLabel['Visit shop'].type).toBe('start');
    expect(byLabel['Browse products'].type).toBe('step');
    expect(byLabel['Add to cart?'].type).toBe('decision');
    expect(byLabel.Leave.type).toBe('end');
    expect(byLabel['Newsletter signup'].type).toBe('step');
    expect(byLabel.Done.type).toBe('end');
    expect(d.edges).toHaveLength(7);
    const yes = d.edges.find((e) => e.target === 'D');
    const no = d.edges.find((e) => e.target === 'E');
    expect([yes.sourceHandle, yes.label]).toEqual(['yes', 'Yes']);
    expect([no.sourceHandle, no.label]).toEqual(['no', 'No']);
    expect(d.warnings).toEqual([]);
    handlesOk(d);
  });

  it('handles graph LR, semicolons, subgraphs, compact links and Markdown', () => {
    const d = parseMermaid('# Doc\n\n```mermaid\ngraph LR;\n  subgraph one\n    a-->b;b---c\n  end\n  c-->|"quoted | text"|a\n```\n');
    expect(d.nodes.map((n) => n.id)).toEqual(['a', 'b', 'c']);
    expect(d.edges.map((e) => `${e.source}>${e.target}`)).toEqual(['a>b', 'b>c', 'c>a']);
    handlesOk(d);
  });

  it('refuses other Mermaid diagram types', () => {
    expect(() => parseMermaid('sequenceDiagram\n A->>B: hi')).toThrow(/Only Mermaid flowcharts/);
    expect(() => parseMermaid('')).toThrow(ImportError);
  });

  it('keeps going past lines it cannot read', () => {
    const d = parseMermaid('flowchart LR\n A --> B\n A --> \n B --> C');
    expect(d.edges).toHaveLength(2);
    expect(d.warnings[0]).toMatch(/Skipped/);
  });
});

describe('AI prompt', () => {
  it('contains an example that imports cleanly', async () => {
    const { AI_PROMPT } = await import('./aiPrompt.js');
    const example = /```json\n([\s\S]*?)\n```/.exec(AI_PROMPT)[1];
    const d = parseDrawingJson(example);
    expect(d.nodes).toHaveLength(5);
    expect(d.warnings).toEqual([]);
    handlesOk(d);
  });
});
