import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT } from '../commands/input';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { LEVELS, type LevelDefinition } from '../world/level';
import { spawnWorker } from '../world/spawn';

beforeAll(async () => {
  await initPhysics();
});

/** A long river, a treasure in it, the Kiln far upstream on one bank and a lit beacon close on the other. */
const FIELD: LevelDefinition = {
  ...LEVELS[0],
  id: 'wade-route',
  width: 120,
  depth: 40,
  dayLength: 300,
  startingWorkers: 0,
  squad: {},
  captain: { x: -54, z: -14 },
  kiln: { x: -56, z: -16 },
  obstacles: [],
  water: [{ x: 10, z: 0, w: 100, d: 12 }],
  beacons: [{ x: 30, z: 12, lit: true }],
  treasures: [{ id: 'sunk', x: 26, z: 0, weight: 2 }],
  pods: [],
  enemies: [],
};

describe('a crew of Dewlings in the water', () => {
  it('takes its haul to the nearest lit beacon through the water, not to the far Kiln', () => {
    const sim = new Simulation(FIELD);
    for (let i = 0; i < 4; i++) spawnWorker(sim, 25 + i * 0.4, 1, 'idle', 'dew');
    let seconds = Infinity;
    for (let t = 0; t < 60 * 60; t++) {
      sim.step({ ...NO_INPUT, cursorX: sim.captainTransform.x, cursorZ: sim.captainTransform.z });
      if (sim.stats.treasuresCollected.length > 0) {
        seconds = t / 60;
        break;
      }
    }
    // A few steps to the beacon through the water, against the long way to the Kiln (over 20 s).
    expect(seconds).toBeLessThan(8);
  });
});
