import type { LevelSpec } from '../world/levelTypes';
import { weatherFor } from './weather';

/**
 * Field events on revisits (ROADMAP L7): now and then a section the Warden has been to before
 * has something on for the day, forecast the evening before like the weather.
 *
 * - **Nectar shower**: dew settles on every seed pod's plant as well as the usual ones.
 * - **Migration**: the small beasts beaten on earlier days all wander back at once, without
 *   waiting their usual days (more to carry home, more Sproutlings to grow).
 * - **Glowing fog**: only on a misty day: every Glowcap is up by dawn and lasts twice as long.
 *
 * And at the base, now and then a **visiting trader** sells supplies at half price, even before
 * the Trading Post is built.
 *
 * Fixed by the section and the day, so the forecast is always right.
 */

export type FieldEvent = 'nectarShower' | 'migration' | 'glowFog';

/** About one revisited day in three has an event. */
const EVENT_ONE_IN = 3;
/** The trader calls about one evening in five, never in the first days. */
const TRADER_ONE_IN = 5;
const TRADER_FROM_DAY = 4;
/** The trader's prices, as a share of the Trading Post's. */
export const TRADER_SHARE = 0.5;
/** On a glowing fog, every Glowcap is up by this many seconds into the day. */
export const GLOW_BY = 5;

/** A small integer hash of a word and a day, apart from the weather's. */
function hash(word: string, day: number, salt: number): number {
  let h = Math.imul(day + salt, 2246822519);
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 3266489917);
  h ^= h >>> 15;
  return h >>> 0;
}

/**
 * The event on a day of the story (counting from 1) in a section, if any. Only on a revisit,
 * and a migration only when some beaten beast could come back (`beastsAway`).
 */
export function fieldEventFor(
  section: string,
  day: number,
  { revisit, beastsAway }: { revisit: boolean; beastsAway: boolean },
): FieldEvent | null {
  if (!revisit || day <= 2) return null;
  const h = hash(section, day, 17);
  if (h % EVENT_ONE_IN !== 0) return null;
  if (weatherFor(section, day) === 'mist') return 'glowFog';
  const pick: FieldEvent = (h >>> 8) % 2 === 0 ? 'migration' : 'nectarShower';
  return pick === 'migration' && !beastsAway ? 'nectarShower' : pick;
}

/** Whether a trader visits the base on the evening before `day`. */
export function traderVisits(day: number): boolean {
  return day >= TRADER_FROM_DAY && hash('trader', day, 91) % TRADER_ONE_IN === 0;
}

/** A supply's price at the base for the evening before `day`. */
export function supplyPrice(price: number, day: number): number {
  return traderVisits(day) ? Math.ceil(price * TRADER_SHARE) : price;
}

/**
 * The day's field with its event. `plants` are the section's seed pods, all of them (used up
 * or not: the plant stays). A migration is applied where the beasts are chosen, in dayField.
 */
export function withFieldEvent<T extends LevelSpec>(
  spec: T,
  event: FieldEvent | null,
  plants: readonly { x: number; z: number }[],
): T {
  switch (event) {
    case 'nectarShower':
      return {
        ...spec,
        dewdrops: [...(spec.dewdrops ?? []), ...plants.map(({ x, z }) => ({ x, z }))],
      };
    case 'glowFog':
      return {
        ...spec,
        blooms: spec.blooms?.map((bloom) => ({
          ...bloom,
          at: Math.min(bloom.at, GLOW_BY),
          lifetime: bloom.lifetime * 2,
        })),
      };
    default:
      return spec;
  }
}
