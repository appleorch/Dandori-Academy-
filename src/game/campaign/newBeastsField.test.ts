import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT } from '../commands/input';
import { GRAZE, LUG, POLLEN, PROWL, SNATCH } from '../enemies/beasts';
import { ENEMY_SPECS } from '../enemies/enemyKinds';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { spawnBerry } from '../world/spawn';
import { CAMPAIGN_SECTIONS } from './sections';

beforeAll(async () => {
  await initPhysics();
});

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

/** Each new beast (D2) placed in the story has something to do where it stands. */
describe('the new beasts have work in their fields', () => {
  for (const section of CAMPAIGN_SECTIONS) {
    const level = section.level;
    const kiln = level.kiln;
    for (const [i, beast] of level.enemies.entries()) {
      const spec = ENEMY_SPECS[beast.kind];
      const tag = `${section.name}: ${spec.name} #${i} at ${beast.x},${beast.z}`;
      if (beast.kind === 'snatcher') {
        it(`${tag} has finds to steal in its patch, away from the Kiln`, () => {
          const finds = level.treasures.filter(
            (t) =>
              dist(t, beast) <= spec.territory && dist(t, kiln) >= SNATCH.kilnSafe && t.weight <= 6,
          );
          expect(finds.length).toBeGreaterThan(0);
        });
      }
      if (beast.kind === 'bumble') {
        it(`${tag} has a Glowcap spot in its patch`, () => {
          expect((level.blooms ?? []).some((b) => dist(b, beast) <= spec.territory)).toBe(true);
          expect(POLLEN.most).toBeGreaterThan(0);
        });
      }
      if (beast.kind === 'lugbeetle') {
        it(`${tag} has a berry bush near and loose finds in reach`, () => {
          expect((level.berries ?? []).some((b) => dist(b, beast) <= 20)).toBe(true);
          expect(
            level.treasures.some((t) => dist(t, beast) <= LUG.look && t.weight <= LUG.most),
          ).toBe(true);
        });
      }
      if (beast.kind === 'prowler') {
        it(`${tag} has prey in its patch`, () => {
          const prey = level.enemies.filter(
            (e) => PROWL.prey.includes(e.kind) && dist(e, beast) <= spec.territory,
          );
          expect(prey.length).toBeGreaterThan(0);
        });
      }
      if (beast.kind === 'grazer') {
        // A grazer in a Duskprowler's patch is its quarry; any other is there to be herded home.
        const quarry = level.enemies.some(
          (e) => e.kind === 'prowler' && dist(e, beast) <= ENEMY_SPECS.prowler.territory,
        );
        if (quarry) return;
        it(`${tag} is a herd's walk from the Kiln's pasture, not on it already`, () => {
          const away = dist(beast, kiln);
          expect(away).toBeGreaterThan(GRAZE.pasture);
          expect(away).toBeLessThan(60);
        });
      }
    }
  }
});

/** And does it, in the real field: a day's first minutes with the squad left at the Kiln. */
describe('the new beasts at work in the real fields', () => {
  const day = (id: string) => {
    const section = CAMPAIGN_SECTIONS.find((s) => s.id === id);
    if (!section) throw new Error(id);
    return new Simulation(defineLevel(section.level), { story: true });
  };
  const run = (sim: Simulation, seconds: number) => {
    for (let i = 0; i < seconds * 60 && !sim.ended; i++)
      sim.step({ ...NO_INPUT, cursorX: sim.captainTransform.x, cursorZ: sim.captainTransform.z });
  };
  const ofKind = (sim: Simulation, kind: string) =>
    [...sim.enemies.entries()].filter(([, e]) => e.kind === kind);

  it('a Lugbeetle in the Foundry, fed a berry, carries a find home', () => {
    const sim = day('foundry');
    const [[entity, beetle]] = ofKind(sim, 'lugbeetle');
    const at = sim.transforms.require(entity);
    spawnBerry(sim, sim.nav.nearestWalkable(at.x + 1.6, at.z), 99, 'ember');
    run(sim, 1);
    expect(beetle.special).toBe(1);
    const before = sim.stats.treasuresCollected.length;
    run(sim, 120);
    expect(sim.stats.treasuresCollected.length).toBeGreaterThan(before);
  });

  it('a Snatchwhisker in the Orchard runs off with a find it is shown', () => {
    const sim = day('orchard');
    const [[entity, snatcher]] = ofKind(sim, 'snatcher');
    const at = sim.transforms.require(entity);
    // A find set down in its patch, as one dropped by a fleeing crew would be.
    let moved = false;
    for (const [haul, c] of sim.carryables.entries()) {
      if (c.kind !== 'treasure' || c.weight > 6 || moved) continue;
      const spot = sim.nav.nearestWalkable(at.x + 6, at.z);
      const where = sim.transforms.require(haul);
      where.x = spot.x;
      where.z = spot.z;
      moved = true;
    }
    run(sim, 4);
    expect(snatcher.special).toBe(1);
  });

  it('a Glowbumble in the Observatory brings back a wilted Glowcap', () => {
    const sim = day('observatory');
    const [[entity]] = ofKind(sim, 'bumble');
    const at = sim.transforms.require(entity);
    sim.wilted.push({ ...sim.nav.nearestWalkable(at.x + 5, at.z), weight: 2 });
    run(sim, 15);
    expect(sim.wilted.length).toBe(0);
    expect([...sim.carryables.entries()].some(([, c]) => c.id.startsWith('bloom-pollen'))).toBe(
      true,
    );
  });

  it('the Duskprowler in the Wilds hunts down its Deer Park quarry', () => {
    const sim = day('wilds');
    const before = sim.stats.enemiesDefeated;
    run(sim, 90);
    expect(sim.stats.enemiesDefeated).toBeGreaterThan(before);
    expect([...sim.carryables.entries()].some(([, c]) => c.kind === 'carcass')).toBe(true);
  });

  it("the Quad's Mossgrazer can be herded onto the pasture, and leaves a Glowcap there", () => {
    const sim = day('quad');
    const [[entity]] = ofKind(sim, 'grazer');
    const g = sim.transforms.require(entity);
    const kiln = sim.level.kiln;
    const start = dist(g, kiln);
    // The Warden walks round behind it (away from the Kiln) and then drives it home.
    for (let i = 0; i < 150 * 60 && !sim.ended; i++) {
      const away = dist(g, kiln) || 1;
      const behind = { x: g.x + ((g.x - kiln.x) / away) * 3, z: g.z + ((g.z - kiln.z) / away) * 3 };
      const w = sim.captainTransform;
      const to = dist(w, behind) > 1.5 ? behind : { x: g.x, z: g.z };
      const len = dist(w, to) || 1;
      sim.step({
        ...NO_INPUT,
        moveX: (to.x - w.x) / len,
        moveZ: (to.z - w.z) / len,
        cursorX: w.x,
        cursorZ: w.z,
      });
      if (dist(g, kiln) < GRAZE.pasture - 2) break;
    }
    expect(dist(g, kiln)).toBeLessThan(Math.min(start - 10, GRAZE.pasture));
    run(sim, GRAZE.every + 2);
    expect([...sim.carryables.entries()].some(([, c]) => c.id.startsWith('bloom-graze'))).toBe(
      true,
    );
  });
});
