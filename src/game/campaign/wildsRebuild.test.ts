import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { AUTUMN_WILDS } from './wilds';

beforeAll(async () => {
  await initPhysics();
});

describe('the Autumn Wilds on terrain', () => {
  const opened = () =>
    new Simulation(
      defineLevel({
        ...AUTUMN_WILDS,
        gates: [],
        bridges: (AUTUMN_WILDS.bridges ?? []).map((b) => ({ ...b, built: true })),
      }),
      { story: true },
    );

  it('every find can be carried home once the way is open', () => {
    const sim = opened();
    const stuck = sim.level.treasures.filter((t) => {
      const dry = sim.kilnField.dist[sim.nav.cellIndexAt(t.x, t.z)];
      const wet = sim.wadeKilnField.dist[sim.wadeNav.cellIndexAt(t.x, t.z)];
      return !Number.isFinite(dry) && !Number.isFinite(wet);
    });
    expect(stuck.map((t) => t.id)).toEqual([]);
  });

  it('the stream is deep, but for its ford upstream and its bridge', () => {
    const sim = opened();
    expect(sim.inWater(-60, 85)).toBe(true);
    expect(sim.inWater(-60, 130)).toBe(true);
    expect(sim.inWater(-60, 66)).toBe(false);
    expect(sim.surfaceAt(-60, 66)).not.toBeNull();
    expect(sim.nav.lineOfSight(-70, 66, -50, 66)).toBe(true);
    expect(sim.inWater(-60, 104)).toBe(false);
  });
});
