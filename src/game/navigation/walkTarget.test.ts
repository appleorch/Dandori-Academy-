import { describe, expect, it } from 'vitest';
import { FlowField } from '../pathfinding/flowField';
import { NavGrid } from './NavGrid';
import { reachableSpot, WalkWatch } from './walkTarget';

describe('walks sent by a tap', () => {
  // A river runs north to south across the middle; the walker is on the west bank.
  const nav = new NavGrid(20, 10, [{ x: 0, z: 0, w: 2, d: 10 }]);
  const field = new FlowField(nav);
  field.compute(nav.cellIndexAt(-6, 0));

  it('goes to the tapped place when it can be reached', () => {
    expect(reachableSpot(nav, field, { x: -3, z: 2 })).toEqual({ x: -3, z: 2 });
  });

  it('stops at the near bank when the tap was across the river', () => {
    const spot = reachableSpot(nav, field, { x: 6, z: 2 });
    expect(spot?.x).toBeLessThan(-1);
    expect(spot?.x).toBeGreaterThan(-3);
  });

  it('gives up a walk that is pressed against a wall, not one that is moving', () => {
    const watch = new WalkWatch(1.5, 0.5);
    let x = 0;
    for (let i = 0; i < 300; i++) {
      x += 0.1;
      expect(watch.update(x, 0, 1 / 60)).toBe(false);
    }
    let gaveUp = false;
    for (let i = 0; i < 100 && !gaveUp; i++) gaveUp = watch.update(x, 0, 1 / 60);
    expect(gaveUp).toBe(true);
  });
});
