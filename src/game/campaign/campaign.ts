import { WORKER } from '../core/config';
import { weatherFor, withWeather } from './weather';
import { duskOpen, withDusk } from './dusk';
import { afterTreasures, remixBeasts } from './afterClock';
import { openedUp, reclaim } from './twist';
import {
  fieldEventFor,
  supplyPrice,
  traderVisits,
  withFieldEvent,
  type FieldEvent,
} from './fieldEvents';
import { mergePhotos, readPhotos } from '../story/photoGoals';
import type { Simulation } from '../simulation/Simulation';
import { SPROUT_KINDS, type Squad, type SproutKind } from '../workers/sprouts';
import { defineLevel, type LevelDefinition, type LevelSpec } from '../world/level';
import type { EnemySpawn, GateSpawn } from '../world/levelTypes';
import { ENEMY_SPECS } from '../enemies/enemyKinds';
import { parseGarden } from '../hub/garden';
import { placeBonus } from '../hub/placeBuildings';
import {
  addSpares,
  parseGrounds,
  relicsHome,
  sparesFor,
  type HomeGrounds,
} from '../hub/expansions';
import { CASTAWAY_IDS, type CastawayId } from '../story/castaways';
import type { Gear } from '../captain/gear';
import { decodeFog, encodeFog, isSeen, mergeFog, reveal } from './fog';
import { CAMPAIGN_SECTIONS, sectionById, type CampaignSection } from './sections';
import { QUAD_SHIFT } from './quad';
import { endingFor, type Ending } from './endings';
import { abilitiesFor, UPGRADE_EFFECT, type Ability } from './upgrades';
import {
  BUILDINGS,
  cannotBuild,
  COSMETICS,
  levelOf,
  NECTAR_GARDEN,
  NURSERY,
  REST_WARD,
  THORN_KILN_GIFT,
  SHOP_OUTFITS,
  type BuildingId,
  type Buildings,
  type CosmeticSlot,
  holdSlots,
  LANTERN_SECONDS,
  SEED_POUCH,
  SUPPLIES,
  SUPPLY_IDS,
  type SupplyId,
} from './homeBase';
import { BUD_DAYS } from '../workers/sprouts';
import { SHARD_VALUE_PER_WEIGHT } from '../core/config';
import { wardenLog } from '../story/wardenLog';
import { relicFor } from '../story/relics';
import { t } from '../../i18n/i18n';
import type { Placement } from '../hub/placement';
import type { MessageKey } from '../../i18n/en';

/**
 * The story: an open expedition played day after day on one section of the grounds at a time.
 * Nothing about a day is thrown away. Whatever was carried home, beaten, broken, built or lit
 * stays that way, and the next day's field is the section with all of that taken out. The
 * Sproutlings who make it home by sunset wait in the Kiln for tomorrow; the rest are lost.
 */

/** Sproutlings within this distance of the Kiln or a lit beacon are safe at sunset. */
export const SAFE_RADIUS = 10;

/** The Kiln's stock on the first day: ten Emberlings, as on the Warden's first day at school. */
export const STARTING_STOCK: Readonly<Record<SproutKind, number>> = {
  ember: 10,
  dew: 0,
  stone: 0,
  spark: 0,
  thorn: 0,
};

/** How hard the story is, chosen when it begins (see `settleDay` and `dayField`). */
export type StoryDifficulty = 'relaxed' | 'normal' | 'hard';
export const STORY_DIFFICULTIES: readonly StoryDifficulty[] = ['relaxed', 'normal', 'hard'];

/** Relaxed: at sunset only idle Sproutlings this far from safety are lost. */
export const RELAXED_FAR = 40;
/** Hard: the safe ring is this much smaller, and following the Warden is no protection. */
export const HARD_SAFE = 0.7;

/**
 * The guided morning's fence round the Kiln's lawn in the Wild Quad: it stands until the
 * first Clock part is home, then opens (the simulation's `openFence`).
 */
export const LAWN_FENCE: readonly GateSpawn[] = [
  { x: -75, z: -42, w: 50, d: 1, hp: 9999, style: 'fence' },
  { x: -50, z: -16, w: 1, d: 51, hp: 9999, style: 'fence' },
  { x: -75, z: 10, w: 50, d: 1, hp: 9999, style: 'fence' },
].map((fence): GateSpawn => ({
  ...fence,
  style: 'fence',
  // The lawn moved with the rest of the old Quad when the Quad grew.
  x: fence.x + QUAD_SHIFT.x,
  z: fence.z + QUAD_SHIFT.z,
}));

export interface CampaignState {
  /** How hard this story is. */
  difficulty: StoryDifficulty;
  /** The guided morning: still to do, done, or skipped by a returning player. */
  tutorial: 'pending' | 'done' | 'skipped';
  /** Days played so far. */
  day: number;
  /** The section being explored. */
  section: string;
  /** Sproutlings waiting in the Kiln, by kind. */
  stock: Record<SproutKind, number>;
  /**
   * How grown each of them is (see `stageOf`), most grown first, one entry per Sproutling in
   * `stock`. Saves from before 0.23 have none: everyone is a leaf.
   */
  growth: Record<SproutKind, number[]>;
  /**
   * What is done for good on the section: `treasure:<id>` brought home, and `enemy:<n>`,
   * `gate:<n>`, `bridge:<n>`, `beacon:<n>`, `pod:<n>`, `log:<n>` and `sap:<n>` beaten,
   * broken, built, lit or used up, by their place in the section's lists.
   */
  done: string[];
  /** Work left half done overnight: `gate:<n>` health left, `bridge:<n>` Span-logs laid. */
  wear: Record<string, number>;
  /** The day each Great Clock part came home, by treasure id. */
  parts: Record<string, number>;
  /** The day the section's last part came home, or null while any is still out. */
  finished: number | null;
  /** Running counts over the whole story. */
  totals: { grown: number; lost: number; leftBehind: number };
  /** What the Warden has seen of the section being explored (see fog.ts), packed. */
  seen: string;
  /**
   * Every other section's own record, kept while another is explored. The fields above
   * (`done`, `wear`, `parts`, `finished`, `seen`) are always the current section's.
   */
  others: Record<string, SectionRecord>;
  /** The latest ending reached (see endings.ts), and whether its screen has been shown. */
  ending: Ending | null;
  endingShown: boolean;
  /** The Warden's log: an entry for each day, newest last (see story/wardenLog.ts). */
  log: { day: number; text: string }[];
  /** Sprays in hand, brewed from berries carried home. */
  items: { emberbrew: number; stillwater: number };
  /** How many of each kind to send out each morning (the rest wait); null sends everyone. */
  plan: Record<SproutKind, number> | null;
  /** Sproutlings in the Kiln after each day, oldest first: the base camp's graph. */
  history: number[];
  /** The player's own pins on each section's map, by section id. */
  pins: Record<string, { x: number; z: number }[]>;
  /** How the last few days went, oldest first: for the base camp's advice (see advice.ts). */
  form: DayForm[];
  /** Coins in hand, from the days' finds, to spend at the home base; and all ever earned. */
  money: number;
  earned: number;
  /** The best score at the throwing range (hub/range.ts), for its medals. */
  rangeBest: number;
  /** The pod garden's beds, empty or planted (hub/garden.ts). */
  garden: ({ kind: SproutKind; planted: number } | null)[];
  /** The home base's buildings, by level (see homeBase.ts). */
  buildings: Buildings;
  /** Cosmetics and outfits bought at the Trading Post, by id. */
  owned: string[];
  /** The cosmetic worn or painted in each slot, if any. */
  looks: Partial<Record<CosmeticSlot, string>>;
  /** What the last day brought home, to be shown arriving at the home base; null once seen. */
  homecoming: Homecoming | null;
  /**
   * Building sites: buildings paid for and being built while the Warden is out, by the level
   * each will be. They are finished when the next day is settled (see finishBuilding).
   */
  sites: Buildings;
  /**
   * Buildings the Warden has moved: for each, the plot it stands on now, named by the building
   * that plot was laid out for. Missing means its own plot.
   */
  layout?: Partial<Record<BuildingId, BuildingId>>;
  /**
   * Buildings set down by hand in build mode (I2): where each stands and how it is turned.
   * One here takes the place of its plot (and of any `layout` move).
   */
  placed?: Partial<Record<BuildingId, Placement>>;
  /** The field camera's photos (E4): for each kind of beast, the photo goals met. */
  photos?: Record<string, string[]>;
  /**
   * How far the home has grown (I3, hub/expansions.ts): spare parts on the dock, the ways
   * built to new places, and the places made safe. Missing on a story that has none yet.
   */
  grounds?: HomeGrounds;
  /** People found held by a boss and brought home (I8, story/castaways.ts), in order. */
  rescued?: CastawayId[];
  /** Supplies bought at the Trading Post and not yet used, by id. */
  supplies: Partial<Record<SupplyId, number>>;
  /** Supplies packed for the day being played, used up when it is settled. */
  packed: SupplyId[];
  /** The day being played is a dusk run (L8, dusk.ts). */
  dusk?: boolean;
  /** The story day of the last dusk run, if any. */
  lastDusk?: number;
  /** The section the Hollow Warden took back at the story's middle (L10, twist.ts). */
  twist?: string;
}

