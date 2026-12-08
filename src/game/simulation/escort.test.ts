import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT } from '../commands/input';
import { ESCORT } from '../core/config';
import { challengeFacts } from '../modes/facts';
import { initPhysics } from './physics';
import { Simulation } from './Simulation';
import { LEVELS, type LevelDefinition } from '../world/level';
import { removeWorker } from '../workers/squad';
import { spawnWorker } from '../world/spawn';

beforeAll(async () => {
  await initPhysics();
});

/** A bare Escort field: the relic at one end, the Kiln at the other, a beast and an ambush. */
const FIELD: LevelDefinition = {
  ...LEVELS[0],
  id: 'escort-test',
  width: 90,
  depth: 40,
  dayLength: 300,
  startingWorkers: 0,
  squad: {},
  captain: { x: -30, z: 14 },
  kiln: { x: -40, z: 0 },
  obstacles: [],
  treasures: [{ id: 'relic', x: 30, z: 0, weight: 2, variant: 'lodestone' }],
  pods: [],
  enemies: [{ kind: 'skitter', x: 0, z: -15 }],
  ambushes: [{ kind: 'skitter', x: -10, z: 15, at: 3 }],
  challenge: { mode: 'escort', order: 1, pace: 100 },
};

const idle = { ...NO_INPUT, cursorX: -30, cursorZ: 14 };

function beasts(sim: Simulation): number {
  return [...sim.enemies.entries()].filter(([, enemy]) => !enemy.shape).length;
}

describe('the Escort (J1a)', () => {
  it('keeps its beasts back until the relic is lifted, and times the ambushes from then', () => {
    const sim = new Simulation(FIELD, { endsWhen: 'shards' });
    spawnWorker(sim, -36, 10, 'idle', 'ember');
    // A while to prepare: nothing comes out, however long it takes.
    for (let t = 0; t < 60 * 10; t++) sim.step(idle);
    expect(sim.ended).toBeNull();
    expect(beasts(sim)).toBe(0);
    expect(sim.escort?.started).toBeNull();
    for (let i = 0; i < 3; i++) spawnWorker(sim, 30 + i * 0.3, 1, 'idle', 'stone');
    for (let t = 0; t < 60 * 8 && sim.escort?.started === null; t++) sim.step(idle);
    expect(sim.escort?.started).not.toBeNull();
    expect(beasts(sim)).toBe(1);
    for (let t = 0; t < 60 * 4; t++) sim.step(idle);
    // The ambush came three seconds after the lift, not three seconds into the day.
    expect(beasts(sim)).toBe(2);
    expect(sim.escort?.best).toBeGreaterThan(0);
  });

  it('is lost when the relic lies unlifted too long, and counts the way it came', () => {
    const sim = new Simulation(FIELD, { endsWhen: 'shards' });
    // One Sproutling stays by the Kiln, so the squad is not wiped out.
    spawnWorker(sim, -36, 10, 'idle', 'ember');
    const crew = [0, 1, 2].map((i) => spawnWorker(sim, 30 + i * 0.3, 1, 'idle', 'stone'));
    for (let t = 0; t < 60 * 6; t++) sim.step(idle);
    const came = sim.escort?.best ?? 0;
    expect(came).toBeGreaterThan(0);
    for (const entity of crew) {
      const worker = sim.workers.get(entity);
      if (worker) removeWorker(sim, entity, worker);
    }
    for (let t = 0; t < 60 * (ESCORT.dropGrace + 1) && !sim.ended; t++) sim.step(idle);
    expect(sim.ended).toBe('relicDropped');
    expect(challengeFacts(sim).distance).toBe(Math.floor(came * 100));
    expect(sim.escortDistance).toBeLessThan(100);
  });
});
