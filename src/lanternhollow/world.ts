/**
 * Lantern Hollow's home: a hollow under the roots where Wick keeps a flock of Glimmers, lived in
 * from moment to moment. Glimmers have needs (fed, cheered) and jobs (foraging moss at moss beds,
 * tending gardens, keeping lanterns lit); they eat at the pot when hungry, sleep in beds at night,
 * and drift away if left starving or forlorn too long. Their lantern-keeping fills the Shrine with
 * glow, which Wick gathers to grow the Shrine; each new tier of the Shrine offers a choice of two
 * doctrines. Rites spend glow and mushrooms for the whole flock's good.
 *
 * Plain data and pure steps: every rule is tested without a screen.
 */

export const HOME_W = 32;
export const HOME_H = 20;
/** Seconds in a day, and when night falls. */
export const DAY = 150;
export const NIGHT = 112;

export type Trait = 'cheerful' | 'hungry' | 'sleepy' | 'bright' | 'diligent' | 'frail';
export type Job = 'idle' | 'forage' | 'tend' | 'light';
export type StructureKind = 'shrine' | 'bed' | 'garden' | 'pot' | 'mossbed' | 'lantern';
export type Doing = 'wander' | 'walk' | 'work' | 'eat' | 'sleep';

export interface Structure {
  id: number;
  kind: StructureKind;
  x: number;
  y: number;
}

export interface Glimmer {
  id: number;
  name: string;
  hue: number;
  trait: Trait;
  /** 0 starving to 100 full. */
  hunger: number;
  /** 0 forlorn to 100 glowing. */
  cheer: number;
  level: number;
  xp: number;
  job: Job;
  x: number;
  y: number;
  doing: Doing;
  /** Where it is going, and what it does there. */
  target: number | null;
  tx: number;
  ty: number;
  timer: number;
  /** Seconds spent starving or forlorn: too long and it leaves. */
  suffering: number;
  /** The day it was last blessed. */
  blessed: number;
}

export type Doctrine =
  | 'sharedTable'
  | 'tirelessHands'
  | 'brightHearts'
  | 'hardyFolk'
  | 'pilgrim'
  | 'keenLantern'
  | 'harvestMoon'
  | 'lightBearers';

/** The doctrines offered at each tier of the Shrine, two at a time; one is chosen for good. */
export const DOCTRINES: readonly (readonly [Doctrine, Doctrine])[] = [
  ['sharedTable', 'tirelessHands'],
  ['brightHearts', 'hardyFolk'],
  ['pilgrim', 'keenLantern'],
  ['harvestMoon', 'lightBearers'],
];

export const DOCTRINE_TEXT: Record<Doctrine, { name: string; text: string }> = {
  sharedTable: { name: 'Shared Table', text: 'A meal at the pot fills twice as much.' },
  tirelessHands: { name: 'Tireless Hands', text: 'Every job is done a third faster.' },
  brightHearts: { name: 'Bright Hearts', text: 'Lanterns gather half as much glow again.' },
  hardyFolk: { name: 'Hardy Folk', text: 'Hunger and gloom creep in a third more slowly.' },
  pilgrim: { name: 'Pilgrim’s Blessing', text: 'Set out into the Gloomwood with a heart more.' },
  keenLantern: { name: 'Keen Lantern', text: 'Wick’s weapons strike a quarter harder.' },
  harvestMoon: { name: 'Harvest Moon', text: 'Gardens grow twice the mushrooms.' },
  lightBearers: { name: 'Light-Bearers', text: 'Every run begins with a boon already chosen.' },
};

/** Glow gathered in all that each tier of the Shrine needs. */
export const SHRINE_TIERS = [0, 25, 80, 180, 360];

export const BUILD_COSTS: Record<
  Exclude<StructureKind, 'shrine'>,
  { moss: number; food?: number }
> = {
  bed: { moss: 3 },
  garden: { moss: 6 },
  pot: { moss: 5 },
  mossbed: { moss: 4 },
  lantern: { moss: 6 },
};

export type Rite = 'feast' | 'vigil' | 'bonfire';
export const RITES: Record<Rite, { name: string; text: string; glow: number; food: number }> = {
  feast: { name: 'Feast', text: 'Everyone eats their fill.', glow: 0, food: 8 },
  vigil: { name: 'Lantern Vigil', text: 'Everyone’s spirits lift.', glow: 10, food: 0 },
  bonfire: {
    name: 'Bonfire of Tales',
    text: 'Everyone learns something: a level’s worth.',
    glow: 25,
    food: 0,
  },
};

