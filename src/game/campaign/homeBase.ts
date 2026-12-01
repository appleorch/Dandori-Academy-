import { WORKER } from '../core/config';
import type { SproutBoost } from '../simulation/Simulation';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';

/**
 * The story's home base: the grounds round the Kiln and the Great Clock, visited between days
 * with no clock running. Money from the day's finds pays for buildings, and the buildings are how
 * the expedition grows: a bigger field, Sproutlings raised, rested and fed overnight, training
 * that brings every kind up to its full strength (and a little past it, no more), and a new kind.
 * A new story starts weak on purpose. Plain data and pure functions; the UI is HomeBase.tsx.
 */

export type BuildingId =
  | 'bunkhouse'
  | 'nursery'
  | 'restWard'
  | 'nectarGarden'
  | 'drillYard'
  | 'sparringRing'
  | 'carryYard'
  | 'emberHall'
  | 'dewHall'
  | 'stoneHall'
  | 'sparkHall'
  | 'thornHall'
  | 'thornKiln'
  | 'tradingPost'
  | 'shipHold';

export interface BuildingLevel {
  /** Money it costs. */
  cost: number;
  /** Great Clock parts home, anywhere, before it can be built. */
  parts?: number;
}

export interface BuildingSpec {
  name: string;
  /** What it is for, in a line. */
  text: string;
  levels: readonly BuildingLevel[];
  /** What it does at a level (1 and up), in a few words. */
  effect: (level: number) => string;
  /** A kind the Warden must already have. */
  needsKind?: SproutKind;
  /** Another building it needs first. */
  needs?: BuildingId;
}

/** How many Sproutlings the field holds, by Bunkhouse level: 40 at first, 100 at last. */
export const FIELD_LIMITS = [40, 55, 70, 85, WORKER.maxOnField] as const;
/** Sproutlings raised in the Nursery each night, by level. */
export const NURSERY = [0, 1, 2, 4] as const;
/** Share of the day's lost and left behind that the Rest Ward brings round overnight, by level. */
export const REST_WARD = [0, 0.2, 0.35, 0.5] as const;
/** Sproutlings fed in the Nectar Garden each night (each grows a day), by level. */
export const NECTAR_GARDEN = [0, 5, 12, 25] as const;
/**
 * Training, by level: a new story's Sproutlings walk, strike and carry at 82% of the full
 * strength they have in every other mode, and the yards bring them up to it.
 */
export const TRAINING = [0.82, 0.88, 0.94, 1] as const;
/** A kind's own hall, by level: at most 8% past full strength, for that kind alone. */
export const HALLS = [1, 1.04, 1.08] as const;
/** Thornlings the Thornling Kiln brings with it when built. */
export const THORN_KILN_GIFT = 5;

const percent = (n: number) => `${Math.round(n * 100)}%`;
const hall = (kind: string): Pick<BuildingSpec, 'effect' | 'levels'> => ({
  levels: [{ cost: 1200 }, { cost: 3200, parts: 16 }],
  effect: (level) => `${kind} walk, strike and carry at ${percent(HALLS[level])} of their training`,
});

