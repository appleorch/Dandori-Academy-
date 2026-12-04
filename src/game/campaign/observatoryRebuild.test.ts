import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { checkHazards } from '../world/hazardLint';
import { FROSTGLASS_OBSERVATORY } from './observatory';

beforeAll(async () => {
  await initPhysics();
});

describe('the Frostglass Observatory rebuilt', () => {
  it('every spark line and drip has a purpose', () => {
    const bad = checkHazards(defineLevel(FROSTGLASS_OBSERVATORY)).filter(
      (c) => c.purposes.length === 0,
    );
    expect(bad.map((c) => `${c.kind}#${c.index} (${c.at.x}, ${c.at.z})`)).toEqual([]);
  });

  it('every find can be carried home once the way is open; the ponds are deep in the middle', () => {
    const sim = new Simulation(
      defineLevel({
        ...FROSTGLASS_OBSERVATORY,
        gates: [],
        bridges: (FROSTGLASS_OBSERVATORY.bridges ?? []).map((b) => ({ ...b, built: true })),
      }),
      { story: true },
    );
    const stuck = sim.level.treasures.filter((t) => {
      const dry = sim.kilnField.dist[sim.nav.cellIndexAt(t.x, t.z)];
      const wet = sim.wadeKilnField.dist[sim.wadeNav.cellIndexAt(t.x, t.z)];
      return !Number.isFinite(dry) && !Number.isFinite(wet);
    });
    expect(stuck.map((t) => t.id)).toEqual([]);
    expect(sim.inWater(-120, 90)).toBe(true);
    expect(sim.inWater(40, 115)).toBe(true);
    expect(sim.inWater(-120, 102)).toBe(false);
  });
});
