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

/** The second form: a guest walking a route instead of a relic, a beast held back, an ambush. */
const GUEST_FIELD: LevelDefinition = {
  ...FIELD,
  id: 'escort-guest-test',
  startingWorkers: 4,
  squad: { ember: 4 },
  captain: { x: -36, z: 10 },
  treasures: [],
  enemies: [{ kind: 'skitter', x: 20, z: -16 }],
  ambushes: [],
  guest: {
    who: 'wick',
    errand: 'testing',
    route: [
      { x: -30, z: 0 },
      { x: -10, z: 0, stay: 2 },
      { x: 10, z: 0 },
    ],
  },
};

function stepAt(sim: Simulation, x: number, z: number, seconds: number): void {
  for (let i = 0; i < seconds * 60 && !sim.ended; i++) {
    sim.captainTransform.x = x;
    sim.captainTransform.z = z;
    sim.physics.placeCaptain({ x, z });
    sim.step({ ...NO_INPUT, cursorX: x, cursorZ: z });
  }
}

describe('the Escort’s second form: a guest (J1a)', () => {
  it('waits for the Warden, then sets off and lets the beasts out', () => {
    const sim = new Simulation(GUEST_FIELD);
    expect(sim.guest?.started).toBe(false);
    stepAt(sim, -36, 10, 2);
    expect(sim.guest?.started).toBe(false);
    expect(beasts(sim)).toBe(0);
    stepAt(sim, -31, 1, 0.5);
    expect(sim.guest?.started).toBe(true);
    expect(beasts(sim)).toBe(1);
    sim.dispose();
  });

  it('walks only while the Warden keeps close, stops where the route says, and ends the day there', () => {
    const sim = new Simulation(GUEST_FIELD);
    stepAt(sim, -31, 1, 0.5);
    const guest = sim.guest;
    if (!guest) throw new Error('no guest');
    // Left behind: they wait.
    stepAt(sim, -40, 15, 2);
    expect(guest.held).toBe('warden');
    const x = guest.x;
    stepAt(sim, -40, 15, 1);
    expect(guest.x).toBe(x);
    // Walked with: on to the first stop, where they study a while.
    for (let i = 0; i < 60 * 12 && guest.held !== 'studying'; i++)
      stepAt(sim, guest.x - 1, guest.z + 1, 1 / 60);
    expect(guest.held).toBe('studying');
    expect(Math.round(guest.x)).toBe(-10);
    expect(sim.escortDistance).toBe(50);
    for (let i = 0; i < 60 * 20 && !sim.ended; i++) stepAt(sim, guest.x - 1, guest.z + 1, 1 / 60);
    expect(guest.arrived).toBe(true);
    expect(sim.ended).toBe('allCollected');
    expect(sim.escortDistance).toBe(100);
    sim.dispose();
  });

  it('is hurt by blows that land by them, and the day is lost when they are out of hearts', async () => {
    const { hurtGuestNear } = await import('./guest');
    const sim = new Simulation(GUEST_FIELD);
    stepAt(sim, -31, 1, 0.5);
    const guest = sim.guest;
    if (!guest) throw new Error('no guest');
    const hp = guest.hp;
    hurtGuestNear(sim, guest.x, guest.z, 1);
    expect(guest.hp).toBe(hp - 1);
    // Safe for a moment after a hit.
    hurtGuestNear(sim, guest.x, guest.z, 1);
    expect(guest.hp).toBe(hp - 1);
    guest.hp = 1;
    guest.invuln = 0;
    hurtGuestNear(sim, guest.x, guest.z, 1);
    stepAt(sim, guest.x, guest.z + 2, 1 / 60);
    expect(sim.ended).toBe('guestLost');
    sim.dispose();
  });
});
