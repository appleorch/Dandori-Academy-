import { describe, expect, it } from 'vitest';
import { dropPin, MAX_PLAN, pinAt, pinsLeft, PIN_REACHED } from './plan';

describe('a plan on the map (L5)', () => {
  it('takes up to three pins, the oldest going first, and a drop on a pin takes it away', () => {
    let plan = dropPin([], 0, 0);
    plan = dropPin(plan, 20, 0);
    plan = dropPin(plan, 40, 0);
    expect(plan).toHaveLength(MAX_PLAN);
    plan = dropPin(plan, 60, 0);
    expect(plan.map((pin) => pin.x)).toEqual([20, 40, 60]);
    plan = dropPin(plan, 41, 1);
    expect(plan.map((pin) => pin.x)).toEqual([20, 60]);
  });

  it('finds the pin a tap lands on, and clears a pin once the Warden reaches it', () => {
    const plan = [
      { x: 0, z: 0 },
      { x: 30, z: 0 },
    ];
    expect(pinAt(plan, 29, 2)).toBe(1);
    expect(pinAt(plan, 15, 0)).toBe(-1);
    expect(pinsLeft(plan, 30, PIN_REACHED - 0.5)).toEqual([{ x: 0, z: 0 }]);
    // Nothing reached: the very same plan, so nothing redraws.
    expect(pinsLeft(plan, 15, 0)).toBe(plan);
  });
});
