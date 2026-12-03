import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { heightAt } from '../world/heightMap';
import { WILD_QUAD } from './quad';
import { gearOf, newCampaign } from './campaign';

/** The Quad at the end of the story: every gate broken, every bridge built. */
function opened(): Simulation {
  const level = defineLevel({
    ...WILD_QUAD,
    gates: [],
    bridges: (WILD_QUAD.bridges ?? []).map((bridge) => ({ ...bridge, built: true })),
  });
  return new Simulation(level, { story: true });
}

beforeAll(async () => {
  await initPhysics();
});

describe('the Wild Quad on terrain', () => {
  it('every find can be carried home, by someone, once the way is open', () => {
    const sim = opened();
    const stuck = sim.level.treasures.filter((t) => {
      const dry = sim.kilnField.dist[sim.nav.cellIndexAt(t.x, t.z)];
      const wet = sim.wadeKilnField.dist[sim.wadeNav.cellIndexAt(t.x, t.z)];
      return !Number.isFinite(dry) && !Number.isFinite(wet);
    });
    expect(stuck.map((t) => t.id)).toEqual([]);
  });

  it('the high terrace is a cliff, climbed by its stair; the Chime Hammer sits high', () => {
    const sim = opened();
    expect(heightAt(sim.level, 6, -93)).toBeCloseTo(6);
    // Straight up the east face: refused. Up the stair: open.
    expect(sim.nav.canMove(26.4, -93, 25.6, -93)).toBe(false);
    expect(sim.nav.lineOfSight(-16.5, -79, -16.5, -108)).toBe(true);
    expect(heightAt(sim.level, -166, 116)).toBeCloseTo(6);
  });

  it('the Pendulum lies in deep water until the sluice drains the pond', () => {
    const sim = opened();
    expect(sim.inWater(-96, -10)).toBe(true);
    const drains = WILD_QUAD.gates?.find((gate) => gate.style === 'sluice')?.drains;
    expect(drains).toBeDefined();
    if (drains) sim.setLakeLevel(drains.lake, drains.to);
    expect(sim.inWater(-96, -10)).toBe(false);
    expect(Number.isFinite(sim.kilnField.dist[sim.nav.cellIndexAt(-96, -10)])).toBe(true);
  });

  it('the river is crossed at its bridges and its ford', () => {
    const sim = opened();
    // Deep in its pools, shallow at the ford, dry on the bridges.
    expect(sim.inWater(-56, -48)).toBe(true);
    expect(sim.inWater(-56, 13)).toBe(false);
    expect(sim.surfaceAt(-56, 13)).not.toBeNull();
    expect(sim.inWater(-56, -68)).toBe(false);
    expect(sim.nav.lineOfSight(-66, -68, -46, -68)).toBe(true);
  });

  it('the Gravelmaw carries the Insulated Boots, kept once it is beaten', () => {
    const boss = WILD_QUAD.enemies.findIndex((enemy) => enemy.gear === 'insulatedBoots');
    expect(WILD_QUAD.enemies[boss]?.kind).toBe('gravelmaw');
    const state = newCampaign();
    expect(gearOf(state).size).toBe(0);
    expect([...gearOf({ ...state, done: [`enemy:${boss}`] })]).toEqual(['insulatedBoots']);
    // Kept when the story moves on to another section.
    const moved = {
      ...state,
      section: 'orchard',
      done: [],
      others: {
        quad: { done: [`enemy:${boss}`], wear: {}, parts: {}, finished: null, seen: '' },
      },
    };
    expect([...gearOf(moved)]).toEqual(['insulatedBoots']);
  });
});
