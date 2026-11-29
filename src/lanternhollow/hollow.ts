/**
 * Lantern Hollow: a little game found by catching the moth at the Story's camp three times.
 *
 * Wick keeps a hollow under the roots where lost Glimmers (small wisps of light) shelter from the
 * Gloom. At home Wick feeds them, keeps their spirits up with a Lantern Song each evening, and
 * builds them beds, gardens and lanterns; out in the Gloomwood Wick swings a lantern at the shades
 * that crowd the dark, gathers moss and mushrooms, and frees Glimmers caught in Gloom-cages. A
 * Glimmer left hungry or glum drifts away in the night. Glow, the warmth the flock gives off,
 * buys a wider lantern and more hearts.
 *
 * Everything here is plain data and pure steps, so it is tested without a screen.
 */

export type Trait = 'cheerful' | 'hungry' | 'sleepy' | 'bright';

export interface Glimmer {
  id: number;
  name: string;
  /** Hue of its light, 0 to 360. */
  hue: number;
  trait: Trait;
  /** 0 (starving) to 100 (full). */
  hunger: number;
  /** 0 (forlorn) to 100 (glowing). */
  cheer: number;
}

export interface Hollow {
  v: 1;
  day: number;
  glow: number;
  /** Mushrooms, to feed the flock. */
  food: number;
  /** Moss, to build with. */
  moss: number;
  flock: Glimmer[];
  built: { beds: number; gardens: number; lanterns: number };
  /** Lantern reach (how far a swing carries) and hearts (how many hits Wick can take). */
  upgrades: { reach: number; hearts: number };
  /** Whether tonight's Lantern Song has been sung. */
  sung: boolean;
  /** Runs into the Gloomwood made, and won (all five rooms). */
  runs: number;
  won: number;
  /** What happened lately, newest first, for the hollow's notice board. */
  log: string[];
  nextId: number;
}

const NAMES = [
  'Pip',
  'Ember',
  'Tansy',
  'Flick',
  'Moth',
  'Bramble',
  'Sorrel',
  'Wisp',
  'Fennel',
  'Nib',
  'Clover',
  'Glint',
  'Hazel',
  'Puck',
  'Rue',
  'Sprig',
  'Tallow',
  'Umber',
  'Vetch',
  'Yarrow',
];
const TRAITS: readonly Trait[] = ['cheerful', 'hungry', 'sleepy', 'bright'];

/** What each trait does, for the flock list. */
export const TRAIT_NOTES: Record<Trait, string> = {
  cheerful: 'Glum more slowly.',
  hungry: 'Gets hungry twice as fast.',
  sleepy: 'Glum without a bed of its own.',
  bright: 'Gives off twice the glow.',
};

export const COSTS = {
  bed: { moss: 4 },
  garden: { moss: 7 },
  lantern: { moss: 5, glow: 4 },
  reach: { glow: 10 },
  hearts: { glow: 12 },
} as const;

/** How much a meal fills, and how much a song cheers. */
const MEAL = 45;
const SONG = 30;

/** A new hollow: Wick and the first two Glimmers, a little food and moss. */
export function newHollow(seed = 1): Hollow {
  const hollow: Hollow = {
    v: 1,
    day: 1,
    glow: 0,
    food: 4,
    moss: 6,
    flock: [],
    built: { beds: 0, gardens: 0, lanterns: 0 },
    upgrades: { reach: 0, hearts: 0 },
    sung: false,
    runs: 0,
    won: 0,
    log: ['Two Glimmers have followed your lantern home.'],
    nextId: 1,
  };
  return welcome(welcome(hollow, seed), seed + 7);
}