export interface World {
  v: 2;
  day: number;
  clock: number;
  /** Glow waiting at the Shrine, and gathered (to spend). */
  shrineGlow: number;
  glow: number;
  glowEarned: number;
  food: number;
  moss: number;
  flock: Glimmer[];
  structures: Structure[];
  doctrines: Doctrine[];
  /** The day each rite was last held. */
  rites: Partial<Record<Rite, number>>;
  /** Regions of the Gloomwood opened (1 to 4), and bosses beaten. */
  regions: number;
  bosses: number;
  runs: number;
  wick: { x: number; y: number };
  log: string[];
  nextId: number;
  rng: number;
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
  'Thistle',
  'Morrow',
  'Juniper',
  'Lark',
  'Pell',
  'Quince',
  'Briar',
  'Cinder',
  'Dew',
  'Fern',
];
const TRAITS: readonly Trait[] = ['cheerful', 'hungry', 'sleepy', 'bright', 'diligent', 'frail'];
export const TRAIT_TEXT: Record<Trait, string> = {
  cheerful: 'Glum more slowly.',
  hungry: 'Gets hungry quickly.',
  sleepy: 'Glum without a bed of its own.',
  bright: 'Gathers twice the glow.',
  diligent: 'Works faster.',
  frail: 'Leaves sooner when neglected.',
};

function rand(world: World): number {
  world.rng = (world.rng + 0x6d2b79f5) >>> 0;
  let t = world.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function newWorld(seed = 1): World {
  const world: World = {
    v: 2,
    day: 1,
    clock: 10,
    shrineGlow: 0,
    glow: 0,
    glowEarned: 0,
    food: 6,
    moss: 8,
    flock: [],
    structures: [
      { id: 1, kind: 'shrine', x: HOME_W / 2, y: HOME_H / 2 - 2 },
      { id: 2, kind: 'pot', x: HOME_W / 2 - 5, y: HOME_H / 2 + 3 },
      { id: 3, kind: 'mossbed', x: 5, y: 4 },
      { id: 4, kind: 'garden', x: HOME_W - 6, y: HOME_H - 5 },
      { id: 5, kind: 'lantern', x: HOME_W / 2 + 5, y: HOME_H / 2 + 3 },
    ],
    doctrines: [],
    rites: {},
    regions: 1,
    bosses: 0,
    runs: 0,
    wick: { x: HOME_W / 2, y: HOME_H / 2 + 2 },
    log: ['Two Glimmers followed your lantern home. The Shrine is cold: give them work.'],
    nextId: 10,
    rng: seed >>> 0,
  };
  welcome(world, 'forage');
  welcome(world, 'light');
  return world;
}

/** A Glimmer joins the flock, arriving at the Shrine. Mutates and returns the world. */
export function welcome(world: World, job: Job = 'idle'): World {
  const shrine = world.structures.find((s) => s.kind === 'shrine');
  const id = world.nextId++;
  world.flock.push({
    id,
    name: NAMES[Math.floor(rand(world) * NAMES.length)],
    hue: Math.floor(rand(world) * 360),
    trait: TRAITS[Math.floor(rand(world) * TRAITS.length)],
    hunger: 80,
    cheer: 75,
    level: 1,
    xp: 0,
    job,
    x: (shrine?.x ?? HOME_W / 2) + (rand(world) - 0.5) * 3,
    y: (shrine?.y ?? HOME_H / 2) + 2,
    doing: 'wander',
    target: null,
    tx: 0,
    ty: 0,
    timer: 0,
    suffering: 0,
    blessed: 0,
  });
  return world;
}

const has = (world: World, d: Doctrine) => world.doctrines.includes(d);
const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** The tier the Shrine has reached, and whether a doctrine is waiting to be chosen there. */
export function shrineTier(world: World): number {
  return SHRINE_TIERS.filter((need) => world.glowEarned >= need).length - 1;
}
export function doctrineWaiting(world: World): readonly [Doctrine, Doctrine] | null {
  const tier = shrineTier(world);
  const chosen = world.doctrines.length;
  return chosen < tier && chosen < DOCTRINES.length ? DOCTRINES[chosen] : null;
}

export function isNight(world: World): boolean {
  return world.clock >= NIGHT;
}

/** The work a job does, at which kind of structure, how long a turn takes and what it yields. */
const JOBS: Record<Exclude<Job, 'idle'>, { at: StructureKind[]; seconds: number }> = {
  forage: { at: ['mossbed'], seconds: 8 },
  tend: { at: ['garden'], seconds: 10 },
  light: { at: ['lantern', 'shrine'], seconds: 6 },
};

function nearest(world: World, g: Glimmer, kinds: StructureKind[]): Structure | null {
  let best: Structure | null = null;
  let dist = Infinity;
  for (const s of world.structures) {
    if (!kinds.includes(s.kind)) continue;
    const d = Math.hypot(s.x - g.x, s.y - g.y);
    if (d < dist) {
      best = s;
      dist = d;
    }
  }
  return best;
}

/** Which bed is a Glimmer's: beds go to the flock in the order it joined. */
function bedOf(world: World, g: Glimmer): Structure | null {
  const beds = world.structures.filter((s) => s.kind === 'bed');
  const index = world.flock.indexOf(g);
  return beds[index] ?? null;
}

const SPEED = 2.6;

function walkTo(g: Glimmer, x: number, y: number, dt: number): boolean {
  const dx = x - g.x;
  const dy = y - g.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.4) return true;
  const step = Math.min(dist, SPEED * dt);
  g.x += (dx / dist) * step;
  g.y += (dy / dist) * step;
  return false;
}

