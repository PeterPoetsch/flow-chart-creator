import { describe, expect, it } from 'vitest';
import { safeFilename } from './filename.js';

describe('safeFilename', () => {
  it.each([
    ['Customer onboarding journey', 'svg', 'customer-onboarding-journey.svg'],
    ['  Q3 / Q4: plan?  ', 'png', 'q3-q4-plan.png'],
    ['Über-Größe café', 'png', 'uber-grosse-cafe.png'],
    ['../../etc/passwd', 'svg', 'etc-passwd.svg'],
    ['', 'png', 'drawing.png'],
    ['***', 'png', 'drawing.png'],
    ['CON', 'svg', 'drawing.svg'],
    [null, 'svg', 'drawing.svg'],
  ])('%j → %s', (name, ext, expected) => {
    expect(safeFilename(name, ext)).toBe(expected);
  });

  it('limits the length', () => {
    expect(safeFilename('a'.repeat(300), 'png')).toBe(`${'a'.repeat(80)}.png`);
  });
});