/** A newly freed Glimmer joins the flock. */
export function welcome(hollow: Hollow, seed: number): Hollow {
  const n = hollow.nextId;
  const glimmer: Glimmer = {
    id: n,
    name: NAMES[(seed * 7 + n * 3) % NAMES.length],
    hue: (seed * 47 + n * 83) % 360,
    trait: TRAITS[(seed * 5 + n * 3) % TRAITS.length],
    hunger: 70,
    cheer: 70,
  };
  return { ...hollow, flock: [...hollow.flock, glimmer], nextId: n + 1 };
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** Feeds every Glimmer that is not full, one mushroom each, while mushrooms last. */
export function feed(hollow: Hollow): Hollow {
  let food = hollow.food;
  const flock = [...hollow.flock]
    .sort((a, b) => a.hunger - b.hunger)
    .map((g) => {
      if (food <= 0 || g.hunger >= 90) return g;
      food--;
      return { ...g, hunger: clamp(g.hunger + MEAL) };
    });
  // Keep the flock in the order it joined.
  flock.sort((a, b) => a.id - b.id);
  return { ...hollow, food, flock };
}

/** The evening's Lantern Song: once a night, every Glimmer cheers up and gives off glow. */
export function sing(hollow: Hollow): Hollow {
  if (hollow.sung) return hollow;
  const glow = hollow.flock.reduce((sum, g) => sum + (g.trait === 'bright' ? 2 : 1), 0);
  return {
    ...hollow,
    sung: true,
    glow: hollow.glow + glow,
    flock: hollow.flock.map((g) => ({ ...g, cheer: clamp(g.cheer + SONG) })),
    log: [`The flock sang along: ${glow} glow.`, ...hollow.log].slice(0, 8),
  };
}

export type Build = 'bed' | 'garden' | 'lantern';
export type Upgrade = 'reach' | 'hearts';

/** Whether the hollow can afford something. */
export function affords(hollow: Hollow, what: Build | Upgrade): boolean {
  const cost = COSTS[what] as { moss?: number; glow?: number };
  return hollow.moss >= (cost.moss ?? 0) && hollow.glow >= (cost.glow ?? 0);
}

function pay(hollow: Hollow, what: Build | Upgrade): Hollow {
  const cost = COSTS[what] as { moss?: number; glow?: number };
  return { ...hollow, moss: hollow.moss - (cost.moss ?? 0), glow: hollow.glow - (cost.glow ?? 0) };
}

export function build(hollow: Hollow, what: Build): Hollow {
  if (!affords(hollow, what)) return hollow;
  const paid = pay(hollow, what);
  const key = what === 'bed' ? 'beds' : what === 'garden' ? 'gardens' : 'lanterns';
  return { ...paid, built: { ...paid.built, [key]: paid.built[key] + 1 } };
}

export function upgrade(hollow: Hollow, what: Upgrade): Hollow {
  if (!affords(hollow, what)) return hollow;
  const paid = pay(hollow, what);
  return { ...paid, upgrades: { ...paid.upgrades, [what]: paid.upgrades[what] + 1 } };
}

/**
 * The night: every Glimmer gets hungrier and glummer (beds, traits and lanterns soften it),
 * gardens grow mushrooms, lanterns give off glow, and any Glimmer starving or forlorn drifts
 * away. Returns the new morning.
 */
export function rest(hollow: Hollow): Hollow {
  const log: string[] = [];
  let beds = hollow.built.beds;
  const kept: Glimmer[] = [];
  for (const g of hollow.flock) {
    const bed = beds > 0;
    if (bed) beds--;
    const hunger = clamp(g.hunger - (g.trait === 'hungry' ? 40 : 20));
    let glum = g.trait === 'cheerful' ? 8 : 15;
    if (!bed) glum += g.trait === 'sleepy' ? 20 : 8;
    glum = Math.max(0, glum - hollow.built.lanterns * 2);
    const cheer = clamp(g.cheer - glum);
    if (hunger === 0 || cheer === 0) {
      log.push(`${g.name} drifted away in the night, ${hunger === 0 ? 'hungry' : 'forlorn'}.`);
      continue;
    }
    kept.push({ ...g, hunger, cheer });
  }
  const grown = hollow.built.gardens * 2;
  const glow = hollow.built.lanterns * 2;
  if (grown > 0) log.push(`The gardens grew ${grown} mushrooms.`);
  return {
    ...hollow,
    day: hollow.day + 1,
    food: hollow.food + grown,
    glow: hollow.glow + glow,
    flock: kept,
    sung: false,
    log: [...log, ...hollow.log].slice(0, 8),
  };
}

/** What a run into the Gloomwood brought home. */
export interface Haul {
  food: number;
  moss: number;
  /** Glimmers freed from Gloom-cages. */
  freed: number;
  /** All five rooms cleared. */
  cleared: boolean;
}

/** Brings a run's haul home: half of it if Wick fell in the dark. */
export function homecoming(hollow: Hollow, haul: Haul, fell: boolean, seed: number): Hollow {
  const keep = (n: number) => (fell ? Math.floor(n / 2) : n);
  let next: Hollow = {
    ...hollow,
    food: hollow.food + keep(haul.food),
    moss: hollow.moss + keep(haul.moss),
    runs: hollow.runs + 1,
    won: hollow.won + (haul.cleared ? 1 : 0),
  };
  const freed = fell ? 0 : haul.freed;
  for (let i = 0; i < freed; i++) next = welcome(next, seed + i * 13);
  const line = fell
    ? `Wick fell in the Gloomwood and limped home with half the haul.`
    : `Back from the Gloomwood: ${haul.food} mushrooms, ${haul.moss} moss${freed ? `, and ${freed === 1 ? 'a Glimmer' : `${freed} Glimmers`} freed` : ''}.`;
  return { ...next, log: [line, ...next.log].slice(0, 8) };
}

/** Reads a stored hollow, or null if missing or malformed. */
export function parseHollow(value: unknown): Hollow | null {
  if (typeof value !== 'object' || value === null) return null;
  const h = value as Partial<Hollow>;
  if (h.v !== 1 || typeof h.day !== 'number' || !Array.isArray(h.flock)) return null;
  return h as Hollow;
}
