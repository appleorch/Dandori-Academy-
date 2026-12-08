import { describe, expect, it } from 'vitest';
import type { Simulation } from '../simulation/Simulation';
import {
  GOLDEN_ODDS,
  isRare,
  PALE_COAT_ODDS,
  PALE_KINDS,
  RARE_SIGHT_COUNT,
  rareSightName,
  spotted,
  SPOT_RANGE,
} from './rareSights';

function day() {
  const transforms = new Map([
    [1, { x: 2, z: 0 }],
    [2, { x: SPOT_RANGE + 5, z: 0 }],
    [3, { x: 0, z: 3 }],
    [4, { x: 1, z: 1 }],
  ]);
  return {
    captainTransform: { x: 0, z: 0 },
    transforms,
    workers: new Map([
      [1, {}],
      [2, {}],
    ]),
    enemies: new Map([
      [3, { kind: 'mossback', hp: 50 }],
      [4, { kind: 'gate', hp: 150 }],
    ]),
  } as unknown as Simulation;
}

describe('rare sights (L12)', () => {
  it('rolls each one once and keeps the answer for the day', () => {
    const sim = day();
    expect(isRare(sim, 1, GOLDEN_ODDS, () => 0)).toBe(true);
    // Asked again with a roll that would miss: still rare.
    expect(isRare(sim, 1, GOLDEN_ODDS, () => 0.99)).toBe(true);
    expect(isRare(sim, 3, PALE_COAT_ODDS, () => 0.99)).toBe(false);
    // A new day rolls afresh.
    expect(isRare(day(), 3, PALE_COAT_ODDS, () => 0)).toBe(true);
  });

  it('notes only the rare ones near the Warden, and never a gate', () => {
    const sim = day();
    for (const entity of [1, 2, 3, 4]) isRare(sim, entity, 1, () => 0);
    expect(spotted(sim).sort()).toEqual(['golden', 'pale:mossback']);
    sim.captainTransform.x = SPOT_RANGE + 5;
    expect(spotted(sim)).toEqual(['golden']);
  });

  it('names what the Field Guide lists', () => {
    expect(rareSightName('golden')).toBe('Golden Sproutling');
    expect(rareSightName('pale:mossback')).toBe('Pale Mossback');
    expect(PALE_KINDS.has('mimic')).toBe(false);
    expect(PALE_KINDS.has('gate')).toBe(false);
    expect(RARE_SIGHT_COUNT).toBe(PALE_KINDS.size + 1);
  });
});