/** A day's haul as it arrives home: parts for the Clock, relics for the vault, new Sproutlings. */
export interface Homecoming {
  day: number;
  /** Clock parts, by treasure id. */
  parts: string[];
  /** Other relics, with the field each came from (for their names). */
  relics: { level: string; id: string }[];
  /** Sproutlings new tonight, by kind: grown, raised and brought round. */
  sprouts: Record<SproutKind, number>;
  coins: number;
  /** Buildings finished while the Warden was out, with the level each now is. */
  built?: { id: BuildingId; level: number }[];
  /** People found today (I8), coming home with the Warden. */
  found?: CastawayId[];
}

/** One day's dandori in three numbers. */
export interface DayForm {
  /** Share of Sproutling-time spent idle, 0 to 1. */
  idle: number;
  /** Sproutlings lost in the day and left out at sunset. */
  lost: number;
  /** Hauls brought home per minute of the day. */
  hauls: number;
}

/** Days of form kept. */
export const FORM_KEPT = 5;

/** A section's own progress, kept while another section is being explored. */
export interface SectionRecord {
  done: string[];
  wear: Record<string, number>;
  parts: Record<string, number>;
  finished: number | null;
  seen: string;
}

export function newCampaign(difficulty: StoryDifficulty = 'normal'): CampaignState {
  return {
    difficulty,
    tutorial: 'pending',
    day: 0,
    section: CAMPAIGN_SECTIONS[0].id,
    stock: { ...STARTING_STOCK },
    growth: fitGrowth({ ...STARTING_STOCK }, undefined),
    done: [],
    wear: {},
    parts: {},
    finished: null,
    totals: { grown: 0, lost: 0, leftBehind: 0 },
    seen: '',
    others: {},
    ending: null,
    endingShown: false,
    log: [],
    items: { emberbrew: 0, stillwater: 0 },
    plan: null,
    history: [],
    pins: {},
    form: [],
    money: 0,
    earned: 0,
    rangeBest: 0,
    garden: [],
    buildings: {},
    owned: [],
    looks: {},
    homecoming: null,
    sites: {},
    supplies: {},
    packed: [],
  };
}

/** The most pins a section's map takes. */
export const MAX_PINS = 12;

/** Adds a pin to the current section's map, or takes away one already close by. */
export function togglePin(state: CampaignState, x: number, z: number): CampaignState {
  const pins = state.pins[state.section] ?? [];
  const near = pins.findIndex((pin) => Math.hypot(pin.x - x, pin.z - z) < 4);
  const next =
    near >= 0
      ? pins.filter((_, i) => i !== near)
      : pins.length >= MAX_PINS
        ? pins
        : [...pins, { x: Math.round(x), z: Math.round(z) }];
  return { ...state, pins: { ...state.pins, [state.section]: next } };
}

/**
 * How much of a section is done: every treasure (its caves' too) brought home and every beast
 * beaten, as a share from 0 to 1.
 */
/** Whether every Clock part of a section is home: the day it was, or null. */
export function sectionFinishedOn(state: CampaignState, sectionId: string): number | null {
  if (sectionId === state.section) return state.finished;
  return state.others[sectionId]?.finished ?? null;
}

export function sectionCompletion(state: CampaignState, sectionId: string): number {
  const section = sectionById(sectionId);
  if (!section) return 0;
  const done = new Set(
    sectionId === state.section ? state.done : (state.others[sectionId]?.done ?? []),
  );
  const treasures = [
    ...section.level.treasures,
    ...(section.caves ?? []).flatMap((cave) => cave.treasures),
  ];
  const beasts = section.level.enemies
    .map((enemy, index) => ({ enemy, index }))
    .filter(({ enemy }) => enemy.kind !== 'mound');
  const total = treasures.length + beasts.length;
  const got =
    treasures.filter((t) => done.has(`treasure:${t.id}`)).length +
    beasts.filter(({ index }) => done.has(`enemy:${index}`)).length;
  return total === 0 ? 0 : got / total;
}

/**
 * The Warden's gear: what each section's bosses carried, for every boss beaten for good there.
 * Kept across sections, so gear won in one opens Warden-only routes back in the others.
 */
export function gearOf(state: CampaignState): Set<Gear> {
  const gear = new Set<Gear>();
  for (const section of CAMPAIGN_SECTIONS) {
    const done = section.id === state.section ? state.done : (state.others[section.id]?.done ?? []);
    section.level.enemies.forEach((enemy, index) => {
      if (enemy.gear && done.includes(`enemy:${index}`)) gear.add(enemy.gear);
    });
  }
  return gear;
}

/** How many log entries the story keeps. */
const LOG_KEPT = 120;

/** Parts of a section home, by a parts record. */
function partsHomeFor(section: CampaignSection, parts: Record<string, number>): number {
  return section.parts.filter((id) => parts[id] !== undefined).length;
}

/** The gifts that parts newly home would grant. */
function newGiftsFor(state: CampaignState, parts: Record<string, number>): Ability[] {
  const before = campaignAbilities(state);
  const after = abilitiesFor(allPartsHome({ ...state, parts }));
  return [...after].filter((ability) => !before.has(ability));
}

/** Parts home in every section. */
/** Parts home when the Hollow Warden takes a section back (L10): half the Clock. */
export const TWIST_AT = Math.ceil(totalParts() / 2);

/**
 * The night half the Clock comes home (L10): the Hollow Warden takes back the section the Warden
 * has opened up most (see twist.ts). Once in a story.
 */
function withTwist(before: CampaignState, next: CampaignState): CampaignState {
  if (next.twist || allPartsHome(before) >= TWIST_AT || allPartsHome(next) < TWIST_AT) return next;
  const records: [string, { done: string[]; wear: Record<string, number> }][] = [
    [next.section, next],
    ...Object.entries(next.others).filter(([id]) => id !== next.section),
  ];
  const [id, record] = records.reduce((best, entry) =>
    openedUp(entry[1]) > openedUp(best[1]) ? entry : best,
  );
  const section = sectionById(id);
  if (!section) return next;
  const taken = reclaim(record, section.level, returns);
  const name = section.name;
  const log = next.log.map((entry, i) =>
    i === next.log.length - 1
      ? { ...entry, text: `${entry.text} ${t('log.twist', { section: name })}` }
      : entry,
  );
  return id === next.section
    ? { ...next, ...taken, twist: id, log }
    : {
        ...next,
        others: { ...next.others, [id]: { ...next.others[id], ...taken } },
        twist: id,
        log,
      };
}

/** Every part of the Great Clock is home: the sections play their second round (L9). */
export function clockWhole(state: CampaignState): boolean {
  return allPartsHome(state) >= totalParts();
}

export function allPartsHome(state: CampaignState): number {
  let count = Object.keys(state.parts).length;
  for (const [id, record] of Object.entries(state.others)) {
    if (id !== state.section) count += Object.keys(record.parts).length;
  }
  return count;
}

/** Parts in the whole story. */
export function totalParts(sections: readonly CampaignSection[] = CAMPAIGN_SECTIONS): number {
  return sections.reduce((sum, section) => sum + section.parts.length, 0);
}

/** The Clock's gifts so far: one ability for each of the first parts home (see upgrades.ts). */
export function campaignAbilities(state: CampaignState): Set<Ability> {
  return abilitiesFor(allPartsHome(state));
}

/** Whether a section can be explored: enough parts home, from anywhere, to open it. */
export function sectionOpen(state: CampaignState, section: CampaignSection): boolean {
  return allPartsHome(state) >= (section.opensAt ?? 0);
}

/** Parts on the current section that need an ability not yet granted, by id, with the ability. */
export function partsOutOfReach(state: CampaignState): Map<string, Ability> {
  const section = currentSection(state);
  const have = campaignAbilities(state);
  const out = new Map<string, Ability>();
  for (const [id, ability] of Object.entries(section.needs ?? {})) {
    if (!have.has(ability) && state.parts[id] === undefined) out.set(id, ability);
  }
  return out;
}

/**
 * Moves the expedition to another section: the current one's record is put away, and the
 * other's taken out (or begun). The Kiln, its stock and the day count go with the Warden.
 */
export function switchSection(state: CampaignState, id: string): CampaignState {
  if (id === state.section || !sectionById(id)) return state;
  const stored: SectionRecord = {
    done: state.done,
    wear: state.wear,
    parts: state.parts,
    finished: state.finished,
    seen: state.seen,
  };
  const target = state.others[id] ?? { done: [], wear: {}, parts: {}, finished: null, seen: '' };
  const others = Object.fromEntries(
    Object.entries({ ...state.others, [state.section]: stored }).filter(([key]) => key !== id),
  );
  return { ...state, section: id, ...target, others };
}

