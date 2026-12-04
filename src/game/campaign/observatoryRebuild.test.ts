import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { checkHazards } from '../world/hazardLint';
import { FROSTGLASS_OBSERVATORY } from './observatory';
import { dayField, newCampaign, switchSection } from './campaign';
import { heightAt } from '../world/heightMap';
import { NO_INPUT } from '../commands/input';

const fuses = () =>
  (FROSTGLASS_OBSERVATORY.gates ?? [])
    .map((gate, index) => ({ gate, index }))
    .filter(({ gate }) => gate.style === 'fuse');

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

  it('has two fuse boxes, each feeding spark lines that are really there', () => {
    const coils = FROSTGLASS_OBSERVATORY.coils ?? [];
    expect(fuses().length).toBe(2);
    for (const { gate } of fuses()) {
      expect(gate.cuts?.length).toBeGreaterThan(0);
      for (const i of gate.cuts ?? []) expect(coils[i]).toBeDefined();
    }
  });

  it('breaking a fuse box puts its spark lines out, and only those', () => {
    const sim = new Simulation(defineLevel(FROSTGLASS_OBSERVATORY), { story: true });
    const { gate } = fuses()[0];
    sim.cutCoils(gate.cuts ?? []);
    const cut = new Set(gate.cuts);
    expect(sim.coilLive.map((live, i) => live === !cut.has(i))).not.toContain(false);
    // No arc is laid along a dead line, while the live ones keep arcing.
    const dead = (FROSTGLASS_OBSERVATORY.coils ?? []).filter((_, i) => cut.has(i));
    let live = 0;
    for (let i = 0; i < 8 * 60; i++) {
      sim.step(NO_INPUT);
      for (const [, hazard] of sim.hazards.entries()) {
        if (hazard.kind !== 'arc') continue;
        live++;
        for (const line of dead) {
          const t = Math.max(
            0,
            Math.min(
              1,
              ((hazard.toX - line.a.x) * (line.b.x - line.a.x) +
                (hazard.toZ - line.a.z) * (line.b.z - line.a.z)) /
                ((line.b.x - line.a.x) ** 2 + (line.b.z - line.a.z) ** 2),
            ),
          );
          const off = Math.hypot(
            hazard.toX - (line.a.x + (line.b.x - line.a.x) * t),
            hazard.toZ - (line.a.z + (line.b.z - line.a.z) * t),
          );
          expect(off).toBeGreaterThan(0.5);
        }
      }
    }
    expect(live).toBeGreaterThan(0);
  });

  it('a fuse box broken on an earlier day keeps its lines dark', () => {
    const { index, gate } = fuses()[0];
    const state = switchSection(newCampaign(), 'observatory');
    const before = dayField({ ...state, done: [] }).level;
    const after = dayField({ ...state, done: [`gate:${index}`] }).level;
    const line = gate.cuts?.[0] ?? -1;
    expect(before.coils?.[line]?.off).toBeFalsy();
    expect(after.coils?.[line]?.off).toBe(true);
    expect(new Simulation(after, { story: true }).coilLive[line]).toBe(false);
  });

  it('the Heart of the Clock waits up on the dome gantry, over the Hollow Warden', () => {
    const level = defineLevel(FROSTGLASS_OBSERVATORY);
    const heart = level.treasures.find((t) => t.id === 'part-heart-of-the-clock');
    const warden = level.enemies.find((e) => e.kind === 'hollowwarden');
    expect(heart && warden).toBeTruthy();
    if (!heart || !warden) return;
    expect(heightAt(level, heart.x, heart.z)).toBeCloseTo(6.5);
    expect(heightAt(level, warden.x, warden.z)).toBeCloseTo(4);
    expect(Math.hypot(heart.x - warden.x, heart.z - warden.z)).toBeLessThan(30);
  });

  it('the telescope stands up on its deck', () => {
    const level = defineLevel(FROSTGLASS_OBSERVATORY);
    const scope = level.telescope;
    expect(scope).toBeDefined();
    if (scope) expect(heightAt(level, scope.x, scope.z)).toBeCloseTo(3);
  });
});
