import { describe, expect, it } from 'vitest';
import {
  doorSpot,
  doorWay,
  footprint,
  placeProblem,
  snapped,
  turnAngle,
  type Ground,
  type Turn,
} from './placement';

const SIZE = { w: 10, d: 6 };
const OPEN: Ground = { solids: [], buildings: [], closed: [] };

describe('setting a building down', () => {
  it('snaps to the grid and swaps width and depth on a quarter turn', () => {
    expect(snapped({ x: 3.4, z: -7.6, turn: 1 })).toEqual({ x: 3, z: -8, turn: 1 });
    expect(footprint(SIZE, { x: 0, z: 0, turn: 0 })).toEqual({ x: 0, z: 0, w: 10, d: 6 });
    expect(footprint(SIZE, { x: 0, z: 0, turn: 3 })).toEqual({ x: 0, z: 0, w: 6, d: 10 });
  });

  it('turns the door with the building, matching how the model turns', () => {
    for (const turn of [0, 1, 2, 3] as Turn[]) {
      const angle = turnAngle(turn);
      // A model's front (+z) turned about the vertical by its angle.
      const front = { x: Math.sin(angle), z: Math.cos(angle) };
      expect(front.x).toBeCloseTo(doorWay(turn).x);
      expect(front.z).toBeCloseTo(doorWay(turn).z);
    }
    expect(doorSpot({ x: 0, z: 0, w: 10, d: 6 }, 0)).toEqual({ x: 0, z: 4.4 });
  });

  it('fits on open ground, but not off the grounds, on closed ground or against anything', () => {
    expect(placeProblem(SIZE, { x: 0, z: 0, turn: 0 }, OPEN)).toBeNull();
    expect(placeProblem(SIZE, { x: 66, z: 0, turn: 0 }, OPEN)).toBe('outside');
    const closed = { ...OPEN, closed: [{ x: 20, z: 0, w: 10, d: 10 }] };
    expect(placeProblem(SIZE, { x: 14, z: 0, turn: 0 }, closed)).toBe('closed');
    const house = { ...OPEN, solids: [{ x: 0, z: -4.5, w: 4, d: 4 }] };
    expect(placeProblem(SIZE, { x: 0, z: 0, turn: 0 }, house)).toBe('blocked');
    expect(placeProblem(SIZE, { x: 0, z: 1.5, turn: 0 }, house)).toBeNull();
    // Another building needs a path's width between them.
    const neighbour = { ...OPEN, buildings: [{ x: 10.5, z: 0, w: 10, d: 6 }] };
    expect(placeProblem(SIZE, { x: 0, z: 0, turn: 0 }, neighbour)).toBe('blocked');
    expect(placeProblem(SIZE, { x: -1, z: 0, turn: 0 }, neighbour)).toBeNull();
  });

  it('keeps the door clear', () => {
    const post = { ...OPEN, solids: [{ x: 0, z: 4.5, w: 1, d: 1 }] };
    expect(placeProblem(SIZE, { x: 0, z: 0, turn: 0 }, post)).toBe('door');
    // Turned away from it, the door opens onto clear ground.
    expect(placeProblem(SIZE, { x: 0, z: 1.5, turn: 2 }, post)).toBe('blocked');
    expect(placeProblem(SIZE, { x: 0, z: 0, turn: 2 }, post)).toBeNull();
  });
});
