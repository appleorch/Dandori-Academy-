import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type InputState } from '../commands/input';
import { CAPTAIN } from '../core/config';
import { NavGrid } from '../navigation/NavGrid';
import { initPhysics } from '../simulation/physics';
import { Simulation, type SimOptions } from '../simulation/Simulation';
import { heightAt } from './heightMap';
import { LEVELS, type LevelDefinition } from './level';
import {
  DEEP,
  SHALLOW,
  waterCells,
  HeightField,
  MAX_DROP,
  THROW_LIFT,
  sampleTerrain,
  throwLanding,
  type TerrainFeature,
} from './terrain';

const W = 60;
const D = 40;

/** A mesa 3 high on the east half, a sheer cliff on its west face, a slope up its south end. */
const LOW_MESA: TerrainFeature[] = [
  { type: 'mesa', x: 15, z: 0, w: 30, d: 40, height: 3 },
  { type: 'slope', x: -4, z: 16, w: 8, d: 8, from: 0, to: 3, dx: 1, dz: 0 },
];

/** A mesa far too high to climb or to drop from. */
const TALL_MESA: TerrainFeature[] = [{ type: 'mesa', x: 15, z: 0, w: 30, d: 40, height: 8 }];

/** A ridge 5 high running north to south through the middle, soft on both sides. */
const RIDGE: TerrainFeature[] = [
  {
    type: 'ridge',
    path: [
      { x: 0, z: -20 },
      { x: 0, z: 20 },
    ],
    width: 6,
    height: 5,
    edge: 2,
  },
];

const FIELD: LevelDefinition = {
  ...LEVELS[0],
  id: 'terrain-field',
  width: W,
  depth: D,
  dayLength: 300,
  captain: { x: -10, z: 0 },
  kiln: { x: -20, z: 0 },
  obstacles: [],
  treasures: [{ id: 'far', x: -25, z: -15, weight: 1 }],
  pods: [],
  enemies: [],
};

function field(
  terrain: TerrainFeature[],
  extra: Partial<LevelDefinition> = {},
  options: SimOptions = {},
): Simulation {
  return new Simulation({ ...FIELD, terrain, ...extra }, options);
}

/** Walks the Warden in one direction for some seconds. */
function walk(sim: Simulation, moveX: number, moveZ: number, seconds: number): void {
  for (let i = 0; i < seconds * 60 && !sim.ended; i++) {
    const input: InputState = {
      ...NO_INPUT,
      moveX,
      moveZ,
      cursorX: sim.captainTransform.x,
      cursorZ: sim.captainTransform.z,
    };
    sim.step(input);
  }
}

beforeAll(async () => {
  await initPhysics();
});

