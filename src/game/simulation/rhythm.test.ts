import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT } from '../commands/input';
import { hitFromBehind, isDazed, isOpenToThrow, OPEN } from '../enemies/combat';
import type { EnemyKind } from '../enemies/enemyKinds';
import { LEVELS, type LevelDefinition } from '../world/level';
import { wedgeSpot } from '../workers/squad';
import { initPhysics } from './physics';
import { Simulation } from './Simulation';

const ARENA: LevelDefinition = {
  ...LEVELS[0],
  id: 'rhythm',
  width: 60,
  depth: 30,
  dayLength: 120,
  startingWorkers: 12,
  captain: { x: 0, z: 0 },
  kiln: { x: -20, z: 0 },
  obstacles: [],
  treasures: [{ id: 'far', x: 26, z: 12, weight: 40 }],
  pods: [],
  enemies: [],
};

function beast(kind: EnemyKind) {
  const sim = new Simulation({ ...ARENA, enemies: [{ x: 8, z: 0, kind }] });
  const [entity, enemy] = [...sim.enemies.entries()][0];
  const at = sim.transforms.require(entity);
  at.facing = 0; // Looking along +z: its back is towards -z.
  return { sim, enemy, at };
}

beforeAll(async () => {
  await initPhysics();
});

describe('fights with a rhythm (L4)', () => {
  it('staggers a beast hit from behind, not from the front, and not again at once', () => {
    const { sim, enemy, at } = beast('mossback');
    hitFromBehind(sim, enemy, at, at.x, at.z + 5);
    expect(enemy.state).toBe('roam');
    hitFromBehind(sim, enemy, at, at.x + 0.5, at.z - 5);
    expect(enemy.state).toBe('recover');
    expect(isDazed(enemy)).toBe(true);
    expect(isOpenToThrow(enemy)).toBe(true);
    expect(sim.events.some((event) => event.type === 'stagger')).toBe(true);
    // Back on its feet, it cannot be staggered again until the cooldown is up.
    for (let i = 0; i < Math.ceil(OPEN.time * 60) + 5; i++) sim.step({ ...NO_INPUT });
    expect(enemy.state).not.toBe('recover');
    hitFromBehind(sim, enemy, at, at.x, at.z - 5);
    expect(enemy.state).not.toBe('recover');
    sim.dispose();
  });

  it('leaves bosses and beasts with openings of their own to their own rules', () => {
    for (const kind of ['gravelmaw', 'shellback', 'hedgehog'] as EnemyKind[]) {
      const { sim, enemy, at } = beast(kind);
      const before = enemy.state;
      hitFromBehind(sim, enemy, at, at.x, at.z - 5);
      expect(enemy.state, kind).toBe(before);
      sim.dispose();
    }
  });

  it('forms a charge into a wedge, its tip on the cursor', () => {
    const spots = Array.from({ length: 6 }, (_, i) => wedgeSpot(10, 0, 1, 0, i));
    expect(spots[0]).toEqual({ x: 10, z: 0 });
    // Each row is further back and wider than the one before.
    expect(spots[1].x).toBeLessThan(10);
    expect(spots[1].x).toBe(spots[2].x);
    expect(Math.abs(spots[1].z - spots[2].z)).toBeGreaterThan(0.5);
    expect(spots[3].x).toBeLessThan(spots[1].x);
    expect(new Set(spots.map((spot) => `${spot.x},${spot.z}`)).size).toBe(6);
  });
});
