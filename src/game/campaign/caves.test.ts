import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { QUAD_ICEHOUSE } from './quad';
import { FOUNDRY_FLUE } from './foundry';
import { OBSERVATORY_VAULT } from './observatory';
import { WILDS_CRYPT } from './wilds';
import { ORCHARD_DEEP, ORCHARD_ROOTS } from './orchard';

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

  it('the Sunken Cistern: a deep channel to swim or bridge, the part up on the brick walk', () => {
    const level = defineLevel(ORCHARD_DEEP);
    const sim = new Simulation(level);
    const bridge = level.bridges?.[0];
    if (!bridge) throw new Error('no bridge');
    expect(sim.inWater(bridge.x, bridge.z)).toBe(true);
    const part = level.treasures.find((t) => t.id === 'part-centre-arbor');
    const walk = level.plateaus?.[0];
    if (!part || !walk) throw new Error('no part on a walk');
    expect(Math.abs(part.x - walk.x) <= walk.w / 2 && Math.abs(part.z - walk.z) <= walk.d / 2).toBe(
      true,
    );
    sim.dispose();
  });

  it('the Flue: two tiers up through breathing vents, the part at the top', () => {
    const level = defineLevel(FOUNDRY_FLUE);
    const top = level.plateaus?.find((p) => p.height === 4);
    const part = level.treasures.find((t) => t.id === 'part-crutch');
    if (!top || !part) throw new Error('no top');
    expect(Math.abs(part.x - top.x) <= top.w / 2 && Math.abs(part.z - top.z) <= top.d / 2).toBe(
      true,
    );
    expect(level.ramps?.length).toBe(2);
    expect(new Set(level.vents?.map((v) => v.offset)).size).toBeGreaterThan(2);
  });

  it('the Star Vault: a spark line across the chart room door, its fuse box on the gallery', () => {
    const level = defineLevel(OBSERVATORY_VAULT);
    const fuse = level.gates?.find((g) => g.style === 'fuse');
    const door = fuse?.cuts?.map((i) => level.coils?.[i]);
    expect(door?.[0]?.a.z).toBe(-4);
    const gallery = level.plateaus?.[0];
    if (!fuse || !gallery) throw new Error('no fuse on a gallery');
    expect(
      Math.abs(fuse.x - gallery.x) <= gallery.w / 2 &&
        Math.abs(fuse.z - gallery.z) <= gallery.d / 2,
    ).toBe(true);
  });

  it('the Crypt: a bell loft with a drop, and a sump its sluice lets down', () => {
    const level = defineLevel(WILDS_CRYPT);
    const sim = new Simulation(level);
    const deep = level.treasures.find((t) => t.id === 'crypt-3');
    const sluice = level.gates?.find((g) => g.style === 'sluice');
    if (!deep || !sluice?.drains) throw new Error('no sump');
    expect(sim.inWater(deep.x, deep.z)).toBe(true);
    sim.setLakeLevel(sluice.drains.lake, sluice.drains.to);
    expect(sim.inWater(deep.x, deep.z)).toBe(false);
    expect(level.ledges?.length).toBe(1);
    sim.dispose();
  });
});