describe('terrain features', () => {
  it('hills rise, valleys and basins sink below zero, flats set the ground', () => {
    const hill: TerrainFeature = { type: 'hill', x: 0, z: 0, radius: 10, height: 4 };
    expect(sampleTerrain([hill], 0, 0)).toBeCloseTo(4);
    expect(sampleTerrain([hill], 5, 0)).toBeGreaterThan(0);
    expect(sampleTerrain([hill], 5, 0)).toBeLessThan(4);
    expect(sampleTerrain([hill], 11, 0)).toBe(0);
    const river: TerrainFeature = {
      type: 'valley',
      path: [
        { x: -10, z: 0 },
        { x: 10, z: 0 },
      ],
      width: 6,
      depth: 2,
    };
    expect(sampleTerrain([river], 0, 0)).toBeCloseTo(-2);
    expect(sampleTerrain([river], 0, 5)).toBe(0);
    const basin: TerrainFeature = { type: 'basin', x: 0, z: 0, radius: 8, depth: 3 };
    expect(sampleTerrain([basin], 0, 0)).toBeCloseTo(-3);
    // A flat cuts a path through a ridge.
    const cut: TerrainFeature = { type: 'flat', x: 0, z: 0, w: 4, d: 4, height: 1 };
    expect(sampleTerrain([...RIDGE, cut], 0, 0)).toBeCloseTo(1);
  });

  it('a sheer mesa is a step in the cells, and the drawn ground meets it', () => {
    const grid = new HeightField(W, D, TALL_MESA);
    expect(grid.cell(grid.cols * 20 + 31)).toBeCloseTo(8);
    expect(grid.cell(grid.cols * 20 + 29)).toBeCloseTo(0);
    expect(grid.highest).toBeCloseTo(8);
    expect(heightAt({ width: W, depth: D, terrain: TALL_MESA }, 20, 0)).toBeCloseTo(8);
    expect(heightAt({ width: W, depth: D, terrain: TALL_MESA }, -10, 0)).toBeCloseTo(0);
  });

  it('stands models in a hollow on its floor, not floating at zero over it', () => {
    const basin: TerrainFeature = { type: 'basin', x: 0, z: 0, radius: 8, depth: 3 };
    expect(heightAt({ width: W, depth: D, terrain: [basin] }, 0, 0)).toBeLessThan(-2.5);
    // A plateau over the hollow is still the ground where it stands.
    const shelf = { x: 0, z: 0, w: 2, d: 2, height: 1 };
    expect(heightAt({ width: W, depth: D, terrain: [basin], plateaus: [shelf] }, 0, 0)).toBeCloseTo(
      1,
    );
  });
});

describe('the nav grid reads the ground', () => {
  const nav = (terrain: TerrainFeature[]): NavGrid => {
    const grid = new NavGrid(W, D, []);
    grid.setTerrain(new HeightField(W, D, terrain));
    return grid;
  };

  it('a cliff cannot be climbed, but a low one can be dropped off', () => {
    const grid = nav(LOW_MESA);
    expect(grid.canMove(-0.4, 0, 0.6, 0)).toBe(false);
    expect(grid.canMove(0.6, 0, -0.4, 0)).toBe(true);
    expect(grid.lineOfSight(-5, 0, 5, 0)).toBe(false);
    expect(grid.lineOfSight(5, 0, -5, 0)).toBe(true);
  });

  it('a drop deeper than a jump is refused both ways', () => {
    const grid = nav(TALL_MESA);
    expect(8).toBeGreaterThan(MAX_DROP);
    expect(grid.canMove(-0.4, 0, 0.6, 0)).toBe(false);
    expect(grid.canMove(0.6, 0, -0.4, 0)).toBe(false);
  });

  it('a gentle slope is walked both ways, slower up than down', () => {
    const grid = nav(LOW_MESA);
    expect(grid.lineOfSight(-7.5, 16, -0.5, 16)).toBe(true);
    expect(grid.lineOfSight(-0.5, 16, -7.5, 16)).toBe(true);
    expect(grid.slope(-4, 16, 0.1, 0)).toBeLessThan(1);
    expect(grid.slope(-4, 16, -0.1, 0)).toBeGreaterThan(1);
  });

  it('a ridge blocks sight between its two sides', () => {
    const grid = nav(RIDGE);
    expect(grid.seesOver(-10, 0, 10, 0)).toBe(false);
    expect(grid.seesOver(-10, 0, -5, 10)).toBe(true);
    expect(new NavGrid(W, D, []).seesOver(-10, 0, 10, 0)).toBe(true);
  });
});