/** The ending (if any) reached once a day has been settled. */
export function campaignEnding(state: CampaignState, relaxed: boolean): Ending | null {
  return endingFor(allPartsHome(state), totalParts(), state.day, relaxed);
}

/** One entry per Sproutling in stock, most grown first: missing ones are leaves, extras dropped. */
export function fitGrowth(
  stock: Record<SproutKind, number>,
  growth: Partial<Record<SproutKind, readonly number[]>> | undefined,
): Record<SproutKind, number[]> {
  return Object.fromEntries(
    SPROUT_KINDS.map((kind) => {
      const known = [...(growth?.[kind] ?? [])].sort((a, b) => b - a).slice(0, stock[kind]);
      while (known.length < stock[kind]) known.push(0);
      return [kind, known];
    }),
  ) as Record<SproutKind, number[]>;
}

/** The section a story is on. */
export function currentSection(state: CampaignState): CampaignSection {
  return sectionById(state.section) ?? CAMPAIGN_SECTIONS[0];
}

/** Sproutlings in the Kiln, all kinds together. */
export function stockTotal(stock: Record<SproutKind, number>): number {
  return SPROUT_KINDS.reduce((sum, kind) => sum + stock[kind], 0);
}

/**
 * Who goes out today: everyone in the Kiln, up to the field's limit, taking the kinds in turn
 * so that each is represented. An empty Kiln still coaxes out a single Emberling.
 */
export function dayParty(
  stock: Record<SproutKind, number>,
  plan: Record<SproutKind, number> | null = null,
): Squad {
  // A plan from the base camp: no more of each kind than asked for, or than there are.
  if (plan) {
    const wanted = Object.fromEntries(
      SPROUT_KINDS.map((kind) => [kind, Math.max(0, Math.min(stock[kind], plan[kind] ?? 0))]),
    ) as Record<SproutKind, number>;
    if (stockTotal(wanted) > 0) return dayParty(wanted);
  }
  const total = stockTotal(stock);
  if (total === 0) return { ember: 1 };
  if (total <= WORKER.maxOnField) {
    return Object.fromEntries(
      SPROUT_KINDS.filter((kind) => stock[kind] > 0).map((kind) => [kind, stock[kind]]),
    );
  }
  const party: Record<SproutKind, number> = { ember: 0, dew: 0, stone: 0, spark: 0, thorn: 0 };
  let taken = 0;
  while (taken < WORKER.maxOnField) {
    for (const kind of SPROUT_KINDS) {
      if (taken >= WORKER.maxOnField) break;
      if (party[kind] < stock[kind]) {
        party[kind]++;
        taken++;
      }
    }
  }
  return party;
}

/** A story cave as it is today: its treasure already home, or out of reach, taken out. */
export function caveField(state: CampaignState, cave: LevelDefinition): LevelDefinition {
  const done = new Set(state.done);
  const outOfReach = partsOutOfReach(state);
  return {
    ...cave,
    treasures: cave.treasures.filter((t) => !done.has(`treasure:${t.id}`) && !outOfReach.has(t.id)),
  };
}

/** A day's field and where each of its things sits in the section's own lists. */
export interface DayField {
  level: LevelDefinition;
  section: CampaignSection;
  origin: { enemies: number[]; gates: number[]; pods: number[]; logs: number[]; saps: number[] };
}

/**
 * Days before what was used up on a revisited field comes back: Sproutling pods regrow, and the
 * small beasts wander back in (bosses, and beasts that carried gear, are gone for good). A cleared
 * field is so a place to grow the squad back after a hard day.
 */
export const REGROW_DAYS = { pod: 2, enemy: 3 } as const;

/** The wear key that remembers the day something was last used up, for its regrowth. */
export const goneKey = (key: string): string => `gone:${key}`;

/** Whether a thing beaten or used up on an earlier day is back on the field for `day`. */
export function regrown(
  state: Pick<CampaignState, 'wear'>,
  key: string,
  day: number,
  wait: number,
): boolean {
  const gone = state.wear[goneKey(key)];
  return gone !== undefined && day - gone >= wait;
}

/** Whether a beast comes back to a field it was beaten on. */
export const returns = (enemy: EnemySpawn): boolean =>
  !ENEMY_SPECS[enemy.kind].boss &&
  !enemy.gear &&
  enemy.kind !== 'mound' &&
  enemy.kind !== 'gate' &&
  // A beast with a shard to drop would bring its relic twice.
  !(enemy.drop ?? 0) &&
  ENEMY_SPECS[enemy.kind].speed > 0;

/** The items of a list that are not done, each with its place in the full list. */
function remaining<T>(
  items: readonly T[] | undefined,
  key: string,
  done: ReadonlySet<string>,
  back: (item: T, index: number) => boolean = () => false,
) {
  const kept: T[] = [];
  const origin: number[] = [];
  (items ?? []).forEach((item, index) => {
    if (done.has(`${key}:${index}`) && !back(item, index)) return;
    kept.push(item);
    origin.push(index);
  });
  return { kept, origin };
}

/** Whether the next day is the guided morning: the tutorial not yet done, in the Quad. */
export function guidedDay(state: CampaignState): boolean {
  return state.tutorial === 'pending' && state.section === CAMPAIGN_SECTIONS[0].id;
}

/**
 * The field event on the story's next day in the current section (see fieldEvents.ts): only on
 * a revisit, and a migration only when some beaten beast could wander back.
 */
export function dayEvent(state: CampaignState): FieldEvent | null {
  const done = new Set(state.done);
  const beastsAway = currentSection(state).level.enemies.some(
    (enemy, index) =>
      returns(enemy) &&
      done.has(`enemy:${index}`) &&
      state.wear[goneKey(`enemy:${index}`)] !== undefined,
  );
  const revisit = state.done.length > 0 || state.seen !== '';
  return fieldEventFor(state.section, state.day + 1, { revisit, beastsAway });
}

/** The field for the story's next day: the section with everything already done taken out. */
export function dayField(state: CampaignState): DayField {
  const section = currentSection(state);
  const base = section.level;
  const done = new Set(state.done);
  const next = state.day + 1;
  // A dusk run (L8) has no field event of its own: its beasts are all back anyway.
  const dusk = state.dusk === true;
  const event = dusk ? null : dayEvent(state);
  // A migration (L7) or a dusk run brings every beaten small beast back at once.
  const enemyWait = event === 'migration' || dusk ? 0 : REGROW_DAYS.enemy;
  // After the Clock (L9) the wanderers have moved, and the last relics are out.
  const after = clockWhole(state);
  const enemies = remaining(
    after ? remixBeasts(base.enemies, section.id, returns) : base.enemies,
    'enemy',
    done,
    (enemy, index) => returns(enemy) && regrown(state, `enemy:${index}`, next, enemyWait),
  );
  const gates = remaining(base.gates, 'gate', done);
  const pods = remaining(base.pods, 'pod', done, (_, index) =>
    regrown(state, `pod:${index}`, next, REGROW_DAYS.pod),
  );
  const logs = remaining(base.logs, 'log', done);
  const saps = remaining(base.saps, 'sap', done);
  // The whole stock waits in the Kiln, every kind, to be called out as the day needs: there is
  // no choosing a party before the day. (An empty Kiln still lends one Emberling.)
  const party: Squad =
    stockTotal(state.stock) === 0
      ? { ember: 1 }
      : Object.fromEntries(
          SPROUT_KINDS.filter((kind) => state.stock[kind] > 0).map((kind) => [
            kind,
            state.stock[kind],
          ]),
        );
  const outOfReach = partsOutOfReach(state);
  const spec: LevelSpec = {
    ...base,
    // A new day has its own weather: the beasts wander and the drips fall a little differently.
    seed: base.seed + state.day,
    // Lantern Oil packed for the day: a later sunset.
    dayLength: base.dayLength + (state.packed.includes('lanternOil') ? LANTERN_SECONDS : 0),
    startingWorkers: SPROUT_KINDS.reduce((sum, kind) => sum + (party[kind] ?? 0), 0),
    squad: party,
    // The most grown go out first.
    squadGrowth: Object.fromEntries(
      SPROUT_KINDS.map((kind) => [
        kind,
        state.growth[kind]
          .slice(0, party[kind] ?? 0)
          // A Nectar Flask packed for the day: everyone starts at least a bud.
          .map((g) => (state.packed.includes('nectarFlask') ? Math.max(g, BUD_DAYS) : g)),
      ]),
    ),
    // Parts that need an ability not yet granted are not reachable yet (a return trip later).
    treasures: [...base.treasures, ...(after ? afterTreasures(section) : [])].filter(
      (treasure) => !done.has(`treasure:${treasure.id}`) && !outOfReach.has(treasure.id),
    ),
    enemies: enemies.kept,
    gates: [
      ...gates.kept.map((gate, i) => {
        const left = state.wear[`gate:${gates.origin[i]}`];
        return left === undefined ? gate : { ...gate, left };
      }),
      // The guided morning's fence, on the Quad until the tutorial is done.
      ...(guidedDay(state) ? LAWN_FENCE : []),
    ],
    pods: pods.kept,
    logs: logs.kept,
    saps: saps.kept,
    bridges: (base.bridges ?? []).map((bridge, index) =>
      done.has(`bridge:${index}`)
        ? { ...bridge, built: true }
        : { ...bridge, laid: state.wear[`bridge:${index}`] ?? 0 },
    ),
    // A sluice broken open on an earlier day keeps its lake down.
    lakes: base.lakes?.map((lake, index) => {
      const sluice = (base.gates ?? []).findIndex(
        (gate, i) => gate.drains?.lake === index && done.has(`gate:${i}`),
      );
      const to = sluice >= 0 ? base.gates?.[sluice].drains?.to : undefined;
      return to === undefined ? lake : { ...lake, surface: to };
    }),
    // A jam broken free on an earlier day keeps its belts running.
    conveyors: base.conveyors?.map((belt, index) =>
      belt.stopped &&
      (base.gates ?? []).some((gate, i) => gate.starts?.includes(index) && done.has(`gate:${i}`))
        ? { ...belt, stopped: false }
        : belt,
    ),
    // A fuse box broken on an earlier day keeps its spark lines dark.
    coils: base.coils?.map((coil, index) =>
      (base.gates ?? []).some((gate, i) => gate.cuts?.includes(index) && done.has(`gate:${i}`))
        ? { ...coil, off: true }
        : coil,
    ),
    // Once the telescope has been looked through, what it showed is simply there.
    telescope: done.has('telescope') ? undefined : base.telescope,
    beacons: (base.beacons ?? []).map((beacon, index) => ({
      ...beacon,
      lit: done.has(`beacon:${index}`),
    })),
  };
  // The day's weather and field event, forecast the evening before (weather.ts, fieldEvents.ts).
  const weathered = withWeather(spec, weatherFor(state.section, next, after));
  const level = defineLevel(
    dusk ? withDusk(weathered) : withFieldEvent(weathered, event, base.pods),
  );
  return {
    // Hard (and any dusk run): the beasts are tougher and the Warden more fragile, as in Time
    // Attack's Hard.
    level: state.difficulty === 'hard' || dusk ? { ...level, difficulty: 'hard' } : level,
    section,
    origin: {
      enemies: enemies.origin,
      // The fence is no part of the section: it has no place in its list.
      gates: [...gates.origin, ...(guidedDay(state) ? LAWN_FENCE.map(() => -1) : [])],
      pods: pods.origin,
      logs: logs.origin,
      saps: saps.origin,
    },
  };
}

