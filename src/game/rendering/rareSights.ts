import { ENEMY_SPECS, type EnemyKind } from '../enemies/enemyKinds';
import { BESTIARY } from '../story/bestiary';
import type { Simulation } from '../simulation/Simulation';

/**
 * Rare sights (L12): now and then a golden Sproutling, or a beast in a pale coat. Only a look:
 * the rules never see them. Each is rolled once, when it is first drawn, and noted in the Field
 * Guide once the Warden has been near enough to see it.
 */
export const GOLDEN_ODDS = 1 / 800;
export const PALE_COAT_ODDS = 1 / 60;
/** How near the Warden must come to have seen one. */
export const SPOT_RANGE = 12;

/** The Field Guide's names for what can be seen. */
export type RareSight = 'golden' | `pale:${EnemyKind}`;

export const GOLD = '#ffd34a';

/** Beasts that can wear a pale coat: those in the Field Guide, less the Mimic and the nest. */
export const PALE_KINDS: ReadonlySet<EnemyKind> = new Set(
  BESTIARY.map((entry) => entry.kind).filter((kind) => kind !== 'mimic' && kind !== 'waspnest'),
);

/** How many different rare sights there are to spot. */
export const RARE_SIGHT_COUNT = 1 + PALE_KINDS.size;

/** The name the Field Guide gives a rare sight. */
export function rareSightName(sight: string): string {
  if (sight === 'golden') return 'Golden Sproutling';
  const kind = sight.slice('pale:'.length) as EnemyKind;
  const spec = (ENEMY_SPECS as Partial<Record<string, { name: string }>>)[kind];
  return `Pale ${spec?.name ?? kind}`;
}

const rolls = new WeakMap<Simulation, Map<number, boolean>>();

/** Whether a Sproutling or beast on this day is a rare one, rolled the first time it is asked. */
export function isRare(
  sim: Simulation,
  entity: number,
  odds: number,
  roll: () => number = Math.random,
): boolean {
  let day = rolls.get(sim);
  if (!day) {
    day = new Map();
    rolls.set(sim, day);
  }
  let rare = day.get(entity);
  if (rare === undefined) {
    rare = roll() < odds;
    day.set(entity, rare);
  }
  return rare;
}

/** The rare ones the Warden is near enough to see now, by what they are. */
export function spotted(sim: Simulation): RareSight[] {
  const at = sim.captainTransform;
  const near = (entity: number) => {
    const where = sim.transforms.get(entity);
    return where !== undefined && Math.hypot(where.x - at.x, where.z - at.z) <= SPOT_RANGE;
  };
  const day = rolls.get(sim);
  if (!day) return [];
  const out: RareSight[] = [];
  for (const [entity, rare] of day) {
    if (!rare || !near(entity)) continue;
    if (sim.workers.has(entity)) out.push('golden');
    else {
      const beast = sim.enemies.get(entity);
      if (beast && beast.hp > 0 && PALE_KINDS.has(beast.kind)) out.push(`pale:${beast.kind}`);
    }
  }
  return out;
}