describe('the Warden on terrain', () => {
  it('cannot walk up a cliff, but walks round by the slope', () => {
    const sim = field(LOW_MESA);
    walk(sim, 1, 0, 3);
    expect(sim.captainTransform.x).toBeLessThan(0.5);
    // West to the slope's foot, south along it, then east up it.
    walk(sim, -1, 0, 1);
    walk(sim, 0, 1, 3);
    walk(sim, 1, 0, 3);
    expect(sim.captainTransform.x).toBeGreaterThan(1);
    expect(heightAt(sim.level, sim.captainTransform.x, sim.captainTransform.z)).toBeCloseTo(3);
  });

  it('walks slower uphill than down', () => {
    const SLOPE: TerrainFeature[] = [
      { type: 'slope', x: 0, z: 0, w: 40, d: 40, from: 0, to: 12, dx: 1, dz: 0 },
    ];
    const up = field(SLOPE, { captain: { x: -10, z: 0 } });
    walk(up, 1, 0, 1);
    const down = field(SLOPE, { captain: { x: 10, z: 0 } });
    walk(down, -1, 0, 1);
    expect(up.captainTransform.x + 10).toBeLessThan(10 - down.captainTransform.x);
  });

  it('a drop off a high ledge costs a heart; a low one does not', () => {
    const HIGH: TerrainFeature[] = [{ type: 'mesa', x: 15, z: 0, w: 30, d: 40, height: 3.5 }];
    const high = field(HIGH, { captain: { x: 4, z: 0 } });
    walk(high, -1, 0, 1.5);
    expect(high.captainTransform.x).toBeLessThan(0);
    expect(high.captainState.hp).toBe(CAPTAIN.maxHp - 1);
    const low = field([{ type: 'mesa', x: 15, z: 0, w: 30, d: 40, height: 2 }], {
      captain: { x: 4, z: 0 },
    });
    walk(low, -1, 0, 1.5);
    expect(low.captainTransform.x).toBeLessThan(0);
    expect(low.captainState.hp).toBe(CAPTAIN.maxHp);
  });

  it('climbs a cliff with the Grapple Vine, but not a face taller than its reach', () => {
    const vine = { story: true, gear: new Set(['grappleVine' as const]) };
    const low = field(LOW_MESA, {}, vine);
    walk(low, 1, 0, 3);
    expect(low.captainTransform.x).toBeGreaterThan(1);
    const TALL: TerrainFeature[] = [{ type: 'mesa', x: 15, z: 0, w: 30, d: 40, height: 9 }];
    const tall = field(TALL, {}, vine);
    walk(tall, 1, 0, 3);
    expect(tall.captainTransform.x).toBeLessThan(0.5);
  });
});

describe('throws over terrain', () => {
  it('reaches a ledge within the kind’s lift, and falls short of one above it', () => {
    const ledge = new HeightField(W, D, [{ type: 'mesa', x: 15, z: 0, w: 30, d: 40, height: 3 }]);
    const ok = throwLanding(ledge, -5, 0, 5, 0, THROW_LIFT.ember);
    expect(ok.x).toBeCloseTo(5);
    const cliff = new HeightField(W, D, [{ type: 'mesa', x: 15, z: 0, w: 30, d: 40, height: 5 }]);
    const short = throwLanding(cliff, -5, 0, 5, 0, THROW_LIFT.ember);
    expect(short.x).toBeLessThan(0.5);
    // Sparklings are thrown highest.
    const spark = throwLanding(cliff, -5, 0, 5, 0, THROW_LIFT.spark);
    expect(spark.x).toBeCloseTo(5);
  });

  it('a ridge in the way stops a throw at its foot', () => {
    const ridge = new HeightField(W, D, [
      {
        type: 'ridge',
        path: [
          { x: 0, z: -20 },
          { x: 0, z: 20 },
        ],
        width: 2,
        height: 7,
        edge: 0,
      },
    ]);
    const stopped = throwLanding(ridge, -6, 0, 6, 0, THROW_LIFT.spark);
    expect(stopped.x).toBeLessThan(0);
  });

  it('in play, a throw at a high ledge lands at the foot of it', () => {
    const sim = field([{ type: 'mesa', x: 15, z: 0, w: 30, d: 40, height: 5 }], {
      captain: { x: -4, z: 0 },
      startingWorkers: 10,
    });
    // Gather the squad, then throw at the ledge.
    walk(sim, 0, 0, 1);
    for (let i = 0; i < 90; i++) {
      sim.step({ ...NO_INPUT, throwHeld: i < 10, cursorX: 4, cursorZ: 0 });
    }
    for (const [entity] of sim.workers.entries()) {
      const at = sim.transforms.require(entity);
      expect(heightAt(sim.level, at.x, at.z)).toBeLessThan(0.7);
    }
  });
});