/** What one story day did, for the results and the base camp. */
export interface CampaignReport {
  /** The day just played, counting from 1. */
  day: number;
  /** Great Clock parts brought home today, by treasure id. */
  newParts: string[];
  /** The Clock's gifts that today's parts brought, in order. */
  newGifts: Ability[];
  /** Warden gear won today, from a boss beaten for good. */
  newGear: Gear[];
  partsHome: number;
  partsTotal: number;
  /** Other relics brought home today. */
  relics: number;
  /** Sproutlings who made it back by sunset, by kind, and the Kiln's stock for tomorrow. */
  survivors: Record<SproutKind, number>;
  stock: Record<SproutKind, number>;
  /** Sproutlings lost during the day, and those left out in the field at sunset. */
  lost: number;
  leftBehind: number;
  /** Out in the field at sunset but brought home all the same (the first night). */
  rescued: number;
  grown: number;
  /** Beasts beaten for good, gates broken, bridges finished and beacons lit today. */
  beasts: number;
  gates: number;
  bridges: number;
  beacons: number;
  /** True on the day the last part came home. */
  finishedToday: boolean;
  /** Coins earned today, and in hand after. */
  money: number;
  purse: number;
  /** Overnight at the home base: raised in the Nursery, brought round in the Rest Ward, fed. */
  nursed: number;
  recovered: number;
  fed: number;
}

/** Whether a Sproutling at (x, z) is safe for the night. */
function safe(sim: Simulation, x: number, z: number, radius = SAFE_RADIUS): boolean {
  const { kiln } = sim.level;
  if (Math.hypot(x - kiln.x, z - kiln.z) <= radius) return true;
  return sim.beacons.some(
    (beacon) => beacon.lit && Math.hypot(x - beacon.x, z - beacon.z) <= radius,
  );
}

/**
 * How each Sproutling out in the field fares at sunset (K3): `safe` inside a Kiln's or a lit
 * beacon's circle (or following the Warden, except on Hard), `spared` on Relaxed for one not
 * idle far from safety, `lantern` on the first night (Ashwick fetches the stragglers), and
 * `left` to the night.
 */
export type SunsetFate = 'safe' | 'spared' | 'lantern' | 'left';

export function sunsetFates(state: CampaignState, sim: Simulation): Map<number, SunsetFate> {
  // The Evening Bell carries further.
  const homeRadius = campaignAbilities(state).has('sunset')
    ? SAFE_RADIUS * UPGRADE_EFFECT.sunsetRadius
    : SAFE_RADIUS;
  const { difficulty } = state;
  const radius = difficulty === 'hard' ? homeRadius * HARD_SAFE : homeRadius;
  // The first night nobody is lost: Ashwick goes out with a lantern for the stragglers.
  const firstNight = state.day === 0;
  // At dusk (L8) only the safe rings count: following the Warden is no protection, and Relaxed
  // spares nobody.
  const dusk = state.dusk === true;
  const fates = new Map<number, SunsetFate>();
  for (const [entity, worker] of sim.workers.entries()) {
    const at = sim.transforms.require(entity);
    const home =
      (worker.state === 'follow' && difficulty !== 'hard' && !dusk) ||
      safe(sim, at.x, at.z, radius);
    // Relaxed: only an idle Sproutling far from any safety is lost to the night.
    const spared =
      difficulty === 'relaxed' &&
      !dusk &&
      !(worker.state === 'idle' && !safe(sim, at.x, at.z, RELAXED_FAR));
    fates.set(entity, home ? 'safe' : spared ? 'spared' : firstNight ? 'lantern' : 'left');
  }
  return fates;
}

/**
 * Settles a finished day into the story. Everything taken out of the world stays out, and the
 * Sproutlings in the squad or near the Kiln or a lit beacon are counted into the Kiln, with
 * any it had not yet grown. Everyone else is lost to the night. If the whole squad was lost,
 * nobody is left to bring home.
 */
