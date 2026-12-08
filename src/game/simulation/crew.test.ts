import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type InputState } from '../commands/input';
import { CrewGesture, DOUBLE_MS, HOLD_MS } from '../commands/crewGesture';
import { crewStrength } from '../carry/carrySystem';
import { initPhysics } from './physics';
import { Simulation } from './Simulation';
import { defineLevel } from '../world/level';
import type { LevelSpec } from '../world/levelTypes';

beforeAll(async () => {
  await initPhysics();
});

const field: LevelSpec = {
  id: 'test-crew',
  stage: 0,
  name: 'Crew',
  brief: '',
  width: 60,
  depth: 40,
  dayLength: 200,
  platinumTime: 200,
  seed: 1,
  startingWorkers: 20,
  squad: { ember: 16, stone: 4 },
  captain: { x: -20, z: 0 },
  kiln: { x: -24, z: 0 },
  obstacles: [],
  treasures: [
    { id: 'near', x: -12, z: 0, weight: 4 },
    { id: 'far', x: 20, z: 10, weight: 1 },
  ],
  pods: [],
  enemies: [],
};

function day(): { sim: Simulation; haul: number } {
  const sim = new Simulation(defineLevel(field));
  const aim = (): InputState => ({ ...NO_INPUT, cursorX: -12, cursorZ: 0 });
  for (let i = 0; i < 30; i++) sim.step(aim());
  const haul = [...sim.carryables.entries()].find(([, c]) => c.id === 'near')?.[0];
  if (haul === undefined) throw new Error('no haul');
  return { sim, haul };
}

describe('a crew in one gesture (L1)', () => {
  it('sends just the crew a haul needs, nearest first, and it lifts it', () => {
    const { sim, haul } = day();
    const carryable = sim.carryables.require(haul);
    const sent = sim.sendCrew(false);
    expect(sent).toBeGreaterThan(0);
    expect(crewStrength(sim, carryable.claimed)).toBeGreaterThanOrEqual(carryable.weight);
    // No more than one past what it needs (a Stoneling lifts like two).
    expect(crewStrength(sim, carryable.claimed)).toBeLessThanOrEqual(carryable.weight + 1);
    // Asked again, nothing more goes: it has its crew.
    expect(sim.sendCrew(false)).toBe(0);
    const start = sim.transforms.require(haul).x;
    for (let i = 0; i < 60 * 6; i++) sim.step({ ...NO_INPUT, cursorX: -12, cursorZ: 0 });
    expect(sim.transforms.get(haul)?.x ?? -Infinity).not.toBe(start);
    sim.dispose();
  });

  it('sends a full crew on a hold, and stops the held throw', () => {
    const { sim, haul } = day();
    const carryable = sim.carryables.require(haul);
    sim.sendCrew(true);
    expect(carryable.claimed.length).toBeLessThanOrEqual(carryable.maxCarriers);
    expect(crewStrength(sim, carryable.claimed)).toBeGreaterThanOrEqual(
      Math.min(carryable.maxCarriers, carryable.weight * 2),
    );
    expect(sim.captainState.throwLatched).toBe(true);
    sim.dispose();
  });

  it('does nothing away from a haul, or for one too far from the Warden', () => {
    const { sim } = day();
    sim.cursor.x = -16;
    expect(sim.sendCrew(true)).toBe(0);
    expect(sim.captainState.throwLatched).toBe(false);
    sim.cursor.x = 20;
    sim.cursor.z = 10;
    expect(sim.sendCrew(false)).toBe(0);
    sim.dispose();
  });
});

describe('the crew gesture', () => {
  it('reads a double press in one place as a crew', () => {
    const crew = new CrewGesture();
    expect(crew.update(true, 0, 0, 0)).toBeNull();
    expect(crew.update(false, 0, 0, 80)).toBeNull();
    expect(crew.update(true, 0.01, 0, 80 + DOUBLE_MS / 2)).toBe('crew');
    // Held on after the double: not a hold as well.
    expect(crew.update(true, 0.01, 0, 2000)).toBeNull();
    expect(crew.update(false, 0, 0, 2100)).toBeNull();
    // A third press soon after is a single again.
    expect(crew.update(true, 0.01, 0, 2150)).toBeNull();
  });

  it('reads two presses far apart, or slow, as two throws', () => {
    const crew = new CrewGesture();
    crew.update(true, 0, 0, 0);
    crew.update(false, 0, 0, 50);
    expect(crew.update(true, 0.5, 0, 100)).toBeNull();
    crew.update(false, 0.5, 0, 150);
    expect(crew.update(true, 0.5, 0, 150 + DOUBLE_MS + 50)).toBeNull();
  });

  it('reads a still hold as a full crew, once, but not a hold that wanders', () => {
    const crew = new CrewGesture();
    crew.update(true, 0, 0, 0);
    expect(crew.update(true, 0, 0, HOLD_MS - 10)).toBeNull();
    expect(crew.update(true, 0, 0, HOLD_MS)).toBe('crewFull');
    expect(crew.update(true, 0, 0, HOLD_MS * 3)).toBeNull();
    crew.update(false, 0, 0, HOLD_MS * 3);
    const drag = new CrewGesture();
    drag.update(true, 0, 0, 0);
    drag.update(true, 0.3, 0, 100);
    expect(drag.update(true, 0.3, 0, HOLD_MS * 2)).toBeNull();
  });
});
