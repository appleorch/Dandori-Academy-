import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT } from '../commands/input';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import type { LevelSpec } from '../world/levelTypes';
import { isLob } from './throwSystem';

beforeAll(async () => {
  await initPhysics();
});

const field: LevelSpec = {
  id: 'test-lob',
  stage: 0,
  name: 'Lob',
  brief: '',
  width: 60,
  depth: 40,
  dayLength: 200,
  platinumTime: 200,
  seed: 1,
  startingWorkers: 6,
  squad: { ember: 6 },
  captain: { x: 0, z: 0 },
  kiln: { x: -4, z: 0 },
  obstacles: [{ x: 0, z: 8, w: 10, d: 1 }],
  plateaus: [{ x: 10, z: 0, w: 6, d: 6, height: 2 }],
  treasures: [{ id: 'far', x: 25, z: -15, weight: 1 }],
  pods: [],
  enemies: [],
};

describe('a lob chosen by the throw (L3)', () => {
  it('lobs up onto a ledge and over a wall, and throws flat elsewhere', () => {
    const sim = new Simulation(defineLevel(field));
    expect(isLob(sim, 0, 0, 10, 0)).toBe(true);
    expect(isLob(sim, 0, 3, 0, 13)).toBe(true);
    expect(isLob(sim, 0, 0, -8, 0)).toBe(false);
    expect(isLob(sim, 0, 0, 0, -8)).toBe(false);
    sim.dispose();
  });

  it('flies a lob as a lob, in the same time as a flat throw', () => {
    const throwAt = (x: number, z: number) => {
      const sim = new Simulation(defineLevel(field));
      for (let i = 0; i < 30; i++) sim.step({ ...NO_INPUT, cursorX: x, cursorZ: z });
      const thrown = () => [...sim.workers.entries()].find(([, w]) => w.state === 'thrown')?.[1];
      for (let i = 0; i < 240 && !thrown(); i++) {
        sim.step({ ...NO_INPUT, cursorX: x, cursorZ: z, throwHeld: true });
      }
      const flying = thrown();
      if (!flying) throw new Error('nothing thrown');
      const seen = { lob: flying.lob, perUnit: flying.throwDuration };
      const dist = Math.hypot(
        flying.throwToX - flying.throwFromX,
        flying.throwToZ - flying.throwFromZ,
      );
      seen.perUnit /= dist;
      sim.dispose();
      return seen;
    };
    const flat = throwAt(-9, 0);
    const lob = throwAt(9, 0);
    expect(flat.lob).toBe(false);
    expect(lob.lob).toBe(true);
    expect(lob.perUnit / flat.perUnit).toBeCloseTo(1, 2);
  });
});
