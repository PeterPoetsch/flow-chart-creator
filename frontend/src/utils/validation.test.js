import { describe, expect, it } from 'vitest';
import { validateDrawing } from './validation.js';

const node = (id, type, label = id) => ({ id, type, position: { x: 0, y: 0 }, data: { label } });
const edge = (id, source, target, sourceHandle = 'output', targetHandle = 'input') => ({
  id,
  source,
  target,
  sourceHandle,
  targetHandle,
});
const codes = (warnings) => warnings.map((w) => w.code).sort();

describe('validateDrawing', () => {
  it('returns no warnings for an empty drawing', () => {
    expect(validateDrawing([], [])).toEqual([]);
  });

  it('accepts a complete, well-formed flow', () => {
    const nodes = [node('s', 'start'), node('a', 'step'), node('d', 'decision'), node('e1', 'end'), node('e2', 'end')];
    const edges = [
      edge('1', 's', 'a'),
      edge('2', 'a', 'd'),
      edge('3', 'd', 'e1', 'yes'),
      edge('4', 'd', 'e2', 'no'),
    ];
    expect(validateDrawing(nodes, edges)).toEqual([]);
  });

  it('reports a missing Start and End node', () => {
    const result = validateDrawing([node('a', 'step')], []);
    expect(codes(result)).toEqual(['no-end', 'no-incoming', 'no-outgoing', 'no-start']);
  });

  it('allows several Start nodes', () => {
    const nodes = [node('s1', 'start'), node('s2', 'start'), node('e', 'end')];
    const edges = [edge('1', 's1', 'e'), edge('2', 's2', 'e')];
    expect(validateDrawing(nodes, edges)).toEqual([]);
  });

  it('reports a Decision without its Yes or No branch', () => {
    const nodes = [node('s', 'start'), node('d', 'decision'), node('e', 'end')];
    const onlyYes = validateDrawing(nodes, [edge('1', 's', 'd'), edge('2', 'd', 'e', 'yes')]);
    expect(onlyYes.map((w) => w.message)).toContain('Decision “d” is missing its No branch.');
    const onlyNo = validateDrawing(nodes, [edge('1', 's', 'd'), edge('2', 'd', 'e', 'no')]);
    expect(onlyNo.map((w) => w.message)).toContain('Decision “d” is missing its Yes branch.');
    const none = validateDrawing(nodes, [edge('1', 's', 'd')]);
    expect(none.find((w) => w.code === 'decision-branches').message).toMatch(/Yes and No/);
  });

  it('reports an End node with outgoing connections', () => {
    const nodes = [node('s', 'start'), node('e', 'end'), node('a', 'step')];
    const result = validateDrawing(nodes, [edge('1', 's', 'e'), edge('2', 'e', 'a'), edge('3', 'a', 'e')]);
    expect(result.find((w) => w.code === 'end-outgoing')).toMatchObject({ nodeId: 'e' });
  });

  it('reports nodes that cannot be reached from any Start', () => {
    const nodes = [node('s', 'start'), node('e', 'end'), node('a', 'step'), node('b', 'step')];
    const edges = [edge('1', 's', 'e'), edge('2', 'a', 'b'), edge('3', 'b', 'a'), edge('4', 'b', 'e')];
    const unreachable = validateDrawing(nodes, edges).filter((w) => w.code === 'unreachable');
    expect(unreachable.map((w) => w.nodeId).sort()).toEqual(['a', 'b']);
  });

  it('reports duplicate edges between the same handles', () => {
    const nodes = [node('s', 'start'), node('e', 'end')];
    const result = validateDrawing(nodes, [edge('1', 's', 'e'), edge('2', 's', 'e')]);
    expect(result).toEqual([expect.objectContaining({ code: 'duplicate-edge', edgeId: '2' })]);
  });

  it('uses a placeholder for nodes without a label', () => {
    const result = validateDrawing([node('a', 'step', '  ')], []);
    expect(result.find((w) => w.code === 'no-incoming').message).toBe('Step Untitled step has no incoming connection.');
  });
});
