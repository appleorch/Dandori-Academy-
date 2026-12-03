import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT } from '../commands/input';
import { CAPTAIN } from '../core/config';
import { initPhysics } from '../simulation/physics';
import { Simulation, type SimOptions } from '../simulation/Simulation';
import { LEVELS, type LevelDefinition } from '../world/level';
import type { Gear } from './gear';

const FIELD: LevelDefinition = {
  ...LEVELS[0],
  id: 'gear-field',
  width: 40,
  depth: 30,
  dayLength: 120,
  captain: { x: 0, z: 0 },
  kiln: { x: -15, z: 0 },
  obstacles: [],
  treasures: [{ id: 'far', x: 15, z: 10, weight: 40 }],
  pods: [],
  enemies: [],
};

/** Stands the Warden still for eight seconds over a hazard of one kind and returns its hearts. */
function standIn(extra: Partial<LevelDefinition>, options: SimOptions = {}): number {
  const sim = new Simulation({ ...FIELD, ...extra }, options);
  for (let i = 0; i < 60 * 8 && !sim.ended; i++) {
    sim.step({ ...NO_INPUT, cursorX: 0, cursorZ: 0 });
  }
  return sim.captainState.hp;
}

const OVER_HEAD = { x: 0, z: 0, period: 3, offset: 0 };
const vents = { vents: [OVER_HEAD] };
const coils = { coils: [{ a: { x: -2, z: 0 }, b: { x: 2, z: 0 }, period: 3, offset: 0 }] };
const drips = { drips: [OVER_HEAD] };

const story = (gear: Gear[]): SimOptions => ({ story: true, gear: new Set(gear) });

beforeAll(async () => {
  await initPhysics();
});

describe('the Warden is hurt by every hazard', () => {
  it('a flame vent, a spark coil and a drip each take a heart', () => {
    expect(standIn(vents)).toBeLessThan(CAPTAIN.maxHp);
    expect(standIn(coils)).toBeLessThan(CAPTAIN.maxHp);
    expect(standIn(drips)).toBeLessThan(CAPTAIN.maxHp);
  });
});

describe("the Warden's gear", () => {
  it('the Ember Mantle turns flame aside, and nothing else', () => {
    expect(standIn(vents, story(['emberMantle']))).toBe(CAPTAIN.maxHp);
    expect(standIn(coils, story(['emberMantle']))).toBeLessThan(CAPTAIN.maxHp);
  });

  it('the Insulated Boots turn spark arcs aside', () => {
    expect(standIn(coils, story(['insulatedBoots']))).toBe(CAPTAIN.maxHp);
    expect(standIn(vents, story(['insulatedBoots']))).toBeLessThan(CAPTAIN.maxHp);
  });

  it('is story only', () => {
    expect(standIn(vents, { gear: new Set(['emberMantle']) })).toBeLessThan(CAPTAIN.maxHp);
  });
});
