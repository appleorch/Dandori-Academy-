import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT } from '../commands/input';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel, type LevelSpec } from '../world/level';

beforeAll(async () => {
  await initPhysics();
});

const FIELD: LevelSpec = {
  id: 'ecology-case',
  stage: 0,
  name: 'Ecology case',
  brief: '',
  width: 60,
  depth: 40,
  dayLength: 300,
  platinumTime: 300,
  seed: 3,
  startingWorkers: 2,
  captain: { x: -20, z: 0 },
  kiln: { x: -26, z: 0 },
  obstacles: [],
  treasures: [{ id: 'far', x: 26, z: 18, weight: 1 }],
  pods: [],
  enemies: [],
};

function run(spec: Partial<LevelSpec>, story: boolean, seconds: number) {
  const sim = new Simulation(defineLevel({ ...FIELD, ...spec }), { story });
  for (let i = 0; i < seconds * 60; i++) sim.step(NO_INPUT);
  return sim;
}

describe('beast ecology', () => {
  it('two Ramhorns near the Warden spar on a story day, and never in a lesson', () => {
    const enemies = [
      { x: -8, z: 0, kind: 'ramhorn' as const },
      { x: -2, z: 0, kind: 'ramhorn' as const },
    ];
    const far = { captain: { x: -16, z: -14 } };
    /** The closest the two come over the run. */
    const closest = (story: boolean) => {
      const sim = new Simulation(defineLevel({ ...FIELD, ...far, enemies }), { story });
      let min = Infinity;
      for (let i = 0; i < 10 * 60; i++) {
        sim.step(NO_INPUT);
        const at = [...sim.enemies.entries()].map(([e]) => sim.transforms.require(e));
        min = Math.min(min, Math.hypot(at[0].x - at[1].x, at[0].z - at[1].z));
      }
      return min;
    };
    // Sparring, they meet head to head; left alone, they keep their distance.
    expect(closest(true)).toBeLessThan(3);
    expect(closest(false)).toBeGreaterThan(4);
  });

  it('beasts far from the Warden keep to themselves', () => {
    const enemies = [
      { x: 24, z: 10, kind: 'ramhorn' as const },
      { x: 28, z: 10, kind: 'ramhorn' as const },
    ];
    const story = run({ enemies }, true, 8);
    const lesson = run({ enemies }, false, 8);
    const where = (sim: Simulation) =>
      [...sim.enemies.entries()].map(([e]) => {
        const at = sim.transforms.require(e);
        return [Math.round(at.x * 100), Math.round(at.z * 100)];
      });
    expect(where(story)).toEqual(where(lesson));
  });

  it('a Ramhorn charging into a gate breaks it, in the story', () => {
    // A wall from edge to edge with a gate in it; the Warden beyond, the Ramhorn behind it.
    const spec: Partial<LevelSpec> = {
      captain: { x: 3, z: 0 },
      obstacles: [
        { x: 0, z: -12, w: 2, d: 16 },
        { x: 0, z: 12, w: 2, d: 16 },
      ],
      gates: [{ x: 0, z: 0, w: 2, d: 8, hp: 150 }],
      enemies: [{ x: -5, z: 0, kind: 'ramhorn' }],
    };
    const story = run(spec, true, 30);
    const gatesLeft = (sim: Simulation) =>
      [...sim.enemies.entries()].filter(([, e]) => e.kind === 'gate').length;
    expect(gatesLeft(story)).toBe(0);
    expect(gatesLeft(run(spec, false, 30))).toBe(1);
  });
});