export function settleDay(
  before: CampaignState,
  field: DayField,
  sim: Simulation,
  /** Treasure brought home in the section's caves today, as `<cave id>:<treasure id>`. */
  caveFinds: readonly string[] = [],
): { state: CampaignState; report: CampaignReport } {
  // What was being built while the Warden was out is finished by the time they are home.
  const { state, built } = finishBuilding(before);
  const { section, origin } = field;
  const base = section.level;
  const day = state.day + 1;
  const done = new Set(state.done);
  const wear: Record<string, number> = { ...state.wear };
  // Work finished today needs no wear remembered.
  const finished = new Set<string>();
  const add = (key: string): boolean => {
    if (done.has(key)) return false;
    done.add(key);
    return true;
  };

  // Treasure brought home.
  const home = new Set(sim.stats.treasuresCollected);
  const parts = { ...state.parts };
  const newParts: string[] = [];
  const relicIds: { level: string; id: string }[] = [];
  let relics = 0;
  const finds = [...base.treasures, ...(clockWhole(state) ? afterTreasures(section) : [])];
  for (const treasure of finds) {
    if (!home.has(treasure.id) || !add(`treasure:${treasure.id}`)) continue;
    if (section.parts.includes(treasure.id)) {
      parts[treasure.id] = day;
      newParts.push(treasure.id);
    } else {
      relics++;
      relicIds.push({ level: base.id, id: treasure.id });
    }
  }

  // Treasure brought home below, in the section's own caves.
  const caveIds = new Set((section.caves ?? []).map((cave) => cave.id));
  for (const find of caveFinds) {
    const split = find.indexOf(':');
    if (!caveIds.has(find.slice(0, split))) continue;
    const id = find.slice(split + 1);
    if (!add(`treasure:${id}`)) continue;
    if (section.parts.includes(id)) {
      parts[id] = day;
      newParts.push(id);
    } else {
      relics++;
      relicIds.push({ level: find.slice(0, split), id });
    }
  }

  // Beasts and mounds still standing, and gates still up, by their place in today's lists.
  const standing = new Set<number>();
  const gatesUp = new Map<number, number>();
  for (const [, enemy] of sim.enemies.entries()) {
    if (enemy.spawn < 0 || enemy.hp <= 0) continue;
    if (enemy.kind === 'gate') gatesUp.set(enemy.spawn, enemy.hp);
    else standing.add(enemy.spawn);
  }
  // Each kind's dropped shard, as many times as one came home today.
  const dropsHome = new Map<string, number>();
  for (const id of sim.stats.treasuresCollected) dropsHome.set(id, (dropsHome.get(id) ?? 0) + 1);
  let beasts = 0;
  field.level.enemies.forEach((enemy, index) => {
    if (standing.has(index)) return;
    // A beast whose shard was left lying out is back tomorrow, shard and all.
    if ((enemy.drop ?? 0) > 0) {
      const key = `${enemy.kind}-shard`;
      const left = dropsHome.get(key) ?? 0;
      if (left <= 0) return;
      dropsHome.set(key, left - 1);
      relics++;
    }
    if (add(`enemy:${origin.enemies[index]}`) && enemy.kind !== 'mound') beasts++;
    if (returns(enemy)) wear[goneKey(`enemy:${origin.enemies[index]}`)] = day;
  });
  let gates = 0;
  (field.level.gates ?? []).forEach((gate, index) => {
    if ((origin.gates[index] ?? -1) < 0) return;
    const key = `gate:${origin.gates[index]}`;
    const left = gatesUp.get(index);
    if (left === undefined) {
      if (add(key)) gates++;
      finished.add(key);
    } else if (left < gate.hp) {
      wear[key] = Math.ceil(left);
    }
  });

  // Bridges and beacons keep their places in the section's lists.
  let bridges = 0;
  sim.bridges.forEach((site, index) => {
    const key = `bridge:${index}`;
    if (site.built) {
      if (add(key)) bridges++;
      finished.add(key);
    } else if (site.delivered > 0) {
      wear[key] = site.delivered;
    }
  });
  let beacons = 0;
  sim.beacons.forEach((beacon, index) => {
    if (beacon.lit && add(`beacon:${index}`)) beacons++;
  });

  // Pods, Span-logs and Sapdrops that are gone from the field were used.
  const lying = new Set<string>();
  for (const [, carryable] of sim.carryables.entries()) lying.add(carryable.id);
  const used = (list: string, ids: readonly number[]) =>
    ids.forEach((place, index) => {
      if (lying.has(`${list}-${index}`)) return;
      add(`${list}:${place}`);
      // A pod grows back on its stalk in a few days.
      if (list === 'pod') wear[goneKey(`pod:${place}`)] = day;
    });
  if (sim.telescopeAimed) add('telescope');
  used('pod', origin.pods);
  used('log', origin.logs);
  used('sap', origin.saps);

  // Sunset: who made it home (the same judgement the field shows as the sun goes down, K3).
  const survivors: Record<SproutKind, number> = { ember: 0, dew: 0, stone: 0, spark: 0, thorn: 0 };
  const grownHome: Record<SproutKind, number[]> = {
    ember: [],
    dew: [],
    stone: [],
    spark: [],
    thorn: [],
  };
  let leftBehind = 0;
  let rescued = 0;
  if (sim.ended !== 'wipedOut') {
    for (const [entity, fate] of sunsetFates(state, sim)) {
      const worker = sim.workers.require(entity);
      if (fate === 'left') {
        leftBehind++;
        continue;
      }
      survivors[worker.kind]++;
      grownHome[worker.kind].push(worker.growth);
      if (fate === 'lantern') rescued++;
    }
    // The Kiln keeps whatever it had not yet grown, and everyone waiting inside it.
    for (const kind of sim.kiln.queue) {
      survivors[kind]++;
      grownHome[kind].push(0);
    }
    for (const sprout of sim.kilnStore) {
      survivors[sprout.kind]++;
      grownHome[sprout.kind].push(sprout.growth);
    }
  }
  // Those who stayed in the Kiln today (past the field's limit) are still there.
  const party = field.level.squad ?? {};
  const homeBySunset = Object.fromEntries(
    SPROUT_KINDS.map((kind) => [
      kind,
      Math.max(0, state.stock[kind] - (party[kind] ?? 0)) + survivors[kind],
    ]),
  ) as Record<SproutKind, number>;
  // Everyone who lives through the day grows a day older, those who stayed in the Kiln too.
  const grownBySunset = Object.fromEntries(
    SPROUT_KINDS.map((kind) => [
      kind,
      [...grownHome[kind], ...state.growth[kind].slice(party[kind] ?? 0)].map((g) => g + 1),
    ]),
  ) as Record<SproutKind, number[]>;
  // Overnight at the home base: the Rest Ward, the Nursery and the Nectar Garden.
  const night = overnight(state, homeBySunset, grownBySunset, sim.stats.workersLost + leftBehind);
  const stock = night.stock;
  const growth = fitGrowth(stock, night.growth);
  // Money: everything brought home today, up here and in the caves below.
  const caveValue = caveFinds.reduce((sum, find) => {
    const id = find.slice(find.indexOf(':') + 1);
    const spawn = (section.caves ?? []).flatMap((cave) => cave.treasures).find((t) => t.id === id);
    return sum + (spawn ? spawn.weight * SHARD_VALUE_PER_WEIGHT : 0);
  }, 0);
  // The fish weir's catch, sold with the day's haul (I3).
  const bonus = placeBonus(state);
  const earnedToday = Math.round(sim.stats.treasureValue + caveValue) + bonus.coins;

  const partsHome = section.parts.filter((id) => parts[id] !== undefined).length;
  // A section with no part of the Clock (the Wilds) is never "finished" by its parts.
  const finishedToday =
    state.finished === null && section.parts.length > 0 && partsHome === section.parts.length;
  const next: CampaignState = {
    difficulty: state.difficulty,
    tutorial: state.tutorial === 'pending' && sim.fenceOpened ? 'done' : state.tutorial,
    day,
    section: state.section,
    stock,
    growth,
    seen: sim.explored
      ? encodeFog(mergeFog(decodeFog(state.seen, base), sim.explored))
      : state.seen,
    others: state.others,
    ending: state.ending,
    endingShown: state.endingShown,
    items: { emberbrew: sim.items.emberbrew, stillwater: sim.items.stillwater },
    plan: state.plan,
    history: [...state.history, stockTotal(stock)].slice(-LOG_KEPT),
    money: state.money + earnedToday,
    earned: state.earned + earnedToday,
    rangeBest: state.rangeBest,
    garden: state.garden,
    buildings: state.buildings,
    owned: state.owned,
    looks: state.looks,
    ...(state.layout ? { layout: state.layout } : {}),
    ...(state.placed ? { placed: state.placed } : {}),
    ...withPhotos(mergePhotos(state.photos ?? {}, sim.photos)),
    // Every relic comes home in its crate: spare parts for the dock (Pip sorts out a little extra).
    // The boat shed and the clockmaker's bench bring in a few more.
    ...(state.grounds || relicIds.length > 0
      ? {
          grounds: addSpares(
            state,
            sparesFor(state, relicIds.length) +
              bonus.spares +
              bonus.sparesPerPart * newParts.length,
          ),
        }
      : {}),
    ...(state.rescued || sim.found.length > 0
      ? {
          rescued: [
            ...(state.rescued ?? []),
            ...sim.found.filter((id) => !state.rescued?.includes(id)),
          ],
        }
      : {}),
    homecoming: {
      day,
      parts: newParts,
      relics: relicIds,
      sprouts: Object.fromEntries(
        SPROUT_KINDS.map((kind) => [kind, Math.max(0, stock[kind] - state.stock[kind])]),
      ) as Record<SproutKind, number>,
      coins: earnedToday,
      ...(built.length > 0 ? { built } : {}),
      ...(sim.found.length > 0 ? { found: [...sim.found] } : {}),
    },
    sites: {},
    supplies: state.supplies,
    // Today's supplies are used up.
    packed: [],
    dusk: false,
    ...(state.dusk
      ? { lastDusk: day }
      : state.lastDusk !== undefined
        ? { lastDusk: state.lastDusk }
        : {}),
    pins: state.pins,
    form: [
      ...state.form,
      {
        idle: sim.workload.all > 0 ? sim.workload.idle / sim.workload.all : 0,
        lost: sim.stats.workersLost + leftBehind,
        hauls: sim.elapsed > 0 ? sim.stats.treasuresCollected.length / (sim.elapsed / 60) : 0,
      },
    ].slice(-FORM_KEPT),
    log: [
      ...state.log,
      {
        day,
        text: wardenLog({
          day,
          section: section.name,
          parts: newParts.map((id) => relicFor(base.id, id).name),
          relics,
          beasts,
          gates,
          bridges,
          beacons,
          grown: sim.stats.grown,
          lost: sim.stats.workersLost,
          leftBehind,
          survivors: SPROUT_KINDS.reduce((sum, kind) => sum + survivors[kind], 0),
          gifts: newGiftsFor(state, parts).map((ability) =>
            t(`gift.${ability}.name` as MessageKey),
          ),
          firstDay:
            state.done.length === 0 && Object.keys(state.parts).length === 0 && state.seen === '',
          finished:
            state.finished === null &&
            section.parts.length > 0 &&
            partsHomeFor(section, parts) === section.parts.length,
        }),
      },
    ].slice(-LOG_KEPT),
    done: [...done],
    wear: Object.fromEntries(Object.entries(wear).filter(([key]) => !finished.has(key))),
    parts,
    finished: finishedToday ? day : state.finished,
    totals: {
      grown: state.totals.grown + sim.stats.grown,
      lost: state.totals.lost + sim.stats.workersLost + leftBehind,
      leftBehind: state.totals.leftBehind + leftBehind,
    },
  };
  return {
    state: withTwist(state, next),
    report: {
      day,
      newParts,
      newGifts: [...abilitiesFor(allPartsHome(next))].filter(
        (ability) => !campaignAbilities(state).has(ability),
      ),
      newGear: [...gearOf(next)].filter((gear) => !gearOf(state).has(gear)),
      partsHome,
      partsTotal: section.parts.length,
      relics,
      survivors,
      stock,
      lost: sim.stats.workersLost,
      leftBehind,
      rescued,
      grown: sim.stats.grown,
      beasts,
      gates,
      bridges,
      beacons,
      finishedToday,
      money: earnedToday,
      purse: state.money + earnedToday,
      nursed: night.nursed,
      recovered: night.recovered,
      fed: night.fed,
    },
  };
}