export const BUILDINGS: Record<BuildingId, BuildingSpec> = {
  bunkhouse: {
    name: 'Bunkhouse',
    text: 'Bunks for a bigger squad: more Sproutlings out on the field at once.',
    levels: [
      { cost: 400 },
      { cost: 1400, parts: 4 },
      { cost: 3000, parts: 10 },
      { cost: 5200, parts: 18 },
    ],
    effect: (level) => `The field holds ${FIELD_LIMITS[level]} Sproutlings`,
  },
  nursery: {
    name: 'Nursery',
    text: 'Seedbeds by the Kiln: a few new Sproutlings come up every night, of whichever kind is fewest.',
    levels: [{ cost: 600 }, { cost: 1800, parts: 6 }, { cost: 4200, parts: 14 }],
    effect: (level) =>
      `${NURSERY[level]} new ${NURSERY[level] === 1 ? 'Sproutling' : 'Sproutlings'} each night`,
  },
  restWard: {
    name: 'Rest Ward',
    text: 'Soft moss and quiet: some of those lost or left out come wandering home overnight.',
    levels: [
      { cost: 900, parts: 2 },
      { cost: 2400, parts: 8 },
      { cost: 4800, parts: 16 },
    ],
    effect: (level) => `${percent(REST_WARD[level])} of the day’s losses come home`,
  },
  nectarGarden: {
    name: 'Nectar Garden',
    text: 'Feeding troughs of nectar: Sproutlings grow faster towards bud and bloom.',
    levels: [{ cost: 500 }, { cost: 1500, parts: 5 }, { cost: 3400, parts: 12 }],
    effect: (level) => `${NECTAR_GARDEN[level]} of the least grown fed each night`,
  },
  drillYard: {
    name: 'Drill Yard',
    text: 'Marching practice: every kind walks faster.',
    levels: [{ cost: 500 }, { cost: 1500, parts: 6 }, { cost: 3200, parts: 14 }],
    effect: (level) => `Walking at ${percent(TRAINING[level])}`,
  },
  sparringRing: {
    name: 'Sparring Ring',
    text: 'Straw beasts to practise on: every kind strikes harder.',
    levels: [{ cost: 500 }, { cost: 1500, parts: 6 }, { cost: 3200, parts: 14 }],
    effect: (level) => `Striking at ${percent(TRAINING[level])}`,
  },
  carryYard: {
    name: 'Carrying Yard',
    text: 'Sacks of sand and a long track: every crew carries faster.',
    levels: [{ cost: 500 }, { cost: 1500, parts: 6 }, { cost: 3200, parts: 14 }],
    effect: (level) => `Carrying at ${percent(TRAINING[level])}`,
  },
  emberHall: {
    name: 'Ember Hall',
    text: 'A warm hall for Emberlings alone.',
    needsKind: 'ember',
    ...hall('Emberlings'),
  },
  dewHall: {
    name: 'Dew Hall',
    text: 'A cool, damp hall for Dewlings alone.',
    needsKind: 'dew',
    ...hall('Dewlings'),
  },
  stoneHall: {
    name: 'Stone Hall',
    text: 'A solid hall for Stonelings alone.',
    needsKind: 'stone',
    ...hall('Stonelings'),
  },
  sparkHall: {
    name: 'Spark Hall',
    text: 'A crackling hall for Sparklings alone.',
    needsKind: 'spark',
    ...hall('Sparklings'),
  },
  thornHall: {
    name: 'Thorn Hall',
    text: 'A bramble hall for Thornlings alone.',
    needsKind: 'thorn',
    ...hall('Thornlings'),
  },
  thornKiln: {
    name: 'Thornling Kiln',
    text: 'A kiln of green clay that grows a new kind: Thornlings, who tear through bramble and poison whatever bites them.',
    levels: [{ cost: 2600, parts: 10 }],
    effect: () =>
      `Thornlings: ${THORN_KILN_GIFT} to begin with, and more from Thornling seed pods and the Nursery`,
  },
  tradingPost: {
    name: 'Trading Post',
    text: 'Sprays and supplies for the day, and things to wear and paint.',
    levels: [{ cost: 300 }],
    effect: () => 'Sells sprays, supplies and cosmetics',
  },
  shipHold: {
    name: 'Ship’s Hold',
    text: 'Racks and lockers below the ship’s deck: room to pack more supplies for a day.',
    levels: [
      { cost: 700, parts: 3 },
      { cost: 2200, parts: 12 },
    ],
    effect: (level) => `${holdSlots({ shipHold: level })} supplies packed each day`,
  },
};

/** The order buildings are shown in, and their places on the grounds. */
export const BUILDING_ORDER: readonly BuildingId[] = [
  'bunkhouse',
  'tradingPost',
  'nursery',
  'nectarGarden',
  'restWard',
  'drillYard',
  'sparringRing',
  'carryYard',
  'thornKiln',
  'emberHall',
  'dewHall',
  'stoneHall',
  'sparkHall',
  'thornHall',
  'shipHold',
];

/** Each kind's own hall. */
export const KIND_HALLS: Record<SproutKind, BuildingId> = {
  ember: 'emberHall',
  dew: 'dewHall',
  stone: 'stoneHall',
  spark: 'sparkHall',
  thorn: 'thornHall',
};

export type Buildings = Partial<Record<BuildingId, number>>;

export const levelOf = (buildings: Buildings, id: BuildingId): number => buildings[id] ?? 0;

/** How many Sproutlings the field holds with these buildings. */
export function fieldLimitFor(buildings: Buildings): number {
  return FIELD_LIMITS[Math.min(FIELD_LIMITS.length - 1, levelOf(buildings, 'bunkhouse'))];
}

/** How each kind walks, strikes and carries with these buildings. */
export function boostFor(buildings: Buildings): SproutBoost {
  const each = (yard: BuildingId) =>
    Object.fromEntries(
      SPROUT_KINDS.map((kind) => [
        kind,
        TRAINING[levelOf(buildings, yard)] * HALLS[levelOf(buildings, KIND_HALLS[kind])],
      ]),
    ) as Record<SproutKind, number>;
  return { speed: each('drillYard'), attack: each('sparringRing'), carry: each('carryYard') };
}

