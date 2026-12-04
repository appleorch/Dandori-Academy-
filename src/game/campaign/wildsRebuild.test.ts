import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { AUTUMN_WILDS } from './wilds';
import { heightAt } from '../world/heightMap';
import { THROW_LIFT } from '../world/terrain';
import { GRAPPLE_REACH } from '../navigation/NavGrid';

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

  it('the ha-ha lets you down into the Deer Park, but not back up out of it', () => {
    const { nav } = opened();
    // Garden (x 90) → ditch (x 96) → up the park's slope (x 106): every step goes.
    expect(nav.climbsBetween(91, 50, 95, 50)).toBe(false);
    expect(nav.climbsBetween(97, 50, 106, 50)).toBe(false);
    // Back from the ditch up the garden's wall: refused, unless with the Grapple Vine.
    expect(nav.climbsBetween(93.5, 50, 92.5, 50)).toBe(true);
    expect(nav.climbsBetween(93.5, 50, 92.5, 50, true)).toBe(false);
  });

  it('the Ridge is real cliffs: stepped off anywhere, climbed by its paths or with the Vine', () => {
    const { nav } = opened();
    const level = defineLevel(AUTUMN_WILDS);
    expect(heightAt(level, -140, -110)).toBeCloseTo(4);
    // Its south face, straight up: no; straight down: yes; with the Vine: yes.
    expect(nav.climbsBetween(-140, -89.5, -140, -90.5)).toBe(true);
    expect(nav.climbsBetween(-140, -90.5, -140, -89.5)).toBe(false);
    expect(nav.climbsBetween(-140, -89.5, -140, -90.5, true)).toBe(false);
    expect(4).toBeLessThan(GRAPPLE_REACH);
  });

  it('a find waits behind the waterfall, in an alcove at the pool’s level', () => {
    const level = defineLevel(AUTUMN_WILDS);
    const fall = level.falls?.[0];
    const hidden = level.treasures.find((t) => t.id === 'relic-29');
    expect(fall && hidden).toBeTruthy();
    if (!fall || !hidden) return;
    // Behind the fall (on the far side from where it pours), within its width, low down.
    expect((hidden.z - fall.z) * fall.dz).toBeLessThan(0);
    expect(Math.abs(hidden.x - fall.x)).toBeLessThan(fall.w / 2);
    expect(heightAt(level, hidden.x, hidden.z)).toBeLessThan(0);
  });

  it('Crow’s Rock is a throw for a Sparkling, too high for the rest to walk up', () => {
    const { nav } = opened();
    const level = defineLevel(AUTUMN_WILDS);
    const top = heightAt(level, -100, 20);
    expect(top).toBeGreaterThan(THROW_LIFT.stone);
    expect(top).toBeLessThanOrEqual(THROW_LIFT.spark);
    expect(nav.climbsBetween(-100, 25.5, -100, 24.5)).toBe(true);
  });
});