/**
 * Advances the home by `dt` seconds: the clock, every Glimmer's needs and doings, and the work
 * done. Mutates and returns the world.
 */
export function stepWorld(world: World, dt: number): World {
  world.clock += dt;
  if (world.clock >= DAY) {
    world.clock -= DAY;
    world.day++;
    world.log = [`Day ${world.day} dawns over the hollow.`, ...world.log].slice(0, 10);
  }
  const night = isNight(world);
  const decay = has(world, 'hardyFolk') ? 0.66 : 1;
  const speed = has(world, 'tirelessHands') ? 1.33 : 1;
  for (const g of [...world.flock]) {
    const bed = bedOf(world, g);
    g.hunger = clamp(g.hunger - dt * decay * (g.trait === 'hungry' ? 0.5 : 0.3));
    const sleepingRough = night && !bed;
    const gloom =
      (g.trait === 'cheerful' ? 0.06 : 0.11) +
      (sleepingRough ? (g.trait === 'sleepy' ? 0.3 : 0.12) : 0) -
      (night && bed && g.doing === 'sleep' ? 0.25 : 0);
    g.cheer = clamp(g.cheer - dt * decay * gloom);
    // Starving or forlorn for too long, and it drifts away.
    if (g.hunger === 0 || g.cheer === 0) g.suffering += dt;
    else g.suffering = Math.max(0, g.suffering - dt);
    if (g.suffering > (g.trait === 'frail' ? 30 : 60)) {
      world.flock = world.flock.filter((o) => o !== g);
      world.log = [
        `${g.name} drifted away, ${g.hunger === 0 ? 'starving' : 'forlorn'}.`,
        ...world.log,
      ].slice(0, 10);
      continue;
    }
    // Night: to bed (or down where it stands).
    if (night) {
      if (bed && !walkTo(g, bed.x, bed.y, dt)) g.doing = 'walk';
      else g.doing = 'sleep';
      continue;
    }
    // Hungry, and there is food: to the pot.
    const pot = nearest(world, g, ['pot']);
    if (g.hunger < 35 && world.food > 0 && pot) {
      if (walkTo(g, pot.x, pot.y, dt)) {
        world.food--;
        g.hunger = clamp(g.hunger + (has(world, 'sharedTable') ? 90 : 50));
        g.doing = 'eat';
      } else g.doing = 'walk';
      continue;
    }
    if (g.job === 'idle') {
      g.timer -= dt;
      if (g.timer <= 0) {
        g.tx = 2 + rand(world) * (HOME_W - 4);
        g.ty = 2 + rand(world) * (HOME_H - 4);
        g.timer = 4 + rand(world) * 4;
      }
      walkTo(g, g.tx, g.ty, dt);
      g.doing = 'wander';
      continue;
    }
    const job = JOBS[g.job];
    const site = nearest(world, g, job.at);
    if (!site) {
      g.doing = 'wander';
      continue;
    }
    if (!walkTo(g, site.x + ((g.id % 3) - 1) * 0.8, site.y + 0.9, dt)) {
      g.doing = 'walk';
      continue;
    }
    g.doing = 'work';
    g.timer += dt * speed * (g.trait === 'diligent' ? 1.4 : 1) * (1 + (g.level - 1) * 0.2);
    if (g.timer >= job.seconds) {
      g.timer = 0;
      g.xp += 1;
      if (g.job === 'forage') world.moss += 1;
      else if (g.job === 'tend') world.food += has(world, 'harvestMoon') ? 2 : 1;
      else {
        const glow =
          (g.trait === 'bright' ? 2 : 1) *
          (g.cheer > 60 ? 1.5 : 1) *
          (has(world, 'brightHearts') ? 1.5 : 1);
        world.shrineGlow += glow;
      }
      if (g.xp >= g.level * 8 && g.level < 5) {
        g.level++;
        g.xp = 0;
        world.log = [`${g.name} is level ${g.level} now.`, ...world.log].slice(0, 10);
      }
    }
  }
  return world;
}