describe('beasts on terrain', () => {
  it('do not notice the Warden over a ridge', () => {
    const sim = field(RIDGE, {
      captain: { x: -6, z: 0 },
      enemies: [{ kind: 'mossback', x: 6, z: 0 }],
    });
    // A few seconds standing still, out of sight.
    for (let i = 0; i < 120; i++) sim.step({ ...NO_INPUT, cursorX: -6, cursorZ: 0 });
    const [[, enemy]] = [...sim.enemies.entries()];
    expect(enemy.alert).toBe(false);
  });
});

describe('water with depth', () => {
  /** A basin 2 deep east of the Warden, with gentle banks, filled to the brim. */
  const POND: TerrainFeature[] = [{ type: 'basin', x: 12, z: 0, radius: 10, depth: 2, edge: 6 }];
  const LAKE = [{ x: 12, z: 0, w: 22, d: 22, surface: 0 }];

  it('a lake is shallow at its banks and deep in the middle; dry ground stays dry', () => {
    const grid = new HeightField(W, D, POND);
    const { depth, surface } = waterCells(grid, LAKE, [0]);
    const cell = (x: number, z: number) =>
      Math.floor(z - grid.minZ) * grid.cols + Math.floor(x - grid.minX);
    expect(depth[cell(12, 0)]).toBe(DEEP);
    expect(depth[cell(-10, 0)]).toBe(0);
    const bank = [...Array(12).keys()]
      .map((i) => depth[cell(12 + 4 + i * 0.5, 0)])
      .filter((band) => band === SHALLOW);
    expect(bank.length).toBeGreaterThan(0);
    expect(surface[cell(12, 0)]).toBe(0);
  });

  it('the Warden wades the shallows but cannot enter the deep without the Diving Bell', () => {
    const plain = field(POND, { lakes: LAKE, captain: { x: -2, z: 0 } });
    walk(plain, 1, 0, 5);
    expect(plain.inWater(plain.captainTransform.x, plain.captainTransform.z)).toBe(false);
    expect(plain.captainTransform.x).toBeLessThan(12);
    const bell = field(
      POND,
      { lakes: LAKE, captain: { x: -2, z: 0 } },
      { story: true, gear: new Set(['divingBell']) },
    );
    walk(bell, 1, 0, 5);
    expect(bell.captainTransform.x).toBeGreaterThan(plain.captainTransform.x + 1);
  });

  it('a lowered lake turns its deeps to shallows and the Warden can cross', () => {
    const sim = field(POND, { lakes: LAKE, captain: { x: -2, z: 0 } });
    expect(sim.inWater(12, 0)).toBe(true);
    sim.setLakeLevel(0, -1.6);
    expect(sim.inWater(12, 0)).toBe(false);
    expect(sim.surfaceAt(12, 0)).toBeCloseTo(-1.6);
    walk(sim, 1, 0, 6);
    expect(sim.captainTransform.x).toBeGreaterThan(12);
  });

  it('shallows slow the walk', () => {
    const FLAT_POOL = [{ x: 10, z: 0, w: 20, d: 40, surface: 0.4 }];
    const dry = field([], { captain: { x: 0, z: 0 } });
    walk(dry, 1, 0, 1);
    // The terrain needs a feature to exist: a flat at height 0.
    const wet = field([{ type: 'flat', x: 0, z: 0, w: 60, d: 40, height: 0 }], {
      lakes: FLAT_POOL,
      captain: { x: 0, z: 0 },
    });
    walk(wet, 1, 0, 1);
    expect(wet.captainTransform.x).toBeLessThan(dry.captainTransform.x - 1);
  });
});
