import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { CISTERN_LAKE, MIRE_LAKE, SUNKEN_ORCHARD } from './orchard';

/** The Orchard at the end of the story: every gate broken, every bridge built. */
function opened(): Simulation {
  const level = defineLevel({
    ...SUNKEN_ORCHARD,
    gates: [],
    bridges: (SUNKEN_ORCHARD.bridges ?? []).map((bridge) => ({ ...bridge, built: true })),
  });
  return new Simulation(level, { story: true });
}

const sluice = (lake: number) =>
  SUNKEN_ORCHARD.gates?.find((gate) => gate.drains?.lake === lake)?.drains;

beforeAll(async () => {
  await initPhysics();
});

describe('the Sunken Orchard on terrain', () => {
  it('every find can be carried home, by someone, once the way is open', () => {
    const sim = opened();
    const stuck = sim.level.treasures.filter((t) => {
      const dry = sim.kilnField.dist[sim.nav.cellIndexAt(t.x, t.z)];
      const wet = sim.wadeKilnField.dist[sim.wadeNav.cellIndexAt(t.x, t.z)];
      return !Number.isFinite(dry) && !Number.isFinite(wet);
    });
    expect(stuck.map((t) => t.id)).toEqual([]);
  });

  it('Watering Can Island stands dry in a deep ring, crossed at its bridges', () => {
    const sim = opened();
    expect(sim.inWater(-64, 55)).toBe(false);
    expect(sim.inWater(-64, 28)).toBe(true);
    expect(sim.inWater(-95, 40)).toBe(true);
    expect(sim.inWater(-95, 55)).toBe(false);
    expect(sim.nav.lineOfSight(-104, 55, -86, 55)).toBe(true);
  });

  it('the Cistern drains: the water falls and uncovers the orchard floor', () => {
    const sim = opened();
    expect(sim.inWater(-66, -100)).toBe(true);
    const drains = sluice(CISTERN_LAKE);
    expect(drains).toBeDefined();
    if (drains) sim.setLakeLevel(drains.lake, drains.to);
    expect(sim.inWater(-66, -100)).toBe(false);
    expect(Number.isFinite(sim.kilnField.dist[sim.nav.cellIndexAt(-62, -97)])).toBe(true);
  });

  it('the Mire Lord’s pond falls to a small deep pool once its sluice is broken', () => {
    const sim = opened();
    expect(sim.inWater(16, 92)).toBe(true);
    expect(sim.inWater(16, 82)).toBe(true);
    const drains = sluice(MIRE_LAKE);
    if (drains) sim.setLakeLevel(drains.lake, drains.to);
    expect(sim.inWater(16, 92)).toBe(true);
    expect(sim.inWater(16, 82)).toBe(false);
  });

  it('the overflow channel is shallow enough for anyone to wade', () => {
    const sim = opened();
    expect(sim.inWater(42, 0)).toBe(false);
    expect(sim.surfaceAt(42, 0)).not.toBeNull();
  });

  it('the Mire Lord carries the Diving Bell', () => {
    expect(SUNKEN_ORCHARD.enemies.find((e) => e.gear === 'divingBell')?.kind).toBe('mirelord');
  });
});