/** What the Warden has, for whether something can be built. */
export interface BaseStanding {
  money: number;
  buildings: Buildings;
  partsHome: number;
  kinds: ReadonlySet<SproutKind>;
  /** Building sites paid for and being built while the Warden is out: the level each will be. */
  sites?: Buildings;
}

/** Why the next level of a building cannot be had yet, or null if it can. */
export function cannotBuild(standing: BaseStanding, id: BuildingId): string | null {
  const spec = BUILDINGS[id];
  const level = levelOf(standing.buildings, id);
  const next = spec.levels[level];
  if (!next) return 'Built as far as it goes';
  if ((standing.sites?.[id] ?? 0) > level) return 'Being built: ready when you come home';
  if (spec.needs && levelOf(standing.buildings, spec.needs) === 0)
    return `Needs the ${BUILDINGS[spec.needs].name} first`;
  if (spec.needsKind && !standing.kinds.has(spec.needsKind)) return 'Needs that kind in the squad';
  if ((next.parts ?? 0) > standing.partsHome)
    return `Needs ${next.parts} Clock parts home (${standing.partsHome} so far)`;
  if (next.cost > standing.money) return `Needs ${next.cost} coins`;
  return null;
}

/** The sprays the Trading Post sells, and their prices. */
export const SPRAY_PRICES = { emberbrew: 260, stillwater: 260 } as const;

/** One cosmetic in the Trading Post: something to wear or paint. Only for looks. */
export interface Cosmetic {
  id: string;
  slot: CosmeticSlot;
  name: string;
  price: number;
  /** The main colour, and a second for trim. */
  colour: string;
  trim: string;
}

export type CosmeticSlot = 'kiln' | 'home' | 'sprout';

export const COSMETICS: readonly Cosmetic[] = [
  {
    id: 'kiln-ash',
    slot: 'kiln',
    name: 'Ash-glazed Kiln',
    price: 400,
    colour: '#6f6a66',
    trim: '#ff9a3a',
  },
  {
    id: 'kiln-moss',
    slot: 'kiln',
    name: 'Moss-glazed Kiln',
    price: 400,
    colour: '#5f7f4a',
    trim: '#c8ff7a',
  },
  {
    id: 'kiln-sky',
    slot: 'kiln',
    name: 'Sky-glazed Kiln',
    price: 600,
    colour: '#6a8ab8',
    trim: '#9ae0ff',
  },
  {
    id: 'kiln-gold',
    slot: 'kiln',
    name: 'Gilded Kiln',
    price: 1500,
    colour: '#c9a040',
    trim: '#fff1a8',
  },
  {
    id: 'kiln-night',
    slot: 'kiln',
    name: 'Midnight Kiln',
    price: 900,
    colour: '#2e2a48',
    trim: '#b38cff',
  },
  {
    id: 'home-red',
    slot: 'home',
    name: 'Red roofs',
    price: 250,
    colour: '#b8432f',
    trim: '#f2d6a8',
  },
  {
    id: 'home-blue',
    slot: 'home',
    name: 'Blue roofs',
    price: 250,
    colour: '#3f6aa8',
    trim: '#e6eef8',
  },
  {
    id: 'home-green',
    slot: 'home',
    name: 'Green roofs',
    price: 250,
    colour: '#4f8a46',
    trim: '#f0e6c8',
  },
  {
    id: 'home-thatch',
    slot: 'home',
    name: 'Thatched roofs',
    price: 500,
    colour: '#c99a52',
    trim: '#7a5232',
  },
  {
    id: 'home-slate',
    slot: 'home',
    name: 'Slate roofs',
    price: 700,
    colour: '#4a4f5a',
    trim: '#c8ccd4',
  },
  {
    id: 'sprout-red',
    slot: 'sprout',
    name: 'Red scarves',
    price: 350,
    colour: '#d23a2a',
    trim: '#ffd0c0',
  },
  {
    id: 'sprout-blue',
    slot: 'sprout',
    name: 'Blue scarves',
    price: 350,
    colour: '#2f6ad0',
    trim: '#cfe0ff',
  },
  {
    id: 'sprout-gold',
    slot: 'sprout',
    name: 'Gold scarves',
    price: 800,
    colour: '#e0b030',
    trim: '#fff4c0',
  },
  {
    id: 'sprout-stripe',
    slot: 'sprout',
    name: 'Striped scarves',
    price: 600,
    colour: '#f2f2f2',
    trim: '#d23a2a',
  },
  {
    id: 'sprout-leaf',
    slot: 'sprout',
    name: 'Leaf scarves',
    price: 450,
    colour: '#5aa846',
    trim: '#d8ffb0',
  },
];

