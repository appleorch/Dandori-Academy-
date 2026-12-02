import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT } from '../commands/input';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { LEVELS, type LevelDefinition } from '../world/level';
import { spawnWorker } from '../world/spawn';

beforeAll(async () => {
  await initPhysics();
});

const FIELD: LevelDefinition = {
  ...LEVELS[0],
  id: 'belt-route',
  width: 90,
  depth: 40,
  dayLength: 300,
  startingWorkers: 0,
  squad: {},
  captain: { x: -36, z: 10 },
  kiln: { x: -40, z: 0 },
  obstacles: [],
  conveyors: [{ x: 0, z: 0, w: 60, d: 3, dx: -1, dz: 0 }],
  treasures: [{ id: 'beside', x: 28, z: 4, weight: 2 }],
  pods: [],
  enemies: [],
};

/** Steps until the haul is home; returns how far off the belt's line it strayed at most, and the time. */
function carry(sim: Simulation): { minOffBelt: number; seconds: number } {
  for (let i = 0; i < 4; i++) spawnWorker(sim, 28 + i * 0.3, 5, 'idle', 'ember');
  let minOffBelt = Infinity;
  for (let t = 0; t < 60 * 120; t++) {
    sim.step({ ...NO_INPUT, cursorX: sim.captainTransform.x, cursorZ: sim.captainTransform.z });
    for (const [entity] of sim.carryables.entries()) {
      const at = sim.transforms.require(entity);
      if (at.x < 20 && at.x > -20) minOffBelt = Math.min(minOffBelt, Math.abs(at.z));
    }
    if (sim.stats.treasuresCollected.length > 0) return { minOffBelt, seconds: t / 60 };
  }
  return { minOffBelt, seconds: Infinity };
}

describe('hauls and conveyor belts', () => {
  it('get on a belt that runs their way, rather than walking beside it', () => {
    const { minOffBelt, seconds } = carry(new Simulation(FIELD));
    expect(minOffBelt).toBeLessThan(1.5);
    // And it is quicker than walking: the belt carries them too.
    const walking = carry(new Simulation({ ...FIELD, conveyors: [] }));
    expect(seconds).toBeLessThan(walking.seconds);
  });

  it('keep off a belt that runs against them', () => {
    const { minOffBelt } = carry(
      new Simulation({ ...FIELD, conveyors: [{ x: 0, z: 0, w: 60, d: 3, dx: 1, dz: 0 }] }),
    );
    expect(minOffBelt).toBeGreaterThan(1.5);
  });
});
