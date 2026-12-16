import { describe, expect, it, vi } from 'vitest';

vi.mock('html-to-image', () => ({ toPng: vi.fn(), toSvg: vi.fn() }));
const { computeExportFrame, safePixelRatio } = await import('./exportDiagram.js');

describe('computeExportFrame', () => {
  it('fits the full diagram plus padding, regardless of the current viewport', () => {
    const frame = computeExportFrame({ x: -100, y: 50, width: 400, height: 200 }, 40);
    expect(frame).toEqual({ width: 480, height: 280, transform: 'translate(140px, -10px) scale(1)' });
  });
});

describe('safePixelRatio', () => {
  it('uses 2x for normal diagrams', () => {
    expect(safePixelRatio(1600, 900)).toBe(2);
  });
  it('scales down for huge diagrams to stay within canvas limits', () => {
    const ratio = safePixelRatio(12000, 6000);
    expect(ratio).toBeLessThan(2);
    expect(12000 * 6000 * ratio * ratio).toBeLessThanOrEqual(16_000_000 + 1);
  });
});