export const cosmeticById = (id: string | null | undefined): Cosmetic | undefined =>
  COSMETICS.find((c) => c.id === id);

/** Warden outfits sold at the story's Trading Post. */
export const SHOP_OUTFITS: readonly {
  id: string;
  name: string;
  price: number;
  suit: string;
  trim: string;
  hat: string;
  lamp: string;
  hatStyle?: 'brim' | 'top' | 'cap' | 'crown' | 'beret' | 'hood';
  cape?: string;
}[] = [
  {
    id: 'shop-gardener',
    name: 'Gardener',
    price: 500,
    suit: '#5a7a3a',
    trim: '#e8d8a0',
    hat: '#c9a060',
    lamp: '#ffe08a',
    hatStyle: 'brim',
  },
  {
    id: 'shop-beekeeper',
    name: 'Beekeeper',
    price: 700,
    suit: '#f0e4c0',
    trim: '#2a2a2a',
    hat: '#f8f0d8',
    lamp: '#ffd23a',
    hatStyle: 'hood',
  },
  {
    id: 'shop-admiral',
    name: 'Admiral',
    price: 1200,
    suit: '#1f2f5a',
    trim: '#e0b030',
    hat: '#1f2f5a',
    lamp: '#ffe8a0',
    hatStyle: 'crown',
    cape: '#a02a2a',
  },
  {
    id: 'shop-ranger',
    name: 'Ranger',
    price: 900,
    suit: '#3a4a2a',
    trim: '#a07a3a',
    hat: '#4a5a32',
    lamp: '#d8ff9a',
    hatStyle: 'cap',
    cape: '#2a3a20',
  },
  {
    id: 'shop-baker',
    name: 'Baker',
    price: 600,
    suit: '#f8f4ec',
    trim: '#d8a060',
    hat: '#ffffff',
    lamp: '#ffd0a0',
    hatStyle: 'top',
  },
  {
    id: 'shop-nightwatch',
    name: 'Nightwatch',
    price: 1500,
    suit: '#1a1a2a',
    trim: '#8a8aff',
    hat: '#2a2a3a',
    lamp: '#b0c0ff',
    hatStyle: 'beret',
    cape: '#2a2a50',
  },
];

/**
 * Supplies: one-day things bought at the Trading Post and packed in the ship's hold before a day.
 * Each is used up on the day it is packed. They help a day along but never replace finding
 * things: few can be kept, one of each a day, and the hold has room for only a few.
 */
export type SupplyId = 'lanternOil' | 'nectarFlask' | 'surveyMap' | 'seedPouch';

export interface SupplySpec {
  name: string;
  text: string;
  price: number;
  /** The most that can be kept at once. */
  max: number;
}

/** Seconds of daylight a Lantern Oil adds. */
export const LANTERN_SECONDS = 90;
/** Sproutlings a Seed Pouch brings, of the kind there are fewest of. */
export const SEED_POUCH = 6;
/** Growth a Nectar Flask brings every Sproutling up to, at least: a bud. */
export { BUD_DAYS as NECTAR_GROWTH } from '../workers/sprouts';

export const SUPPLY_IDS: readonly SupplyId[] = [
  'lanternOil',
  'nectarFlask',
  'surveyMap',
  'seedPouch',
];

export const SUPPLIES: Record<SupplyId, SupplySpec> = {
  lanternOil: {
    name: 'Lantern Oil',
    text: `A longer day: sunset comes ${LANTERN_SECONDS} seconds later.`,
    price: 350,
    max: 3,
  },
  nectarFlask: {
    name: 'Nectar Flask',
    text: 'Every Sproutling in the Kiln starts the day at least a bud.',
    price: 500,
    max: 2,
  },
  surveyMap: {
    name: 'Survey Map',
    text: 'Marks the ground round the nearest find not yet seen in the section you set off for.',
    price: 300,
    max: 3,
  },
  seedPouch: {
    name: 'Seed Pouch',
    text: `${SEED_POUCH} new Sproutlings of the kind there are fewest of, planted before the day.`,
    price: 650,
    max: 2,
  },
};

/** How many supplies can be packed for a day, by the Ship’s Hold's level. */
export function holdSlots(buildings: Buildings): number {
  return 1 + levelOf(buildings, 'shipHold');
}