/** Hands `count` out across the kinds by weight, the largest shares first; all to `fallback` if none. */
function spread(
  count: number,
  weights: Record<SproutKind, number>,
  fallback: SproutKind,
): Record<SproutKind, number> {
  const out = Object.fromEntries(SPROUT_KINDS.map((kind) => [kind, 0])) as Record<
    SproutKind,
    number
  >;
  const total = SPROUT_KINDS.reduce((sum, kind) => sum + weights[kind], 0);
  if (count <= 0) return out;
  if (total <= 0) {
    out[fallback] = count;
    return out;
  }
  let given = 0;
  for (const kind of SPROUT_KINDS) {
    out[kind] = Math.floor((count * weights[kind]) / total);
    given += out[kind];
  }
  const order = [...SPROUT_KINDS].sort((a, b) => weights[b] - weights[a]);
  for (let i = 0; given < count; i++, given++) out[order[i % order.length]]++;
  return out;
}

/**
 * What the home base does overnight: the Rest Ward brings round a share of the day's losses (of
 * the kinds that were lost), the Nursery raises a few of whichever kind is fewest, and the Nectar
 * Garden feeds the least grown, who grow a day.
 */
export function overnight(
  state: Pick<CampaignState, 'stock' | 'buildings'> & Partial<Pick<CampaignState, 'grounds'>>,
  stock: Record<SproutKind, number>,
  growth: Record<SproutKind, number[]>,
  lostToday: number,
): {
  stock: Record<SproutKind, number>;
  growth: Record<SproutKind, number[]>;
  nursed: number;
  recovered: number;
  fed: number;
} {
  const next = { ...stock };
  const grown = Object.fromEntries(SPROUT_KINDS.map((kind) => [kind, [...growth[kind]]])) as Record<
    SproutKind,
    number[]
  >;
  const level = (id: BuildingId) => levelOf(state.buildings, id);
  // The places' own buildings (I3): the herb terrace, the cradle loft and the beehive.
  const bonus = placeBonus(state);
  // The Rest Ward: those lost today, kind by kind, as far as the day shows it.
  const recovered = Math.min(
    lostToday,
    Math.floor(lostToday * REST_WARD[level('restWard')]) + bonus.recovered,
  );
  const lostKinds = Object.fromEntries(
    SPROUT_KINDS.map((kind) => [kind, Math.max(0, state.stock[kind] - stock[kind])]),
  ) as Record<SproutKind, number>;
  const back = spread(recovered, lostKinds, 'ember');
  for (const kind of SPROUT_KINDS) {
    next[kind] += back[kind];
    for (let i = 0; i < back[kind]; i++) grown[kind].push(0);
  }
  // The Nursery: one at a time, always the kind there are fewest of (of those the Warden has).
  const nursed = NURSERY[level('nursery')] + bonus.nursed;
  const kinds = SPROUT_KINDS.filter((kind) => next[kind] > 0 || state.stock[kind] > 0);
  for (let i = 0; i < nursed; i++) {
    const fewest = (kinds.length > 0 ? kinds : (['ember'] as const)).reduce((a, b) =>
      next[b] < next[a] ? b : a,
    );
    next[fewest]++;
    grown[fewest].push(0);
  }
  // The Nectar Garden: the least grown Sproutlings grow a day.
  const feed = NECTAR_GARDEN[level('nectarGarden')] + bonus.fed;
  const everyone = SPROUT_KINDS.flatMap((kind) => grown[kind].map((g, i) => ({ kind, i, g })));
  everyone.sort((a, b) => a.g - b.g);
  const fed = Math.min(feed, everyone.length);
  for (const one of everyone.slice(0, fed)) grown[one.kind][one.i]++;
  return { stock: next, growth: grown, nursed, recovered, fed };
}

/** What the Warden has, for the home base. */
export function baseStanding(state: CampaignState) {
  return {
    money: state.money,
    buildings: state.buildings,
    partsHome: allPartsHome(state),
    kinds: new Set(SPROUT_KINDS.filter((kind) => state.stock[kind] > 0)),
    sites: state.sites,
  };
}

/** Each building's level once today's building sites are finished. */
export function plannedBuildings(state: Pick<CampaignState, 'buildings' | 'sites'>): Buildings {
  const planned: Buildings = { ...state.buildings };
  for (const [id, level] of Object.entries(state.sites) as [BuildingId, number][]) {
    planned[id] = Math.max(planned[id] ?? 0, level);
  }
  return planned;
}

/**
 * Pays for a building (or its next level) at the home base, if it can be had. It is a building
 * site until the Warden comes home from the next day: built while they are out.
 */
export function buildAtBase(state: CampaignState, id: BuildingId): CampaignState {
  if (cannotBuild(baseStanding(state), id)) return state;
  const level = levelOf(state.buildings, id);
  const cost = BUILDINGS[id].levels[level].cost;
  return {
    ...state,
    money: state.money - cost,
    sites: { ...state.sites, [id]: level + 1 },
  };
}

/** Finishes every building site: the buildings stand at their new levels. */
export function finishBuilding(state: CampaignState): {
  state: CampaignState;
  built: { id: BuildingId; level: number }[];
} {
  const built = (Object.entries(state.sites) as [BuildingId, number][])
    .filter(([id, level]) => level > levelOf(state.buildings, id))
    .map(([id, level]) => ({ id, level }));
  if (built.length === 0 && Object.keys(state.sites).length === 0) return { state, built };
  let next: CampaignState = { ...state, buildings: plannedBuildings(state), sites: {} };
  // The Thornling Kiln brings its first Thornlings with it.
  if (built.some((b) => b.id === 'thornKiln' && b.level === 1)) {
    const stock = { ...next.stock, thorn: next.stock.thorn + THORN_KILN_GIFT };
    next = { ...next, stock, growth: fitGrowth(stock, next.growth) };
  }
  return { state: next, built };
}

/** Buys a supply at the Trading Post (or from a visiting trader), if there is room to keep it. */
export function buySupply(state: CampaignState, id: SupplyId): CampaignState {
  const spec = SUPPLIES[id];
  const have = state.supplies[id] ?? 0;
  // A visiting trader (L7) sells at half price, even before the Trading Post stands.
  const trader = traderVisits(state.day + 1);
  const price = supplyPrice(spec.price, state.day + 1);
  if (
    (levelOf(state.buildings, 'tradingPost') === 0 && !trader) ||
    state.money < price ||
    have >= spec.max
  ) {
    return state;
  }
  return {
    ...state,
    money: state.money - price,
    supplies: { ...state.supplies, [id]: have + 1 },
  };
}

/** The supplies that can really be packed of those asked for: owned, one of each, room in the hold. */
export function packable(state: CampaignState, asked: readonly SupplyId[]): SupplyId[] {
  return [...new Set(asked)]
    .filter((id) => SUPPLY_IDS.includes(id) && (state.supplies[id] ?? 0) > 0)
    .slice(0, holdSlots(state.buildings));
}

/**
 * Sets off from the ship for a section with the supplies packed: the section is switched to,
 * the supplies are taken from the stores, and those that act before the day (the Seed Pouch,
 * the Survey Map) act now. The rest act through dayField while the day is played.
 */