/** Gathers the glow waiting at the Shrine. */
export function gather(world: World): World {
  const glow = Math.floor(world.shrineGlow);
  if (glow <= 0) return world;
  const before = shrineTier(world);
  world.shrineGlow -= glow;
  world.glow += glow;
  world.glowEarned += glow;
  if (shrineTier(world) > before)
    world.log = ['The Shrine grows brighter: a doctrine can be chosen.', ...world.log].slice(0, 10);
  return world;
}

export function chooseDoctrine(world: World, doctrine: Doctrine): World {
  const waiting = doctrineWaiting(world);
  if (!waiting || !waiting.includes(doctrine)) return world;
  world.doctrines.push(doctrine);
  world.log = [`The flock takes up ${DOCTRINE_TEXT[doctrine].name}.`, ...world.log].slice(0, 10);
  return world;
}

export function canRite(world: World, rite: Rite): boolean {
  const spec = RITES[rite];
  return world.rites[rite] !== world.day && world.glow >= spec.glow && world.food >= spec.food;
}

export function holdRite(world: World, rite: Rite): World {
  if (!canRite(world, rite)) return world;
  const spec = RITES[rite];
  world.glow -= spec.glow;
  world.food -= spec.food;
  world.rites[rite] = world.day;
  for (const g of world.flock) {
    if (rite === 'feast') g.hunger = 100;
    if (rite === 'vigil') g.cheer = clamp(g.cheer + 45);
    if (rite === 'bonfire' && g.level < 5) {
      g.level++;
      g.xp = 0;
    }
  }
  world.log = [`The flock held a ${spec.name}.`, ...world.log].slice(0, 10);
  return world;
}

/** Wick blesses a Glimmer, once a day each: it cheers up and learns a little. */
export function bless(world: World, id: number): World {
  const g = world.flock.find((o) => o.id === id);
  if (!g || g.blessed === world.day) return world;
  g.blessed = world.day;
  g.cheer = clamp(g.cheer + 25);
  g.xp += 3;
  return world;
}

export function assign(world: World, id: number, job: Job): World {
  const g = world.flock.find((o) => o.id === id);
  if (g) {
    g.job = job;
    g.timer = 0;
  }
  return world;
}

/** Whether a structure can go at a spot: inside the hollow and clear of the others. */
export function canBuild(
  world: World,
  kind: Exclude<StructureKind, 'shrine'>,
  x: number,
  y: number,
): boolean {
  if (x < 1.5 || y < 1.5 || x > HOME_W - 1.5 || y > HOME_H - 1.5) return false;
  if (world.moss < BUILD_COSTS[kind].moss) return false;
  return world.structures.every(
    (s) => Math.hypot(s.x - x, s.y - y) > (s.kind === 'shrine' ? 3 : 1.8),
  );
}

export function buildAt(
  world: World,
  kind: Exclude<StructureKind, 'shrine'>,
  x: number,
  y: number,
): World {
  if (!canBuild(world, kind, x, y)) return world;
  world.moss -= BUILD_COSTS[kind].moss;
  world.structures.push({
    id: world.nextId++,
    kind,
    x: Math.round(x * 2) / 2,
    y: Math.round(y * 2) / 2,
  });
  return world;
}

/** What a run into the Gloomwood brought home. */
export interface Haul {
  food: number;
  moss: number;
  glow: number;
  freed: number;
  /** The region's boss beaten. */
  boss: boolean;
}

export function homecoming(world: World, haul: Haul, fell: boolean, region: number): World {
  const keep = (n: number) => (fell ? Math.floor(n / 2) : n);
  world.food += keep(haul.food);
  world.moss += keep(haul.moss);
  world.glow += keep(haul.glow);
  world.glowEarned += keep(haul.glow);
  world.runs++;
  const freed = fell ? 0 : haul.freed;
  for (let i = 0; i < freed; i++) welcome(world);
  if (haul.boss && !fell) {
    world.bosses = Math.max(world.bosses, region + 1);
    world.regions = Math.min(4, Math.max(world.regions, region + 2));
  }
  const line = fell
    ? 'Wick fell in the Gloomwood and limped home with half the haul.'
    : `Home from the Gloomwood: ${haul.food} mushrooms, ${haul.moss} moss, ${haul.glow} glow${freed ? `, and ${freed === 1 ? 'a Glimmer' : `${freed} Glimmers`} freed` : ''}${haul.boss ? '. Its keeper is beaten.' : '.'}`;
  world.log = [line, ...world.log].slice(0, 10);
  return world;
}

export function parseWorld(value: unknown): World | null {
  if (typeof value !== 'object' || value === null) return null;
  const w = value as Partial<World>;
  if (w.v !== 2 || !Array.isArray(w.flock) || !Array.isArray(w.structures)) return null;
  return w as World;
}
