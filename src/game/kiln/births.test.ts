import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT } from '../commands/input';
import { WORKER } from '../core/config';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { LEVELS, type LevelDefinition } from '../world/level';
import { spawnWorker } from '../world/spawn';
import { extinctKind } from '../carry/carrySystem';
import { pluck, sproutsNear } from '../workers/growth';
import { mostCommon } from '../workers/sprouts';
import { kindKilnSpot, SEED_LANDING } from './kilns';

beforeAll(async () => {
  await initPhysics();
});

const FIELD: LevelDefinition = {
  ...LEVELS[0],
  id: 'births',
  width: 60,
  depth: 40,
  dayLength: 300,
  startingWorkers: 4,
  squad: { ember: 4 },
  captain: { x: -20, z: 0 },
  kiln: { x: -24, z: 0 },
  obstacles: [],
  treasures: [{ id: 'far', x: 25, z: 15, weight: 50 }],
  pods: [],
  enemies: [],
};

const step = (sim: Simulation, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++)
    sim.step({ ...NO_INPUT, cursorX: sim.captainTransform.x, cursorZ: sim.captainTransform.z });
};

describe('the story’s Kiln births', () => {
  it('shoots each new Sproutling out of its kind’s Kiln, to land planted and be plucked', () => {
    const sim = new Simulation(FIELD, { story: true });
    sim.kiln.queue.push('dew', 'dew', 'ember');
    step(sim, 3);
    const planted = [...sim.workers.entries()].filter(([, w]) => w.state === 'planted');
    expect(planted.map(([, w]) => w.kind).sort()).toEqual(['dew', 'dew', 'ember']);
    for (const [entity, w] of planted) {
      const at = sim.transforms.require(entity);
      const kiln = kindKilnSpot(FIELD.kiln, w.kind);
      expect(Math.hypot(at.x - kiln.x, at.z - kiln.z)).toBeLessThanOrEqual(SEED_LANDING.max + 1);
    }
    // The Warden walks over and plucks them; they join the squad.
    sim.captainTransform.x = FIELD.kiln.x;
    sim.captainTransform.z = FIELD.kiln.z;
    expect(sproutsNear(sim, 12)).toBe(3);
    expect(pluck(sim, Infinity, 12)).toBe(3);
    expect([...sim.workers.entries()].every(([, w]) => w.state !== 'planted')).toBe(true);
  });

  it('sends anyone past the field’s limit straight into the Kiln', () => {
    const sim = new Simulation(FIELD, { story: true });
    for (let i = 0; i < WORKER.maxOnField; i++) spawnWorker(sim, 10, 0, 'idle', 'stone');
    sim.kiln.queue.push('spark', 'spark');
    step(sim, 1);
    expect(sim.workers.size).toBe(WORKER.maxOnField);
    expect(sim.kilnCounts().spark).toBe(2);
  });

  it('grows the kind most of the crew were, even with another kind waiting in the Kiln', () => {
    expect(mostCommon({ ember: 2, stone: 3 })).toBe('stone');
    const sim = new Simulation(FIELD, { story: true });
    // Every Emberling is inside the Kiln: that kind has not died out.
    sim.knownKinds.add('ember');
    expect(extinctKind(sim)).toBeNull();
  });
});
