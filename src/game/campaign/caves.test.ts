import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { QUAD_ICEHOUSE } from './quad';
import { ORCHARD_ROOTS } from './orchard';

beforeAll(async () => {
  await initPhysics();
});

describe('the caves rebuilt as puzzles (C5)', () => {
  it('the Ice House: a gallery up a ramp, an ice wall across it, and a pool a sluice lets down', () => {
    const level = defineLevel(QUAD_ICEHOUSE);
    const part = level.treasures.find((t) => t.id === 'part-moon-dial');
    expect(part).toBeDefined();
    // The part is up on the gallery, beyond the ice wall.
    const gallery = level.plateaus?.[0];
    expect(gallery?.height).toBe(3);
    const wall = level.gates?.find((g) => g.style === 'crystal');
    expect(wall && part && wall.x < part.x).toBe(true);
    expect(level.ramps?.length).toBe(1);
    expect(level.ledges?.length).toBe(1);
    // The relic in the pool is under deep water until the sluice is broken.
    const sim = new Simulation(level);
    const relic = level.treasures.find((t) => t.id === 'relic-28');
    if (!relic) throw new Error('no relic in the pool');
    expect(sim.inWater(relic.x, relic.z)).toBe(true);
    const sluice = level.gates?.find((g) => g.style === 'sluice');
    if (!sluice?.drains) throw new Error('no sluice');
    sim.setLakeLevel(sluice.drains.lake, sluice.drains.to);
    expect(sim.inWater(relic.x, relic.z)).toBe(false);
    sim.dispose();
  });

  it('the Root Cellar: the Kiln on a shelf, a drop down and a ramp back, a wading pool', () => {
    const level = defineLevel(ORCHARD_ROOTS);
    const shelf = level.plateaus?.[0];
    if (!shelf) throw new Error('no shelf');
    expect(Math.abs(level.kiln.x - shelf.x)).toBeLessThan(shelf.w / 2);
    expect(level.ledges?.length).toBe(1);
    expect(level.ramps?.length).toBe(1);
    // The pool is shallow: anyone wades it, slowly; nobody drowns.
    const sim = new Simulation(level);
    const relic = level.treasures.find((t) => t.id === 'relic-28');
    if (!relic) throw new Error('no relic in the pool');
    expect(sim.surfaceAt(relic.x, relic.z)).not.toBeNull();
    expect(sim.inWater(relic.x, relic.z)).toBe(false);
    sim.dispose();
  });
});
