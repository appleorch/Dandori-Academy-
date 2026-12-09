import type { CampaignState } from '../campaign/campaign';
import { CAMPAIGN_SECTIONS, type CampaignSection } from '../campaign/sections';
import { ENEMY_SPECS, type EnemyKind } from '../enemies/enemyKinds';
import { relicFor, type Relic } from '../story/relics';

/**
 * The vault as a museum: every relic the story holds, section by section, each on its own
 * plinth whether found or not; and a hall of the beasts, with how many of each have been beaten
 * and where. Every story relic is one of a kind (the grounds deal each find its own name), so
 * a plinth holds one thing; the beasts are the ones counted. Plain data; drawn by Interior.tsx.
 */

export interface Exhibit {
  relic: Relic;
  found: boolean;
  /** Where it lies: the section, or the cave below it. */
  where: string;
}

export interface Gallery {
  section: CampaignSection;
  exhibits: Exhibit[];
}

export interface Specimen {
  kind: EnemyKind;
  name: string;
  /** How many beaten in the story, and how many there are to beat. */
  beaten: number;
  total: number;
  /** The sections it was met in, by name. */
  places: string[];
  boss: boolean;
  /** The section it lives in first: its habitat is built in that section's style. */
  home: string;
  /** The field camera's photo goals met for it (E4). */
  photos: string[];
  /** Beaten or photographed: known well enough for its habitat and its page. */
  met: boolean;
}

/** How a habitat is dressed, after the beast's home section. */
export interface HabitatLook {
  floor: string;
  accent: string;
  /** A pool in the pen: the wetland sections. */
  water: boolean;
}

const HABITAT_LOOKS: Readonly<Record<string, HabitatLook>> = {
  quad: { floor: '#6f9a4a', accent: '#4a7a32', water: false },
  orchard: { floor: '#4f6a48', accent: '#3a5a3a', water: true },
  foundry: { floor: '#7a5a42', accent: '#4a4a52', water: false },
  observatory: { floor: '#c8d8e8', accent: '#8aa8c8', water: false },
  wilds: { floor: '#b0703a', accent: '#d9a040', water: false },
  rooftops: { floor: '#7a8492', accent: '#c8a050', water: false },
  icehouse: { floor: '#e4eef6', accent: '#9ac0dc', water: true },
};

export function habitatLook(home: string): HabitatLook {
  return HABITAT_LOOKS[home] ?? HABITAT_LOOKS.quad;
}

/** The fixtures that are not beasts: gates, mounds, knots of root. */
const STRUCTURES: ReadonlySet<EnemyKind> = new Set(['gate', 'mound', 'rootknot']);

const doneIn = (state: CampaignState, id: string): ReadonlySet<string> =>
  new Set(id === state.section ? state.done : (state.others[id]?.done ?? []));

/** Every section's relics, Clock parts left out (they are on the Clock). */
export function galleries(state: CampaignState): Gallery[] {
  return CAMPAIGN_SECTIONS.map((section) => {
    const done = doneIn(state, section.id);
    const levels = [section.level, ...(section.caves ?? [])];
    const exhibits = levels.flatMap((level) =>
      level.treasures
        .filter((t) => !section.parts.includes(t.id))
        .map((t) => ({
          relic: relicFor(level.id, t.id),
          found: done.has(`treasure:${t.id}`),
          where: level === section.level ? section.name : level.name,
        })),
    );
    return { section, exhibits };
  }).filter((g) => g.exhibits.length > 0);
}

/** Every beast the story holds, with how many of it are beaten. Bosses last. */
export function specimens(state: CampaignState): Specimen[] {
  const out = new Map<EnemyKind, Specimen>();
  for (const section of CAMPAIGN_SECTIONS) {
    const done = doneIn(state, section.id);
    section.level.enemies.forEach((enemy, index) => {
      if (STRUCTURES.has(enemy.kind)) return;
      const spec = ENEMY_SPECS[enemy.kind];
      const entry = out.get(enemy.kind) ?? {
        kind: enemy.kind,
        name: spec.name,
        beaten: 0,
        total: 0,
        places: [],
        boss: spec.boss,
        home: section.id,
        photos: state.photos?.[enemy.kind] ?? [],
        met: false,
      };
      entry.total++;
      if (done.has(`enemy:${index}`)) {
        entry.beaten++;
        if (!entry.places.includes(section.name)) entry.places.push(section.name);
      }
      entry.met = entry.beaten > 0 || entry.photos.length > 0;
      out.set(enemy.kind, entry);
    });
  }
  return [...out.values()].sort((a, b) => Number(a.boss) - Number(b.boss));
}
