import { describe, expect, it } from 'vitest';
import { buildPreviewGeometry, diamondPoints } from './drawingPreview.js';

describe('buildPreviewGeometry', () => {
  it('returns null for an empty preview', () => {
    expect(buildPreviewGeometry({ nodes: [], edges: [] })).toBeNull();
    expect(buildPreviewGeometry(undefined)).toBeNull();
  });

  it('computes a padded viewBox and edge lines between node centers', () => {
    const geo = buildPreviewGeometry({
      nodes: [
        { x: 0, y: 0, type: 'start' },
        { x: 300, y: 100, type: 'step' },
      ],
      edges: [[0, 1], [0, 5]],
    });
    expect(geo.viewBox).toBe('-40 -40 580 252');
    expect(geo.edges).toEqual([{ x1: 90, y1: 28, x2: 400, y2: 136 }]);
  });
});

describe('diamondPoints', () => {
  it('returns the four corners', () => {
    expect(diamondPoints(0, 0, 100, 50)).toBe('50,0 100,25 50,50 0,25');
  });
});
