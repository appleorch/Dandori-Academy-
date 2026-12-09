import type { EnemySpawn, TreasureSpawn } from '../world/levelTypes';
import { AFTER_RELICS } from '../story/afterRelics';
import type { CampaignSection } from './sections';
import type { WeatherKind } from './weather';

/**
 * After the Clock (ROADMAP L9): once every part is home, the sections play a second round.
 *
 * - **The beasts have moved**: the beasts that wander back swap places among themselves, by a
 *   shuffle fixed for each section (swimmers only with swimmers).
 * - **The last of the collectibles**: two relics in each section, out where its first Clock
 *   parts lay (see story/afterRelics.ts).
 * - **Harder weather**: a clear or misty sky is replaced by the section's own rough weather.
 */

/** Each after-relic's weight: a light find, for a small crew. */
export const AFTER_WEIGHT = 3;
/** How many last relics each section holds. */
export const AFTER_PER_SECTION = 2;

/** The section's last relics, at the spots of its first Clock parts (or, lacking parts, finds). */
export function afterTreasures(section: CampaignSection): TreasureSpawn[] {
  const treasures = section.level.treasures;
  const parts = treasures.filter((treasure) => section.parts.includes(treasure.id));
  const spots = [...parts, ...treasures.filter((treasure) => !parts.includes(treasure))];
  return spots.slice(0, AFTER_PER_SECTION).flatMap((spot, i) => {
    const id = `after-${section.id}-${i + 1}`;
    return AFTER_RELICS[id] ? [{ id, x: spot.x, z: spot.z, weight: AFTER_WEIGHT }] : [];
  });
}

/** A small seeded generator for the section's fixed shuffle. */
function shuffler(word: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5;
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  };
}

/**
 * The section's beasts with the wanderers' places swapped among themselves (`movable` says which
 * may move). Swimmers only trade with swimmers. Kinds and everything else stay in their place in
 * the list, so the story's records still line up.
 */
export function remixBeasts<T extends EnemySpawn>(
  enemies: readonly T[],
  sectionId: string,
  movable: (enemy: T) => boolean,
): T[] {
  const out = [...enemies];
  const random = shuffler(`after:${sectionId}`);
  const swims = (enemy: T) => enemy.kind === 'newt';
  for (const group of [true, false]) {
    const places = enemies
      .map((enemy, index) => ({ enemy, index }))
      .filter(({ enemy }) => movable(enemy) && swims(enemy) === group)
      .map(({ index }) => index);
    // A Fisher–Yates shuffle of the group's spots.
    const spots = places.map((index) => ({ x: enemies[index].x, z: enemies[index].z }));
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    places.forEach((index, i) => {
      out[index] = { ...enemies[index], x: spots[i].x, z: spots[i].z };
    });
  }
  return out;
}

/** The second round's weather: a clear or misty sky gives way to the section's rough weather. */
export function harderWeather(
  weather: WeatherKind,
  skies: readonly WeatherKind[],
  day: number,
): WeatherKind {
  if (weather !== 'clear' && weather !== 'mist') return weather;
  const rough = skies.filter((sky) => sky !== 'clear' && sky !== 'mist');
  return rough.length > 0 ? rough[day % rough.length] : weather;
}
