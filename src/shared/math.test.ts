import { describe, expect, it } from 'vitest';
import { lerpAngle, limitLength } from './math';

describe('math', () => {
  it('interpolates angles along the shorter arc across ±π', () => {
    const halfway = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
    expect(Math.abs(Math.abs(halfway) - Math.PI)).toBeLessThan(1e-9);
  });

  it('limits vector length in place', () => {
    const v = { x: 3, y: 4 };
    limitLength(v, 1);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
    expect(v.x / v.y).toBeCloseTo(0.75);
  });
});
