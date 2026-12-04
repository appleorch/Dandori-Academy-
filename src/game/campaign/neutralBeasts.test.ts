import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel, type LevelSpec } from '../world/level';
import { CLOCKWORK_FOUNDRY } from './foundry';
import { WILD_QUAD } from './quad';
import { AUTUMN_WILDS } from './wilds';

beforeAll(async () => {
  await initPhysics();
});

describe('Mossgrazers and Lugbeetles in the story', () => {
  for (const spec of [WILD_QUAD, AUTUMN_WILDS, CLOCKWORK_FOUNDRY] as LevelSpec[]) {
    it(`${spec.name}: each stands on open ground with a walk to the Kiln`, () => {
      const sim = new Simulation(defineLevel({ ...spec, gates: [] }), { story: true });
      const grazers = sim.level.enemies.filter(
        (e) => e.kind === 'grazer' || e.kind === 'lugbeetle',
      );
      expect(grazers.length).toBeGreaterThan(0);
      for (const g of grazers) {
        expect(sim.nav.isWalkable(g.x, g.z), `${g.x},${g.z}`).toBe(true);
        expect(Number.isFinite(sim.kilnField.dist[sim.nav.cellIndexAt(g.x, g.z)])).toBe(true);
      }
    });
  }
});