export function setOff(
  state: CampaignState,
  sectionId: string,
  asked: readonly SupplyId[],
  /** Set off at dusk (L8), if a dusk run is open. */
  atDusk = false,
): CampaignState {
  const section = sectionById(sectionId);
  let next = section && sectionOpen(state, section) ? switchSection(state, sectionId) : state;
  const packed = packable(next, asked);
  const supplies = { ...next.supplies };
  for (const id of packed) supplies[id] = (supplies[id] ?? 0) - 1;
  next = { ...next, supplies, packed, dusk: atDusk && duskOpen(state) };
  if (packed.includes('seedPouch')) {
    const kinds = SPROUT_KINDS.filter((kind) => next.stock[kind] > 0);
    const fewest = (kinds.length > 0 ? kinds : (['ember'] as const)).reduce((a, b) =>
      next.stock[b] < next.stock[a] ? b : a,
    );
    const stock = { ...next.stock, [fewest]: next.stock[fewest] + SEED_POUCH };
    next = { ...next, stock, growth: fitGrowth(stock, next.growth) };
  }
  if (packed.includes('surveyMap')) {
    const target = nearestUnseen(next);
    if (target) {
      const level = currentSection(next).level;
      const seen = decodeFog(next.seen, level);
      reveal(seen, level, target.x, target.z);
      next = { ...next, seen: encodeFog(seen) };
    }
  }
  return next;
}

/** The find not yet seen in the current section nearest the Kiln, if any. */
export function nearestUnseen(state: CampaignState): { x: number; z: number; id: string } | null {
  const level = currentSection(state).level;
  const seen = decodeFog(state.seen, level);
  const done = new Set(state.done);
  const left = level.treasures.filter(
    (t) =>
      !done.has(`treasure:${t.id}`) &&
      state.parts[t.id] === undefined &&
      !isSeen(seen, level, t.x, t.z),
  );
  let best: (typeof left)[number] | null = null;
  let bestDist = Infinity;
  for (const t of left) {
    const d = Math.hypot(t.x - level.kiln.x, t.z - level.kiln.z);
    if (d < bestDist) {
      best = t;
      bestDist = d;
    }
  }
  return best ? { x: best.x, z: best.z, id: best.id } : null;
}

/** The price of a cosmetic or outfit sold at the Trading Post, or null if it is not sold. */
export function priceOf(id: string): number | null {
  return (
    COSMETICS.find((c) => c.id === id)?.price ??
    SHOP_OUTFITS.find((o) => o.id === id)?.price ??
    null
  );
}

/** Buys a cosmetic or an outfit at the Trading Post. */
export function buyCosmetic(state: CampaignState, id: string): CampaignState {
  const price = priceOf(id);
  if (price === null || state.owned.includes(id)) return state;
  if (levelOf(state.buildings, 'tradingPost') === 0 || state.money < price) return state;
  return { ...state, money: state.money - price, owned: [...state.owned, id] };
}

/** Wears or paints a cosmetic already bought (or takes it off, with null). */
export function equipCosmetic(
  state: CampaignState,
  slot: CosmeticSlot,
  id: string | null,
): CampaignState {
  if (id !== null && !state.owned.includes(id)) return state;
  const looks = Object.fromEntries(
    Object.entries({ ...state.looks, [slot]: id }).filter(([, value]) => value !== null),
  ) as Partial<Record<CosmeticSlot, string>>;
  return { ...state, looks };
}

/** How much of a section is done: parts, every other relic, and beasts beaten. */
export function sectionProgress(state: CampaignState): {
  parts: number;
  partsTotal: number;
  relics: number;
  relicsTotal: number;
  beasts: number;
  beastsTotal: number;
} {
  const section = currentSection(state);
  const base = section.level;
  const done = new Set(state.done);
  const all = [...base.treasures, ...(section.caves ?? []).flatMap((cave) => cave.treasures)];
  const others = all.filter((t) => !section.parts.includes(t.id));
  const beasts = base.enemies
    .map((enemy, index) => ({ enemy, index }))
    .filter(({ enemy }) => enemy.kind !== 'mound');
  return {
    parts: section.parts.filter((id) => state.parts[id] !== undefined).length,
    partsTotal: section.parts.length,
    relics: others.filter((t) => done.has(`treasure:${t.id}`)).length,
    relicsTotal: others.length,
    beasts: beasts.filter(({ index }) => done.has(`enemy:${index}`)).length,
    beastsTotal: beasts.length,
  };
}

/** Reads stored pins, keeping only well-formed ones on known sections. */
function parsePins(raw: unknown): Record<string, { x: number; z: number }[]> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const out: Record<string, { x: number; z: number }[]> = {};
  for (const [id, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!sectionById(id) || !Array.isArray(list)) continue;
    out[id] = list
      .filter(
        (pin): pin is { x: number; z: number } =>
          typeof pin === 'object' &&
          pin !== null &&
          Number.isFinite((pin as Record<string, unknown>).x) &&
          Number.isFinite((pin as Record<string, unknown>).z),
      )
      .slice(0, MAX_PINS)
      .map((pin) => ({ x: pin.x, z: pin.z }));
  }
  return out;
}

/** Reads a stored story, or null if it is missing or malformed. */
export function parseCampaign(value: unknown): CampaignState | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const count = (n: unknown): number =>
    typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  const record = (r: unknown): Record<string, number> => {
    if (typeof r !== 'object' || r === null || Array.isArray(r)) return {};
    return Object.fromEntries(
      Object.entries(r as Record<string, unknown>)
        .filter(([, n]) => typeof n === 'number' && Number.isFinite(n))
        .map(([key, n]) => [key, n as number]),
    );
  };
  if (typeof raw.section !== 'string' || !sectionById(raw.section)) return null;
  const stockRaw = record(raw.stock);
  const totals = record(raw.totals);
  const stock = Object.fromEntries(
    SPROUT_KINDS.map((kind) => [kind, count(stockRaw[kind])]),
  ) as Record<SproutKind, number>;
  const growthRaw =
    typeof raw.growth === 'object' && raw.growth !== null
      ? (raw.growth as Record<string, unknown>)
      : {};
  const growth = fitGrowth(
    stock,
    Object.fromEntries(
      SPROUT_KINDS.map((kind) => {
        const list = growthRaw[kind];
        return [kind, Array.isArray(list) ? list.map(count) : []];
      }),
    ),
  );
  const records = (r: unknown): Record<string, SectionRecord> => {
    if (typeof r !== 'object' || r === null || Array.isArray(r)) return {};
    const out: Record<string, SectionRecord> = {};
    for (const [id, value] of Object.entries(r as Record<string, unknown>)) {
      if (!sectionById(id) || typeof value !== 'object' || value === null) continue;
      const v = value as Record<string, unknown>;
      out[id] = {
        done: Array.isArray(v.done) ? v.done.filter((k): k is string => typeof k === 'string') : [],
        wear: record(v.wear),
        parts: record(v.parts),
        finished: typeof v.finished === 'number' ? v.finished : null,
        seen: typeof v.seen === 'string' ? v.seen : '',
      };
    }
    return out;
  };
  const endings: readonly Ending[] = ['golden', 'late', 'silent'];
  const state: CampaignState = {
    difficulty: STORY_DIFFICULTIES.find((d) => d === raw.difficulty) ?? 'normal',
    // A story saved before the guided morning existed is well past it.
    tutorial:
      raw.tutorial === 'pending' || raw.tutorial === 'skipped' || raw.tutorial === 'done'
        ? raw.tutorial
        : 'done',
    // Saves from before sections (0.19 to 0.25) are the Wild Quad's record, as they were.
    seen: typeof raw.seen === 'string' ? raw.seen : '',
    others: records(raw.others),
    ending: endings.find((e) => e === raw.ending) ?? null,
    endingShown: raw.endingShown === true,
    items: {
      emberbrew: count(record(raw.items).emberbrew),
      stillwater: count(record(raw.items).stillwater),
    },
    plan:
      typeof raw.plan === 'object' && raw.plan !== null
        ? (Object.fromEntries(
            SPROUT_KINDS.map((kind) => [kind, count(record(raw.plan)[kind])]),
          ) as Record<SproutKind, number>)
        : null,
    history: Array.isArray(raw.history) ? raw.history.map(count) : [],
    pins: parsePins(raw.pins),
    form: Array.isArray(raw.form)
      ? raw.form
          .filter((f): f is Record<string, unknown> => typeof f === 'object' && f !== null)
          .map((f) => ({
            idle: Math.min(1, Math.max(0, Number(f.idle) || 0)),
            lost: count(f.lost),
            hauls: Math.max(0, Number(f.hauls) || 0),
          }))
          .slice(-FORM_KEPT)
      : [],
    log: Array.isArray(raw.log)
      ? raw.log
          .filter(
            (entry): entry is { day: number; text: string } =>
              typeof entry === 'object' &&
              entry !== null &&
              typeof (entry as Record<string, unknown>).day === 'number' &&
              typeof (entry as Record<string, unknown>).text === 'string',
          )
          .map((entry) => ({ day: entry.day, text: entry.text }))
      : [],
    day: count(raw.day),
    section: raw.section,
    stock,
    growth,
    done: Array.isArray(raw.done) ? raw.done.filter((k): k is string => typeof k === 'string') : [],
    wear: record(raw.wear),
    parts: record(raw.parts),
    finished: typeof raw.finished === 'number' ? raw.finished : null,
    totals: {
      grown: count(totals.grown),
      lost: count(totals.lost),
      leftBehind: count(totals.leftBehind),
    },
    ...parseBase(raw, count, record),
  };
  // A story saved before the grounds grew has the crates of every relic home on the dock.
  const rescued = Array.isArray(raw.rescued)
    ? CASTAWAY_IDS.filter((id) => (raw.rescued as unknown[]).includes(id))
    : [];
  if (rescued.length > 0) state.rescued = rescued;
  const grounds = parseGrounds(raw.grounds);
  if (grounds) return { ...state, grounds };
  const spares = relicsHome(state);
  return spares > 0 ? { ...state, grounds: { spares, ways: [], safe: [] } } : state;
}

