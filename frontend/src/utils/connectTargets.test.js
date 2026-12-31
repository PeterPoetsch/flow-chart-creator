import { describe, expect, it } from 'vitest';
import { connectOptions, resolveConnection } from './connectTargets.js';

const from = { nodeId: 'a', handle: 'yes' };
const allow = () => true;

describe('connectOptions', () => {
  it('offers one button per output', () => {
    expect(connectOptions('step')).toEqual([{ handle: 'output', short: 'Connect', label: 'Connect' }]);
    expect(connectOptions('decision').map((o) => o.label)).toEqual(['Connect Yes', 'Connect No']);
    expect(connectOptions('end')).toEqual([]);
  });
});

describe('resolveConnection', () => {
  it('connects to the input of the tapped node', () => {
    expect(resolveConnection(from, { id: 'b', type: 'end' }, allow)).toEqual({
      connection: { source: 'a', sourceHandle: 'yes', target: 'b', targetHandle: 'input' },
    });
  });

  it('explains why a node cannot be the target', () => {
    expect(resolveConnection(from, { id: 'a', type: 'decision' }, allow).reason).toMatch(/different node/);
    expect(resolveConnection(from, { id: 'b', type: 'start' }, allow).reason).toMatch(/no input/);
    expect(resolveConnection(from, { id: 'b', type: 'step' }, () => false).reason).toMatch(/already connected/);
  });
});
