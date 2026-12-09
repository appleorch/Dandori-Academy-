import { describe, expect, it } from 'vitest';
import { clockIvy, ivySpot, IVY_MAX } from './clockIvy';

describe('the stopped Clock’s ivy (F2)', () => {
  it('creeps up a day at a time while the Clock stands unfinished', () => {
    expect(clockIvy(0, 0, 42)).toBe(0);
    expect(clockIvy(5, 0, 42)).toBe(5);
    expect(clockIvy(99, 0, 42)).toBe(IVY_MAX);
  });

  it('is cut back by parts brought home, and gone once the Clock is whole', () => {
    expect(clockIvy(10, 3, 42)).toBe(4);
    expect(clockIvy(10, 8, 42)).toBe(0);
    expect(clockIvy(200, 42, 42)).toBe(0);
  });

  it('grows round the dais edge, higher the more there is', () => {
    for (let i = 0; i < IVY_MAX; i++) {
      const spot = ivySpot(i, 9, 9);
      expect(Math.max(Math.abs(spot.x), Math.abs(spot.z))).toBeCloseTo(4.5);
    }
    expect(ivySpot(IVY_MAX - 1, 9, 9).y).toBeGreaterThan(ivySpot(0, 9, 9).y);
  });
});