/** Coins a story saved before the home base starts with, to build back what it had: per part home. */
export const OLD_STORY_GRANT = { base: 600, perPart: 450 } as const;

/** The home base's part of a stored story: money, buildings and cosmetics. */
function parseBase(
  raw: Record<string, unknown>,
  count: (n: unknown) => number,
  record: (r: unknown) => Record<string, number>,
): Pick<
  CampaignState,
  | 'money'
  | 'earned'
  | 'rangeBest'
  | 'garden'
  | 'buildings'
  | 'owned'
  | 'looks'
  | 'homecoming'
  | 'sites'
  | 'supplies'
  | 'packed'
  | 'layout'
  | 'photos'
> {
  const strings = (list: unknown) =>
    Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  if (raw.buildings === undefined) {
    // From before the home base: a grant for the parts already home, as the Kiln's stock was
    // grown under the old, stronger rules.
    const others =
      typeof raw.others === 'object' && raw.others !== null
        ? Object.values(raw.others as Record<string, { parts?: unknown }>).reduce(
            (sum, other) => sum + Object.keys(record(other?.parts)).length,
            0,
          )
        : 0;
    const parts = Object.keys(record(raw.parts)).length + others;
    const started = count(raw.day) > 0;
    const grant = started ? OLD_STORY_GRANT.base + OLD_STORY_GRANT.perPart * parts : 0;
    return {
      money: grant,
      earned: grant,
      rangeBest: 0,
      garden: [],
      buildings: {},
      owned: [],
      looks: {},
      homecoming: null,
      sites: {},
      supplies: {},
      packed: [],
    };
  }
  const buildings: Buildings = {};
  for (const [id, level] of Object.entries(record(raw.buildings))) {
    if (id in BUILDINGS)
      buildings[id as BuildingId] = Math.min(
        count(level),
        BUILDINGS[id as BuildingId].levels.length,
      );
  }
  const owned = strings(raw.owned).filter((id) => priceOf(id) !== null);
  const looksRaw =
    typeof raw.looks === 'object' && raw.looks !== null
      ? (raw.looks as Record<string, unknown>)
      : {};
  const looks: Partial<Record<CosmeticSlot, string>> = {};
  for (const slot of ['kiln', 'home', 'sprout'] as const) {
    const id = looksRaw[slot];
    if (typeof id === 'string' && owned.includes(id)) looks[slot] = id;
  }
  return {
    money: count(raw.money),
    earned: count(raw.earned),
    rangeBest: count(raw.rangeBest),
    garden: parseGarden(raw.garden),
    buildings,
    owned,
    looks,
    homecoming: parseHomecoming(raw.homecoming, count),
    sites: Object.fromEntries(
      Object.entries(record(raw.sites)).filter(
        ([id, level]) =>
          id in BUILDINGS && level >= 1 && level <= BUILDINGS[id as BuildingId].levels.length,
      ),
    ) as Buildings,
    supplies: Object.fromEntries(
      Object.entries(record(raw.supplies))
        .filter(([id]) => (SUPPLY_IDS as readonly string[]).includes(id))
        .map(([id, n]) => [id, Math.min(count(n), SUPPLIES[id as SupplyId].max)]),
    ) as Partial<Record<SupplyId, number>>,
    packed: (Array.isArray(raw.packed) ? raw.packed : []).filter(
      (id): id is SupplyId =>
        typeof id === 'string' && (SUPPLY_IDS as readonly string[]).includes(id),
    ),
    ...(raw.dusk === true ? { dusk: true } : {}),
    ...(typeof raw.lastDusk === 'number' ? { lastDusk: count(raw.lastDusk) } : {}),
    ...(typeof raw.twist === 'string' && sectionById(raw.twist) ? { twist: raw.twist } : {}),
    ...parseLayout(raw.layout),
    ...parsePlaced(raw.placed),
    ...withPhotos(readPhotos(raw.photos)),
  };
}

/** Photos kept on a story, left out altogether while there are none. */
function withPhotos(photos: Record<string, string[]>): Pick<CampaignState, 'photos'> {
  return Object.keys(photos).length > 0 ? { photos } : {};
}

/** A stored layout, kept only if every building has a plot of its own. */
function parseLayout(value: unknown): Pick<CampaignState, 'layout'> {
  if (typeof value !== 'object' || value === null) return {};
  const layout: Partial<Record<BuildingId, BuildingId>> = {};
  for (const [id, plot] of Object.entries(value as Record<string, unknown>)) {
    if (id in BUILDINGS && typeof plot === 'string' && plot in BUILDINGS && plot !== id)
      layout[id as BuildingId] = plot as BuildingId;
  }
  const plots = (Object.keys(BUILDINGS) as BuildingId[]).map((id) => layout[id] ?? id);
  return new Set(plots).size === plots.length && Object.keys(layout).length > 0 ? { layout } : {};
}

/** Stored placements, each kept only if it is a sound spot on the grounds' grid. */
function parsePlaced(value: unknown): Pick<CampaignState, 'placed'> {
  if (typeof value !== 'object' || value === null) return {};
  const placed: Partial<Record<BuildingId, Placement>> = {};
  for (const [id, at] of Object.entries(value as Record<string, unknown>)) {
    if (!(id in BUILDINGS) || typeof at !== 'object' || at === null) continue;
    const { x, z, turn } = at as Record<string, unknown>;
    if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x + z)) continue;
    if (Math.abs(x) > 70 || Math.abs(z) > 60) continue;
    const quarter = turn === 1 || turn === 2 || turn === 3 ? turn : 0;
    placed[id as BuildingId] = { x, z, turn: quarter };
  }
  return Object.keys(placed).length > 0 ? { placed } : {};
}

/** A building set down by hand. Free: the builders like the exercise. Checked by the caller. */
export function placeBuilding(state: CampaignState, id: BuildingId, at: Placement): CampaignState {
  return { ...state, placed: { ...state.placed, [id]: { x: at.x, z: at.z, turn: at.turn } } };
}

/** The plot a building stands on: its own, or the one it was moved to. */
export function plotKeyOf(state: Pick<CampaignState, 'layout'>, id: BuildingId): BuildingId {
  return state.layout?.[id] ?? id;
}

/** Two buildings trade plots. Free: the builders like the exercise. */
export function swapPlots(state: CampaignState, a: BuildingId, b: BuildingId): CampaignState {
  if (a === b) return state;
  const moved: Partial<Record<BuildingId, BuildingId>> = {
    ...state.layout,
    [a]: plotKeyOf(state, b),
    [b]: plotKeyOf(state, a),
  };
  const layout = Object.fromEntries(
    Object.entries(moved).filter(([id, plot]) => id !== plot),
  ) as Partial<Record<BuildingId, BuildingId>>;
  const { layout: _old, ...rest } = state;
  void _old;
  return Object.keys(layout).length === 0 ? rest : { ...rest, layout };
}

/** Reads a stored homecoming, or null. */
function parseHomecoming(value: unknown, count: (n: unknown) => number): Homecoming | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const strings = (list: unknown) =>
    Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  const sprouts = (
    typeof raw.sprouts === 'object' && raw.sprouts !== null ? raw.sprouts : {}
  ) as Record<string, unknown>;
  return {
    day: count(raw.day),
    parts: strings(raw.parts),
    relics: Array.isArray(raw.relics)
      ? raw.relics
          .filter(
            (r): r is { level: string; id: string } =>
              typeof r === 'object' &&
              r !== null &&
              typeof (r as Record<string, unknown>).level === 'string' &&
              typeof (r as Record<string, unknown>).id === 'string',
          )
          .map((r) => ({ level: r.level, id: r.id }))
      : [],
    sprouts: Object.fromEntries(SPROUT_KINDS.map((kind) => [kind, count(sprouts[kind])])) as Record<
      SproutKind,
      number
    >,
    coins: count(raw.coins),
    ...(Array.isArray(raw.found)
      ? { found: CASTAWAY_IDS.filter((id) => (raw.found as unknown[]).includes(id)) }
      : {}),
    built: (Array.isArray(raw.built) ? raw.built : [])
      .filter(
        (b): b is { id: BuildingId; level: number } =>
          typeof b === 'object' && b !== null && String((b as { id?: unknown }).id) in BUILDINGS,
      )
      .map((b) => ({ id: b.id, level: count(b.level) })),
  };
}
