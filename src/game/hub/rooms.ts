import type { CampaignState } from '../campaign/campaign';
import { levelOf, type BuildingId } from '../campaign/homeBase';
import { ENEMY_SPECS, type EnemyKind } from '../enemies/enemyKinds';
import type { Box, Point } from '../navigation/NavGrid';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import type { HubSpot } from './layout';
import { galleries, specimens } from './museum';
import { BELL_COLOURS, type PlaceGameId } from './placeGames';
import type { Show } from './roomShow';
import { placeSafe, type ExpansionId } from './expansions';
import { PLACE_BUILDINGS, placeBuilding, type PlaceBuildingId } from './placeBuildings';

/**
 * The insides of the buildings, as places to walk round: each room's furniture (what is drawn,
 * and what is solid), the Sproutlings found in it, and the things in it to use or look at. A
 * desk, a counter or a wardrobe opens the building's own page; most other things only have
 * something to say. Rooms are laid out about their own middle, the door in the middle of the
 * front wall (+z), which is left open toward the camera. Plain data; drawn by Interior.tsx.
 */

export type PropKind =
  | 'target'
  | 'lawn'
  | 'shrub'
  | 'pathway'
  | 'void'
  | 'bunk'
  | 'bed'
  | 'stove'
  | 'desk'
  | 'chair'
  | 'seedbench'
  | 'mossbed'
  | 'counter'
  | 'shelf'
  | 'wardrobe'
  | 'hearth'
  | 'rug'
  | 'dummy'
  | 'cone'
  | 'sacks'
  | 'barrel'
  | 'locker'
  | 'kiln'
  | 'anvil'
  | 'pool'
  | 'block'
  | 'coil'
  | 'bramble'
  | 'banner'
  | 'plinth'
  | 'pedestal'
  | 'lamp'
  | 'trough'
  | 'mannequin'
  | 'crate'
  | 'track'
  | 'table'
  | 'mirror'
  | 'ropes'
  | 'partition'
  | 'signpost'
  | 'flowers'
  | 'bookcase'
  | 'bell'
  /** A beast's habitat in the vault: a fenced pen dressed after its home section. */
  | 'pen'
  /** A new place's plot, and the building on it, if one is up (I3). */
  | 'placeBuilding';

export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  w: number;
  d: number;
  /** A quarter turn: the prop lies along z instead of x. */
  turned?: boolean;
  colour?: string;
  /** Whether the Warden walks round it. */
  solid: boolean;
  /** For a plinth or pedestal: which exhibit, by its gallery and place, or which beast. */
  gallery?: number;
  index?: number;
  creature?: EnemyKind;
  /** For a pen: the beast's home section, which its floor and dressing follow. */
  home?: string;
  /** Turned by any angle (a stretch of path), instead of `turned`'s quarter turn. */
  angle?: number;
  /** For a place's plot: what is up on it. */
  building?: PlaceBuildingId;
  /** For a pen: a seed for its own dressing, so no two look alike. */
  seed?: number;
}

export type StationAct =
  /** The building's own page: building, shop or wardrobe. */
  | { kind: 'panel' }
  /** The field notes. */
  | { kind: 'notes' }
  /** The throwing range's targets: a round of throws (range.ts). */
  | { kind: 'range' }
  /** Something to look at: a line at a time. */
  | { kind: 'look'; lines: readonly string[] }
  /** A relic on its plinth, shown on a placard while near. */
  | { kind: 'relic'; gallery: number; index: number }
  /** A beast on its pedestal, likewise. */
  | { kind: 'creature'; creature: EnemyKind }
  /** The building's own thing to do, shown and not written (roomShow.ts). */
  | { kind: 'show'; show: Show }
  /**
   * A new place's event (I3): done once, with a show, and the place is safe for good. With a
   * fight, the show comes once the fight is won.
   */
  | { kind: 'clear'; place: ExpansionId; show: Show; fight?: PlaceGameId }
  /** A place's own little game (placeGames.ts). */
  | { kind: 'game'; game: PlaceGameId }
  /** A place's plot, and the choice of its two buildings (placeBuildings.ts). */
  | { kind: 'plot'; place: ExpansionId }
  /** One of the home's own screens, kept in the cottage and not on the menu (J1). */
  | { kind: 'screen'; screen: 'journal' | 'guide' | 'achievements' | 'secrets' };

export interface Station {
  id: string;
  /** Where it is (the Warden uses it from within reach). */
  x: number;
  z: number;
  name: string;
  act: StationAct;
  /** Shown just by walking up, with no button: placards. */
  auto?: boolean;
}

export interface RoomSprout {
  kind: SproutKind;
  x: number;
  z: number;
  turn: number;
  /**
   * Asleep in a bed, standing about, busy at something (a bob and a sway, with breaks), or
   * wandering the room: off to a spot, a look about or a chat with whoever is near, and on.
   */
  pose: 'sleep' | 'stand' | 'busy' | 'wander';
  /** Height it stands at: on a bunk, a bench. */
  y?: number;
}

export interface RoomLook {
  floor: string;
  wall: string;
  trim: string;
}

export interface Room {
  w: number;
  d: number;
  look: RoomLook;
  props: Prop[];
  stations: Station[];
  sprouts: RoomSprout[];
  /** Where the Warden appears coming in: just inside the door. */
  entry: Point;
  /**
   * A place out of doors (I3) instead of a room: no walls, and round about the pond's water,
   * the fog below the hill, or the sky round the tower's top.
   */
  outdoor?: 'water' | 'fog' | 'sky';
}

/** Width of the doorway in the front wall. */
export const DOOR_WIDTH = 2;
/** How close the Warden must be to use something inside. */
export const ROOM_REACH = 1.8;

/** Each kind's footprint, and whether it is solid. */
const FOOT: Record<PropKind, [number, number, boolean]> = {
  bunk: [1.5, 2.4, true],
  bed: [1.8, 2.6, true],
  stove: [1.2, 1.2, true],
  desk: [2.2, 1, true],
  chair: [0.8, 0.8, true],
  seedbench: [2.6, 1.1, true],
  mossbed: [2, 1.6, true],
  counter: [6, 1.2, true],
  shelf: [4, 0.8, true],
  wardrobe: [2.4, 1.2, true],
  hearth: [2.8, 1, true],
  rug: [5, 3.4, false],
  dummy: [0.9, 0.9, true],
  cone: [0.6, 0.6, false],
  sacks: [1.4, 1, true],
  barrel: [1, 1, true],
  locker: [1.2, 0.8, true],
  kiln: [4, 4, true],
  anvil: [1.2, 0.7, true],
  pool: [4.4, 3, true],
  block: [1.4, 1.4, true],
  coil: [1.2, 1.2, true],
  bramble: [1.6, 1.6, true],
  banner: [1.4, 0.1, false],
  plinth: [0.9, 0.9, true],
  pedestal: [1.8, 1.8, true],
  lamp: [0.5, 0.5, true],
  trough: [2.6, 0.9, true],
  mannequin: [0.8, 0.8, true],
  crate: [1, 1, true],
  track: [10, 5, false],
  table: [2.2, 1.4, true],
  mirror: [1, 0.3, true],
  ropes: [6, 5, false],
  partition: [1, 0.4, true],
  signpost: [0.6, 0.6, true],
  flowers: [1.2, 1.2, true],
  bookcase: [3, 0.8, true],
  bell: [0.8, 0.8, true],
  pen: [9, 5, false],
  placeBuilding: [3, 3, true],
  pathway: [2, 2, false],
  void: [1, 1, true],
  lawn: [1, 1, false],
  target: [0.8, 0.5, true],
  shrub: [0.9, 0.9, true],
};

const LOOKS: Partial<Record<BuildingId | 'cottage' | 'vault', RoomLook>> = {
  cottage: { floor: '#a0784e', wall: '#f0e2c4', trim: '#6a4426' },
  vault: { floor: '#6a5040', wall: '#3e3a52', trim: '#c9a040' },
  bunkhouse: { floor: '#8a6a48', wall: '#e8d4b0', trim: '#7a5232' },
  nursery: { floor: '#7a6a4a', wall: '#dff0e4', trim: '#6a8a3a' },
  restWard: { floor: '#5a6a48', wall: '#d8e4c8', trim: '#3f6a3a' },
  nectarGarden: { floor: '#7a6a4a', wall: '#f4e0d0', trim: '#c86a8a' },
  drillYard: { floor: '#b89a6a', wall: '#d8c8a8', trim: '#8a5a3a' },
  sparringRing: { floor: '#a88a5a', wall: '#d8c0a0', trim: '#a04a2a' },
  carryYard: { floor: '#b8a070', wall: '#dccab0', trim: '#6a5a4a' },
  tradingPost: { floor: '#a0784e', wall: '#f4e4c8', trim: '#c8432f' },
  shipHold: { floor: '#5a4030', wall: '#7a5a3e', trim: '#3a2a1e' },
  emberHall: { floor: '#4a3a34', wall: '#7a5a52', trim: '#ffb070' },
  dewHall: { floor: '#3a5a6a', wall: '#dfe8ee', trim: '#3a7ae0' },
  stoneHall: { floor: '#5a5a62', wall: '#8a8a92', trim: '#c9a040' },
  sparkHall: { floor: '#5a5040', wall: '#e8d8a0', trim: '#c87a3a' },
  thornHall: { floor: '#3a2a3a', wall: '#4a3a5a', trim: '#9ad36a' },
  thornKiln: { floor: '#4a5a3a', wall: '#6a8a5a', trim: '#c8ff7a' },
};
const PLAIN: RoomLook = { floor: '#9a7652', wall: '#ecdcbc', trim: '#7a5232' };

/** A room being furnished. */
class Fitter {
  props: Prop[] = [];
  stations: Station[] = [];
  sprouts: RoomSprout[] = [];
  private n = 0;
  constructor(
    readonly w: number,
    readonly d: number,
    private kinds: readonly SproutKind[],
  ) {}

  /** This room is one kind's own: only that kind about. */
  only(kind: SproutKind): void {
    this.kinds = [kind];
    this.n = 0;
  }

  /**
   * A few Sproutlings wandering the room, set down on open floor clear of the furniture, at
   * spots that differ from room to room.
   */
  wanderers(count: number, seed: number): void {
    let s = seed * 7919 + 13;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (let placed = 0, tries = 0; placed < count && tries < 60; tries++) {
      const x = this.left + 1.5 + rand() * (this.w - 3);
      const z = this.back + 1.5 + rand() * (this.d - 3.5);
      const clear = this.props.every(
        (p) => !p.solid || Math.abs(p.x - x) > p.w / 2 + 0.7 || Math.abs(p.z - z) > p.d / 2 + 0.7,
      );
      if (!clear) continue;
      this.sprout(x, z, 'wander', rand() * Math.PI * 2);
      placed++;
    }
  }

  put(kind: PropKind, x: number, z: number, extra: Partial<Prop> = {}): Prop {
    const [fw, fd, solid] = FOOT[kind];
    const turned = extra.turned ?? false;
    const prop: Prop = {
      kind,
      x,
      z,
      w: turned ? fd : fw,
      d: turned ? fw : fd,
      solid,
      ...extra,
    };
    this.props.push(prop);
    return prop;
  }

  look(x: number, z: number, name: string, ...lines: string[]): void {
    this.stations.push({
      id: `look-${this.stations.length}`,
      x,
      z,
      name,
      act: { kind: 'look', lines },
    });
  }

  station(x: number, z: number, name: string, act: StationAct, auto = false): void {
    this.stations.push({ id: `st-${this.stations.length}`, x, z, name, act, auto });
  }

  /** A Sproutling of the next kind in turn. */
  sprout(x: number, z: number, pose: RoomSprout['pose'], turn = 0, y?: number): void {
    if (this.kinds.length === 0) return;
    const kind = this.kinds[this.n++ % this.kinds.length];
    this.sprouts.push({ kind, x, z, turn, pose, ...(y !== undefined ? { y } : {}) });
  }

  get back(): number {
    return -this.d / 2;
  }
  get left(): number {
    return -this.w / 2;
  }
  get right(): number {
    return this.w / 2;
  }
  get front(): number {
    return this.d / 2;
  }
}

const count = (n: number) => Array.from({ length: n }, (_, i) => i);

/** The kinds that live at the base, most numerous first: the ones seen about the rooms. */
function residentKinds(state: CampaignState): SproutKind[] {
  const have = SPROUT_KINDS.filter((kind) => state.stock[kind] > 0);
  return have.length > 0
    ? [...have].sort((a, b) => state.stock[b] - state.stock[a])
    : (['ember'] as SproutKind[]);
}

/** The building's desk, where its page is kept. */
/** The building's thing to do: used from (x, z), done round the work at (tx, tz). */
function show(
  f: Fitter,
  at: { x: number; z: number },
  name: string,
  work: Omit<Show, 'tx' | 'tz'> & { tx?: number; tz?: number },
): void {
  f.station(at.x, at.z, name, {
    kind: 'show',
    show: { ...work, tx: work.tx ?? at.x, tz: work.tz ?? at.z },
  });
}

function desk(f: Fitter, x: number, z: number, name: string): void {
  f.put('desk', x, z);
  f.put('chair', x, z - 1);
  f.station(x, z + 1.3, name, { kind: 'panel' });
}

function bunkhouse(f: Fitter, level: number): void {
  const bunks = Math.min(12, 2 + level * 2);
  count(bunks).forEach((i) => {
    const row = Math.floor(i / 6);
    const x = f.left + 1.6 + (i % 6) * 2.2;
    const z = f.back + 1.6 + row * 4.2;
    f.put('bunk', x, z, { colour: ['#c8432f', '#3f6aa8', '#4f8a46', '#d8a030'][i % 4] });
    if (i % 2 === 0) f.sprout(x, z + 0.2, 'sleep', 0, 0.75);
    if (i % 3 === 1) f.sprout(x, z + 0.2, 'sleep', 0, 1.75);
  });
  f.put('stove', f.right - 1.4, f.back + 1.4);
  f.look(
    f.right - 2.6,
    f.back + 2.6,
    'The stove',
    'Somebody has set a row of socks along the rail to dry.',
    'None of the socks match. Sproutlings do not have feet that would.',
  );
  f.look(
    f.left + 2.7,
    f.back + 3.4,
    'A bottom bunk',
    'Carved into the post: EMBER WAS HERE. Underneath, in smaller letters: SO WAS DEW.',
  );
  show(f, { x: f.right - 1.4, z: f.back + 3 }, 'Ring for breakfast', {
    motion: 'wake',
    burst: 'puff',
    colour: '#f4efe6',
    sound: 'knock',
    tx: f.right - 1.4,
    tz: f.back + 2.4,
  });
  desk(f, f.right - 2.6, f.front - 2.4, 'The bunk roster');
  f.sprout(f.right - 4.8, f.front - 2, 'busy', 2.6);
}

function nursery(f: Fitter, level: number): void {
  const benches = 2 + level * 2;
  count(benches).forEach((i) => {
    const x = f.left + 2.2 + (i % 4) * 3.6;
    const z = f.back + 1.4 + Math.floor(i / 4) * 3.4;
    f.put('seedbench', x, z);
  });
  f.put('barrel', f.right - 1.2, f.back + 1.2, { colour: '#5a8aa8' });
  f.look(
    f.left + 2.2,
    f.back + 2.8,
    'A seed tray',
    'Every pot has a name chalked on it. Most of the names are just the kind, with a number after.',
    'Pot 14 says “PROBABLY A STONELING”.',
  );
  f.look(
    f.right - 2.4,
    f.back + 2.4,
    'The rain barrel',
    'Rainwater only. The seedlings sulk if you give them anything from a tap.',
  );
  show(f, { x: f.left + 5.8, z: f.back + 2.8 }, 'Water the seedlings', {
    motion: 'gather',
    burst: 'splash',
    colour: '#8fd06a',
    sound: 'grow',
    tx: f.left + 5.8,
    tz: f.back + 1.4,
  });
  desk(f, f.right - 2.6, f.front - 2.4, 'The potting ledger');
  f.sprout(f.left + 4, f.front - 2.6, 'busy', 0.5);
  f.sprout(f.left + 2.2, f.back + 1.4, 'stand', 0, 0.95);
}

function restWard(f: Fitter, level: number): void {
  const beds = 2 + level * 2;
  count(beds).forEach((i) => {
    const x = f.left + 2 + (i % 4) * 3.4;
    const z = f.back + 1.4 + Math.floor(i / 4) * 3.2;
    f.put('mossbed', x, z);
    f.sprout(x, z, 'sleep', 0.4 * i, 0.45);
  });
  f.put('lamp', f.right - 1, f.back + 1, { colour: '#ffb84a' });
  f.look(
    f.right - 2.2,
    f.back + 2.2,
    'The lamp in the window',
    'It is never let go out. The ones who are lost at sunset walk toward it in their sleep.',
  );
  f.look(
    f.left + 2,
    f.back + 2.8,
    'A moss bed',
    'Soft, damp and a little warm. Whoever is in it snores like a kettle starting.',
  );
  show(f, { x: f.right - 1, z: f.back + 3.4 }, 'Trim the lamp', {
    motion: 'wake',
    burst: 'glow',
    colour: '#ffd06a',
    sound: 'bloom',
    tx: f.right - 1,
    tz: f.back + 1,
  });
  desk(f, f.right - 2.6, f.front - 2.4, 'The ward book');
}

function nectarGarden(f: Fitter, level: number): void {
  count(1 + level).forEach((i) => {
    const x = f.left + 3 + i * 4;
    f.put('trough', x, f.back + 1.4, { colour: '#ffc84a' });
    f.sprout(x - 0.6, f.back + 2.4, 'busy', Math.PI);
    f.sprout(x + 0.6, f.back + 2.4, 'busy', Math.PI);
  });
  count(4).forEach((i) => f.put('flowers', f.left + 1.2 + i * 4.6, f.back + 4.4));
  f.look(
    f.left + 3,
    f.back + 2.9,
    'A nectar trough',
    'It smells of honey and cut grass and, faintly, of thunder.',
    'Nobody knows what goes into it. Nobody asks the gardener twice.',
  );
  f.look(
    f.left + 5.8,
    f.back + 5.6,
    'The flower beds',
    'Planted in rings of colour, so the bees can find their way out again.',
  );
  show(f, { x: f.left + 5, z: f.back + 2.6 }, 'Fill the trough', {
    motion: 'gather',
    burst: 'petals',
    colour: '#ff9ac8',
    sound: 'nectar',
    tx: f.left + 3,
    tz: f.back + 1.4,
  });
  desk(f, f.right - 2.6, f.front - 2.4, 'The feeding chart');
}

function drillYard(f: Fitter, level: number): void {
  f.put('track', -1.5, -0.8);
  count(2 + level * 2).forEach((i) => {
    const a = (i / (2 + level * 2)) * Math.PI * 2;
    f.put('cone', -1.5 + Math.cos(a) * 3.6, -0.8 + Math.sin(a) * 1.6);
  });
  count(3).forEach((i) => {
    const a = i * 2.1;
    f.sprout(-1.5 + Math.cos(a) * 4.4, -0.8 + Math.sin(a) * 2.2, 'busy', -a);
  });
  f.put('signpost', f.right - 1.2, f.back + 1.2);
  f.look(
    f.right - 2.4,
    f.back + 2.2,
    'The lap board',
    'Chalked times, all crossed out and bettered. The best of them is circled twice.',
  );
  // The throwing range: a row of targets along the back wall.
  count(3).forEach((i) => f.put('target', f.left + 2 + i * 1.6, f.back + 0.5));
  f.station(f.left + 3.6, f.back + 2.2, 'The throwing range', { kind: 'range' });
  desk(f, f.right - 2.6, f.front - 2.4, 'The drill sergeant’s desk');
}

function sparringRing(f: Fitter, level: number): void {
  f.put('ropes', -1.5, -1);
  count(1 + level).forEach((i) => {
    const x = -4 + i * 2.4;
    f.put('dummy', x, -1.6);
    f.sprout(x, -0.4, 'busy', Math.PI);
  });
  f.put('bell', f.right - 1.2, f.back + 1.2);
  f.look(
    -4,
    0.2,
    'A straw beast',
    'Patched so often there is more patch than beast. It has a button for an eye, and a look of resignation.',
  );
  f.look(
    f.right - 2.4,
    f.back + 2.2,
    'The bell',
    'Ding. Everybody stops. Ding again, and they start. Some of them are still learning which is which.',
  );
  show(f, { x: -4, z: 1.6 }, 'Ring for a bout', {
    motion: 'bop',
    burst: 'puff',
    colour: '#e8d090',
    sound: 'slam',
    tx: -4,
    tz: -1.6,
  });
  desk(f, f.right - 2.6, f.front - 2.4, 'The ring master’s desk');
}

function carryYard(f: Fitter, level: number): void {
  f.put('track', -1, -1.2, { colour: '#c8a870' });
  count(2 + level).forEach((i) => f.put('sacks', f.left + 1.4 + i * 1.8, f.back + 1));
  count(2).forEach((i) => f.sprout(-2 + i * 2.4, -1.2, 'busy', Math.PI / 2));
  f.put('bell', f.right - 1.2, f.back + 1.2);
  f.look(
    f.left + 2.4,
    f.back + 2.2,
    'The sandbags',
    'Each one is labelled with what it weighs in Sproutlings. The heaviest says “FOUR, IF THEY ARGUE”.',
  );
  f.look(
    f.right - 2.4,
    f.back + 2.2,
    'The finishing bell',
    'Rung at the end of the long track. It has a dent where someone ran into it.',
  );
  show(f, { x: f.left + 4, z: f.back + 3.4 }, 'Start a haul', {
    motion: 'bop',
    burst: 'puff',
    colour: '#d8c090',
    sound: 'grab',
    tx: f.left + 3.2,
    tz: f.back + 1,
  });
  desk(f, f.right - 2.6, f.front - 2.4, 'The haulage book');
}

function tradingPost(f: Fitter): void {
  f.put('counter', 0, f.back + 3.6);
  f.put('shelf', -4.5, f.back + 0.6);
  f.put('shelf', 4.5, f.back + 0.6);
  f.put('mannequin', f.left + 1.4, f.front - 3);
  f.put('mannequin', f.left + 1.4, f.front - 5);
  f.put('crate', f.right - 1.2, f.front - 3.4);
  f.put('crate', f.right - 1.2, f.front - 4.6);
  f.station(0, f.back + 5.2, 'The counter', { kind: 'panel' });
  f.look(
    f.left + 2.8,
    f.front - 4,
    'The outfits',
    'A hat with a feather, a hat with two feathers, and a hat that is mostly feathers.',
  );
  f.look(
    f.right - 2.6,
    f.front - 4,
    'Crates of supplies',
    'Lantern oil, survey maps, seed pouches. One crate is labelled DO NOT OPEN and gently ticks.',
  );
}

function shipHold(f: Fitter, level: number): void {
  count(3 + level * 2).forEach((i) => f.put('locker', f.left + 1.2 + i * 1.5, f.back + 0.6));
  count(2 + level).forEach((i) => f.put('barrel', f.left + 1.2 + i * 1.4, f.front - 2.4));
  f.look(
    f.left + 2.4,
    f.back + 1.9,
    'The lockers',
    'Every one smells of tar and rope. One also smells of cake, and is locked.',
  );
  desk(f, f.right - 2.6, f.front - 2.4, 'The quartermaster’s manifest');
}

function thornKiln(f: Fitter): void {
  f.put('kiln', 0, -1.2);
  f.put('bramble', f.left + 1.4, f.back + 1.4);
  f.put('bramble', f.right - 1.4, f.back + 1.4);
  f.look(
    0,
    1.6,
    'The green kiln',
    'The clay is warm even with no fire in it. Lean close and you can hear something growing.',
  );
  show(f, { x: 2.2, z: 0.6 }, 'Stoke the green kiln', {
    motion: 'gather',
    burst: 'glow',
    colour: '#c8ff7a',
    sound: 'regrow',
    tx: 0,
    tz: -1.2,
  });
  desk(f, f.right - 2.6, f.front - 2.4, 'The kiln book');
  f.sprout(-2.4, 1.4, 'stand', 0.3);
}

function hall(f: Fitter, kind: SproutKind): void {
  count(4).forEach((i) =>
    f.put('banner', f.left + 2.5 + i * 4.3, f.back + 0.1, { colour: TINT[kind] }),
  );
  const shape = { ember: 'anvil', dew: 'pool', stone: 'block', spark: 'coil', thorn: 'bramble' }[
    kind
  ] as PropKind;
  f.put('pedestal', 0, -1.4, { colour: TINT[kind] });
  if (kind === 'ember') {
    f.put('hearth', -4.5, f.back + 0.8);
    f.put('anvil', 3.6, -1);
  } else if (kind === 'dew') f.put('pool', 4, -1.2);
  else {
    f.put(shape, -4.2, -1.2);
    f.put(shape, 4.2, -1.2);
  }
  const words = HALL_LOOKS[kind];
  f.look(0, 0.4, words[0], ...words.slice(1));
  // The hall is the kind's own: two at the work, the rest about the place.
  f.only(kind);
  f.sprout(-1.6, 1.4, 'busy', Math.PI - 0.3);
  f.sprout(2.2, 0.6, 'busy', Math.PI + 0.5);
  show(f, { x: 1.8, z: -0.2 }, HALL_SHOWS[kind].name, {
    motion: 'bop',
    ...HALL_SHOWS[kind].work,
    colour: TINT[kind],
    tx: 0,
    tz: -1.4,
  });
  desk(f, f.right - 2.6, f.front - 2.4, 'The hall’s register');
}

const TINT: Record<SproutKind, string> = {
  ember: '#d8402a',
  dew: '#3a7ae0',
  stone: '#8a8a96',
  spark: '#f0d020',
  thorn: '#6a3a9a',
};

/** Each hall's show: its kind at its own work round the pedestal. */
const HALL_SHOWS: Record<
  SproutKind,
  { name: string; work: { burst: Show['burst']; sound: Show['sound'] } }
> = {
  ember: { name: 'Fan the coal', work: { burst: 'sparks', sound: 'ignite' } },
  dew: { name: 'Stir the pool', work: { burst: 'splash', sound: 'splash' } },
  stone: { name: 'Lift the stone', work: { burst: 'puff', sound: 'stomp' } },
  spark: { name: 'Open the jar', work: { burst: 'sparks', sound: 'zap' } },
  thorn: { name: 'Prune the briar', work: { burst: 'petals', sound: 'regrow' } },
};

const HALL_LOOKS: Record<SproutKind, readonly string[]> = {
  ember: [
    'The everlasting coal',
    'One coal in a brass dish, glowing. It was lit from the Kiln on the first day and has never once gone out.',
  ],
  dew: [
    'The still pool',
    'Drop a pebble in and the rings take a whole minute to reach the edge. The Dewlings find this hilarious.',
  ],
  stone: [
    'The first stone',
    'Every Stoneling chips off one flake on arrival. In a hundred years it will be a pebble.',
  ],
  spark: [
    'The lightning jar',
    'A jar with a storm in it, the size of a plum. Your hair stands up when you lean in.',
  ],
  thorn: [
    'The mother briar',
    'Every thorn on the base began as a cutting from this one. It does not like to be touched, and says so.',
  ],
};

function cottage(f: Fitter): void {
  f.put('bed', f.left + 1.6, f.back + 1.6);
  f.put('wardrobe', f.right - 1.6, f.back + 0.8);
  f.put('hearth', 0, f.back + 0.6);
  f.put('rug', 0, -0.4, { colour: '#c8432f' });
  f.put('table', -3, 1.4);
  f.put('bookcase', f.left + 0.6, 1.4, { turned: true });
  f.put('mirror', f.right - 0.4, 1.6, { turned: true });
  f.put('crate', f.left + 0.7, f.front - 1.6);
  f.station(f.right - 1.6, f.back + 2.4, 'The wardrobe', { kind: 'panel' });
  f.station(-3, 2.8, 'Your field notes', { kind: 'notes' });
  // The home's own books and keepsakes (J1): the journal on its shelf, the field guide open on
  // a desk, the trophies over the hearth's right, and a drawer that sticks.
  f.put('table', 3, 1.4);
  f.station(3, 2.8, 'Read the field guide', { kind: 'screen', screen: 'guide' });
  f.put('bookcase', 3.8, f.back + 0.5, { colour: '#c9a040' });
  f.station(3.8, f.back + 2, 'Look over your trophies', { kind: 'screen', screen: 'achievements' });
  f.station(f.left + 1.8, 1.4, 'Read your journal', { kind: 'screen', screen: 'journal' });
  f.station(f.left + 1.6, f.front - 1.6, 'Try the odd drawer', {
    kind: 'screen',
    screen: 'secrets',
  });
  // A practice target pinned up by the door, for a round of throws any time.
  f.put('target', f.right - 1.2, f.front - 1.4);
  f.station(f.right - 2.6, f.front - 2.2, 'The practice target', { kind: 'range' });
  f.look(
    0,
    f.back + 2,
    'The hearth',
    'A good fire, and a kettle on the hob that is always very nearly boiling.',
  );
  f.look(
    f.left + 1.8,
    f.back + 3.6,
    'Your bed',
    'Made, more or less. A Sproutling has left a leaf on the pillow, which is either a gift or a warning.',
  );
}

/**
 * The vault, as a museum: a long gallery of plinths for each section on the west side, and on
 * the east a landscaped hall of habitats, laid out like a zoo garden rather than a grid: a path
 * winds through it, and along it each kind of beast has an oval habitat of its own, sized to it
 * and dressed after its home section, edged with stones and planting, the bosses in the largest.
 */
export const MUSEUM = { w: 84, d: 44 } as const;
/** The plinths' spacing along a row, and the rows' places. */
const PLINTH_STEP = 1.2;
const ROW_START = -MUSEUM.w / 2 + 3.2;
const ROW_Z = -MUSEUM.d / 2 + 2.9;
const PER_ROW = 24;
/** The wall between the relic wing and the habitats. */
const WING_END = -1.2;
/** Kept clear in front of the door, for the desk and the way in. */
const FOYER = 8;
/** The walkway kept between neighbouring habitats, and either side of the path. */
const WALKWAY = 2;
const PATH_HALF = 1.1;

/** The garden path through the habitats: in at the wing's gap, winding east and back. */
export const MUSEUM_PATH: readonly Point[] = [
  { x: WING_END, z: -1 },
  { x: 6, z: -5 },
  { x: 12, z: -11 },
  { x: 21, z: -13 },
  { x: 30, z: -11 },
  { x: 37, z: -5 },
  { x: 37, z: 3 },
  { x: 30, z: 8 },
  { x: 21, z: 6 },
  { x: 13, z: 4 },
  { x: 7, z: 9 },
  { x: 3, z: 14 },
];

/** Where a relic's plinth stands: its gallery's double row, and its place along it. */
export function plinthAt(gallery: number, index: number): Point {
  const face = Math.floor(index / PER_ROW);
  return {
    x: ROW_START + (index % PER_ROW) * PLINTH_STEP,
    z: ROW_Z + gallery * 4.6 + face * 1.1,
  };
}

/** A habitat: its middle and its half-widths (an oval). */
export interface HabitatPlot {
  x: number;
  z: number;
  rx: number;
  rz: number;
}

/** The nearest point of the path to a spot. */
function nearestOnPath(x: number, z: number): Point {
  let best = MUSEUM_PATH[0];
  let bestDist = Infinity;
  for (let i = 1; i < MUSEUM_PATH.length; i++) {
    const a = MUSEUM_PATH[i - 1];
    const b = MUSEUM_PATH[i];
    const lx = b.x - a.x;
    const lz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * lx + (z - a.z) * lz) / (lx * lx + lz * lz)));
    const px = a.x + lx * t;
    const pz = a.z + lz * t;
    const dist = Math.hypot(x - px, z - pz);
    if (dist < bestDist) {
      bestDist = dist;
      best = { x: px, z: pz };
    }
  }
  return best;
}

/** The point a share of the way along the path, and the way it runs there. */
function alongPath(share: number): { x: number; z: number; dx: number; dz: number } {
  const lengths = MUSEUM_PATH.slice(1).map((b, i) =>
    Math.hypot(b.x - MUSEUM_PATH[i].x, b.z - MUSEUM_PATH[i].z),
  );
  let left = lengths.reduce((sum, l) => sum + l, 0) * share;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const a = MUSEUM_PATH[i];
      const b = MUSEUM_PATH[i + 1];
      const t = Math.min(1, left / lengths[i]);
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        dx: (b.x - a.x) / lengths[i],
        dz: (b.z - a.z) / lengths[i],
      };
    }
    left -= lengths[i];
  }
  return { x: 0, z: 0, dx: 1, dz: 0 };
}

/**
 * The habitats' places: each set beside the path at its turn along it, alternately left and
 * right, then eased apart until there is a walkway between every two and the path runs clear.
 * The same every visit, and organic rather than ranked.
 */
export function habitatLayout(
  beasts: readonly { kind: EnemyKind; boss: boolean }[],
): HabitatPlot[] {
  // The more kinds there are, the snugger the small habitats: the roomiest arrangement that
  // fits (a walkway between every two, and not lined up in rows) is the one used.
  let last: HabitatPlot[] = [];
  for (const room of [16, 14, 12, 11, 10, 9, 8, 7, 6]) {
    for (const bow of [2, 1.5, 2.5, 1]) {
      last = unalign(arrangeHabitats(beasts, Math.min(1, Math.sqrt(room / beasts.length)), bow));
      if (habitatsFit(last)) return last;
    }
  }
  return last;
}

/**
 * Eases habitats that happen to share a row or a column with two others a step off it, so the
 * garden never reads as a grid, wherever that keeps a walkway clear all round.
 */
function unalign(plots: HabitatPlot[]): HabitatPlot[] {
  const apart = (a: HabitatPlot) => {
    const near = nearestOnPath(a.x, a.z);
    const clear =
      Math.hypot(
        (a.x - near.x) / (a.rx + PATH_HALF + 0.3),
        (a.z - near.z) / (a.rz + PATH_HALF + 0.3),
      ) >= 1;
    const inside =
      a.x - a.rx > WING_END + 1 &&
      a.x + a.rx < MUSEUM.w / 2 - 1 &&
      a.z - a.rz > -MUSEUM.d / 2 + 1 &&
      a.z + a.rz < MUSEUM.d / 2 - FOYER;
    return clear && inside && plots.every((b) => b === a || ovalsApart(a, b));
  };
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const axis of ['x', 'z'] as const) {
      const lines = new Map<number, HabitatPlot[]>();
      for (const p of plots) {
        const key = Math.round(p[axis]);
        lines.set(key, [...(lines.get(key) ?? []), p]);
      }
      for (const line of lines.values()) {
        for (const p of line.slice(2)) {
          const was = p[axis];
          for (const step of [0.7, -0.7, 1.3, -1.3]) {
            p[axis] = was + step;
            if (apart(p)) break;
            p[axis] = was;
          }
          moved ||= p[axis] !== was;
        }
      }
    }
    if (!moved) break;
  }
  return plots;
}

/** Whether two habitats have a walkway between them. */
function ovalsApart(a: HabitatPlot, b: HabitatPlot): boolean {
  for (let k = 0; k < 64; k++) {
    const t = (k / 64) * Math.PI * 2;
    const x = a.x + Math.cos(t) * (a.rx + 0.8);
    const z = a.z + Math.sin(t) * (a.rz + 0.8);
    if (((x - b.x) / (b.rx + 0.8)) ** 2 + ((z - b.z) / (b.rz + 0.8)) ** 2 < 1) return false;
  }
  return true;
}

/** Whether every two habitats have a walkway between them and no three share a row or column. */
export function habitatsFit(plots: readonly HabitatPlot[]): boolean {
  const rows = new Map<number, number>();
  const cols = new Map<number, number>();
  for (const [i, a] of plots.entries()) {
    const row = (rows.get(Math.round(a.z)) ?? 0) + 1;
    const col = (cols.get(Math.round(a.x)) ?? 0) + 1;
    if (row > 2 || col > 2) return false;
    rows.set(Math.round(a.z), row);
    cols.set(Math.round(a.x), col);
    for (const b of plots.slice(i + 1)) if (!ovalsApart(a, b)) return false;
  }
  return true;
}

function arrangeHabitats(
  beasts: readonly { kind: EnemyKind; boss: boolean }[],
  crowd: number,
  cornerBow: number,
): HabitatPlot[] {
  const n = beasts.length;
  const plots = beasts.map((beast, i) => {
    const size = ENEMY_SPECS[beast.kind].radius || 1;
    const rx = beast.boss
      ? 3.7 * Math.sqrt(crowd)
      : Math.min(2.9, 1.9 + size * 0.4 + (i % 3) * 0.25) * crowd;
    const rz = beast.boss ? 3 * Math.sqrt(crowd) : rx * (0.7 + ((i * 7) % 5) * 0.04);
    const on = alongPath((i + 0.5) / n);
    // Left and right in turn, with the turn skipping a beat every fourth, so a kind that comes
    // round at a steady count (the bosses do) isn't always on one side.
    const side = (i % 2 === 0) !== i % 8 >= 4 ? 1 : -1;
    // Out from the path, square to it.
    const out = PATH_HALF + Math.max(rx, rz) * 0.9 + 0.4;
    return { x: on.x - on.dz * side * out, z: on.z + on.dx * side * out, rx, rz };
  });
  const minX = WING_END + 1;
  const maxX = MUSEUM.w / 2 - 1;
  const minZ = -MUSEUM.d / 2 + 1;
  const maxZ = MUSEUM.d / 2 - FOYER;
  for (let round = 0; round < 240; round++) {
    for (let i = 0; i < n; i++) {
      const a = plots[i];
      for (let j = i + 1; j < n; j++) {
        const b = plots[j];
        const ox = a.rx + b.rx + WALKWAY - Math.abs(a.x - b.x);
        const oz = a.rz + b.rz + WALKWAY - Math.abs(a.z - b.z);
        if (ox <= 0 || oz <= 0) continue;
        // Apart along whichever way is the shorter step.
        if (ox < oz) {
          const push = (ox / 2) * Math.sign(a.x - b.x || 1);
          a.x += push;
          b.x -= push;
        } else {
          const push = (oz / 2) * Math.sign(a.z - b.z || 1);
          a.z += push;
          b.z -= push;
        }
      }
      // Off the path: an oval with a margin round it must not reach it.
      const near = nearestOnPath(a.x, a.z);
      const ex = (a.x - near.x) / (a.rx + PATH_HALF + 0.3);
      const ez = (a.z - near.z) / (a.rz + PATH_HALF + 0.3);
      const inside = Math.hypot(ex, ez);
      if (inside < 1) {
        const dx = a.x - near.x;
        const dz = a.z - near.z;
        const len = Math.hypot(dx, dz) || 1;
        a.x += (dx / len) * (1 - inside) * 1.5;
        a.z += (dz / len) * (1 - inside) * 1.5;
      }
      // Kept in the hall, whose garden is rounded at its corners: the long walls curve in toward
      // each end, so habitats pressed against one don't line up along it.
      const across = (2 * (a.x - (minX + maxX) / 2)) / (maxX - minX);
      const bow = cornerBow * across * across;
      a.x = Math.min(maxX - a.rx, Math.max(minX + a.rx, a.x));
      a.z = Math.min(maxZ - a.rz - bow, Math.max(minZ + a.rz + bow, a.z));
    }
  }
  return plots;
}

/**
 * Shrubs and small trees in the garden's open ground, where they leave the path, the habitats
 * and the walkways round them clear: the same every visit.
 */
function plantGarden(f: Fitter, plots: readonly HabitatPlot[]): void {
  let s = 4243;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let x = WING_END + 2.5; x < MUSEUM.w / 2 - 1.5; x += 3.2) {
    for (let z = -MUSEUM.d / 2 + 1.5; z < MUSEUM.d / 2 - FOYER - 1; z += 3.2) {
      const px = x + (rand() - 0.5) * 2;
      const pz = z + (rand() - 0.5) * 2;
      const path = nearestOnPath(px, pz);
      if (Math.hypot(px - path.x, pz - path.z) < PATH_HALF + 1.8) continue;
      const clear = plots.every(
        (p) => ((px - p.x) / (p.rx + 2.2)) ** 2 + ((pz - p.z) / (p.rz + 2.2)) ** 2 > 1,
      );
      if (!clear || rand() < 0.35) continue;
      f.put('shrub', px, pz, { seed: Math.floor(rand() * 1000) });
    }
  }
}

/** Where a habitat's placard stands: at its edge on the side of the path, a step out. */
export function placardAt(plot: HabitatPlot): Point {
  const near = nearestOnPath(plot.x, plot.z);
  let dx = near.x - plot.x;
  let dz = near.z - plot.z;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;
  // The oval's reach that way, and a little over.
  const reach = 1 / Math.hypot(dx / plot.rx, dz / plot.rz);
  return { x: plot.x + dx * (reach + 0.8), z: plot.z + dz * (reach + 0.8) };
}

function museum(f: Fitter, state: CampaignState): void {
  const halls = galleries(state);
  halls.forEach((gallery, g) => {
    const rowZ = ROW_Z + g * 4.6;
    gallery.exhibits.forEach((exhibit, i) => {
      const at = plinthAt(g, i);
      f.put('plinth', at.x, at.z, { gallery: g, index: i });
      // Placards read from the lane the plinth faces.
      const face = at.z > rowZ + 0.5 ? 1 : -1;
      f.station(
        at.x,
        at.z + face * 1.2,
        exhibit.relic.name,
        { kind: 'relic', gallery: g, index: i },
        true,
      );
    });
    const found = gallery.exhibits.filter((e) => e.found).length;
    f.put('banner', -MUSEUM.w / 2 + 0.25, rowZ + 0.55, { turned: true, colour: '#c9a040' });
    f.look(
      -MUSEUM.w / 2 + 1.5,
      rowZ + 0.55,
      gallery.section.name,
      `${gallery.section.name}: ${found} of ${gallery.exhibits.length} on show.`,
      found === gallery.exhibits.length
        ? 'Every plinth in this row is full.'
        : 'The empty plinths are waiting for what is still out there.',
    );
  });
  // The wall between the relics and the habitats, with a way through in the middle and an open
  // front by the door.
  for (let z = -MUSEUM.d / 2; z < MUSEUM.d / 2 - 7; z += 1) {
    if (z > -3 && z < 1) continue;
    f.put('partition', WING_END, z + 0.5, { turned: true });
  }
  // The habitats: bosses spaced among the rest along the path, rather than kept apart.
  const beasts = specimens(state);
  const small = beasts.filter((b) => !b.boss);
  const big = beasts.filter((b) => b.boss);
  const order: typeof beasts = [];
  const every = Math.max(1, Math.round(small.length / Math.max(1, big.length)));
  small.forEach((beast, i) => {
    order.push(beast);
    if ((i + 1) % every === 0 && big.length > 0) order.push(big.shift() as (typeof beasts)[number]);
  });
  order.push(...big);
  // The garden's ground, under everything in the east hall.
  const east = MUSEUM.w / 2 - WING_END;
  f.put('lawn', WING_END + east / 2, -FOYER / 2 + 0.5, {
    w: east - 0.4,
    d: MUSEUM.d - FOYER - 0.4,
  });
  // The path, a stretch at a time, with a round stone at every bend.
  MUSEUM_PATH.forEach((at, i) => {
    if (i > 0)
      f.put('pathway', at.x, at.z, { w: PATH_HALF * 2, d: PATH_HALF * 2, colour: 'round' });
  });
  MUSEUM_PATH.slice(1).forEach((b, i) => {
    const a = MUSEUM_PATH[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    f.put('pathway', (a.x + b.x) / 2, (a.z + b.z) / 2, {
      w: len + PATH_HALF * 2,
      d: PATH_HALF * 2,
      angle: -Math.atan2(b.z - a.z, b.x - a.x),
    });
  });
  habitatLayout(order).forEach((plot, i) => {
    const specimen = order[i];
    f.put('pen', plot.x, plot.z, {
      w: plot.rx * 2,
      d: plot.rz * 2,
      creature: specimen.kind,
      home: specimen.home,
      seed: i * 37 + specimen.kind.length,
    });
    // Solid as a cross of two boxes, close to the oval: no invisible corners to snag on.
    f.put('void', plot.x, plot.z, { w: plot.rx * 1.85, d: plot.rz * 1.1 });
    f.put('void', plot.x, plot.z, { w: plot.rx * 1.1, d: plot.rz * 1.85 });
    const sign = placardAt(plot);
    f.station(sign.x, sign.z, specimen.name, { kind: 'creature', creature: specimen.kind }, true);
  });
  plantGarden(f, habitatLayout(order));
  f.put('desk', -6, MUSEUM.d / 2 - 5);
  f.look(-6, MUSEUM.d / 2 - 3.6, 'The visitors’ book', ...museumSummary(state));
  f.put('rug', 0, MUSEUM.d / 2 - 3.5, { colour: '#7a2a3a' });
}

/** What the visitors' book says: the collection in a few lines. */
export function museumSummary(state: CampaignState): string[] {
  const halls = galleries(state);
  const found = halls.reduce((sum, g) => sum + g.exhibits.filter((e) => e.found).length, 0);
  const total = halls.reduce((sum, g) => sum + g.exhibits.length, 0);
  const beasts = specimens(state);
  const met = beasts.filter((b) => b.beaten > 0).length;
  return [
    `${found} relics of ${total} are on their plinths. Each is the only one of its kind.`,
    `${met} kinds of beast of ${beasts.length} have been beaten and live in their habitats in the east hall.`,
    found === 0
      ? 'Only one name so far in the visitors’ book: Tindle’s, under “Curator (acting)”.'
      : 'The last visitor wrote: “Marvellous. Mind the plinths.” It is in the Headmaster’s hand.',
  ];
}

/** The room for a place: its size, look, furniture, things to use, and who is about. */
export function roomFor(spot: HubSpot, state: CampaignState): Room {
  const kinds = residentKinds(state);
  if (spot.kind === 'way') return placeFor(spot.id, state);
  if (spot.kind === 'vault') {
    const f = new Fitter(MUSEUM.w, MUSEUM.d, kinds);
    museum(f, state);
    return finish(f, LOOKS.vault ?? PLAIN);
  }
  const f = new Fitter(18, 12, kinds);
  if (spot.kind === 'cottage') {
    cottage(f);
    return finish(f, LOOKS.cottage ?? PLAIN);
  }
  if (spot.kind !== 'building') return finish(f, PLAIN);
  const level = Math.max(1, levelOf(state.buildings, spot.id));
  switch (spot.id) {
    case 'bunkhouse':
      bunkhouse(f, level);
      break;
    case 'nursery':
      nursery(f, level);
      break;
    case 'restWard':
      restWard(f, level);
      break;
    case 'nectarGarden':
      nectarGarden(f, level);
      break;
    case 'drillYard':
      drillYard(f, level);
      break;
    case 'sparringRing':
      sparringRing(f, level);
      break;
    case 'carryYard':
      carryYard(f, level);
      break;
    case 'tradingPost':
      tradingPost(f);
      break;
    case 'shipHold':
      shipHold(f, level);
      break;
    case 'thornKiln':
      thornKiln(f);
      break;
    default:
      hall(f, spot.id.replace('Hall', '') as SproutKind);
  }
  // Whoever is off duty wanders about: more as the building grows.
  f.wanderers(1 + Math.min(3, level), spot.id.length * 31 + level);
  return finish(f, LOOKS[spot.id] ?? PLAIN);
}

const PLACE_LOOKS: Record<ExpansionId, RoomLook> = {
  island: { floor: '#6f9a52', wall: '#3a7ab0', trim: '#d8c48a' },
  hill: { floor: '#7aa85a', wall: '#e8eef2', trim: '#8a8a7a' },
  tower: { floor: '#9a9080', wall: '#9ab8d8', trim: '#6a6258' },
};
const OUTDOOR: Record<ExpansionId, NonNullable<Room['outdoor']>> = {
  island: 'water',
  hill: 'fog',
  tower: 'sky',
};

/**
 * A place the home has grown into (I3), out of doors. Until its event is done it is not safe:
 * the brambles, the grazers or the jammed bell, and one thing to do about it. Then it is a
 * place to be, with its own things to do.
 */
export function placeFor(id: ExpansionId, state: CampaignState): Room {
  const f = new Fitter(26, 16, residentKinds(state));
  const safe = placeSafe(state, id);
  if (id === 'island') island(f, safe);
  else if (id === 'hill') hillGarden(f, safe);
  else towerCrown(f, safe);
  if (safe) {
    // The plot for the place's own building, on the right (the crown's left, clear of its bells).
    const x = id === 'tower' ? -9.5 : 9.5;
    const up = placeBuilding(state, id);
    f.put('placeBuilding', x, 1.6, up ? { building: up } : { solid: false });
    f.station(
      x,
      4,
      up ? `See to ${PLACE_BUILDINGS[up].name.replace(/^The /, 'the ')}` : 'Build on the plot',
      {
        kind: 'plot',
        place: id,
      },
    );
  }
  f.wanderers(safe ? 4 : 2, id.length * 17 + (safe ? 3 : 0));
  return { ...finish(f, PLACE_LOOKS[id]), outdoor: OUTDOOR[id] };
}

/** Shrubs round the edge, clear of the way in. */
function edgePlanting(f: Fitter, seed: number): void {
  for (let i = 0; i < 9; i++) {
    const x = f.left + 1.2 + ((i * 2.9 + seed) % (f.w - 2.4));
    f.put('shrub', x, f.back + 0.9, { seed: seed + i });
  }
  f.put('shrub', f.left + 0.9, -2, { seed: seed + 11 });
  f.put('shrub', f.right - 0.9, 1.5, { seed: seed + 12 });
}

function island(f: Fitter, safe: boolean): void {
  edgePlanting(f, 3);
  if (!safe) {
    // Brambles over everything but the landing: the island's old briar run wild.
    for (let i = 0; i < 14; i++) {
      const x = f.left + 3 + (i % 7) * 3.3;
      const z = f.back + 3 + Math.floor(i / 7) * 3.4 + (i % 2) * 0.8;
      f.put('bramble', x, z);
    }
    f.put('bramble', -4.5, 2.2);
    f.put('bramble', 4.5, 2.4);
    f.station(0, 3.4, 'Clear the brambles', {
      kind: 'clear',
      place: 'island',
      show: {
        motion: 'gather',
        burst: 'petals',
        colour: '#9ad36a',
        sound: 'crack',
        tx: 0,
        tz: 0.6,
      },
    });
    return;
  }
  f.put('pool', 5, -2.4, { colour: '#8a7a5a' });
  f.put('flowers', -6, -3.4);
  f.put('flowers', -8, 0.4);
  f.put('crate', f.right - 2.2, f.back + 2.6);
  f.put('crate', f.right - 3.3, f.back + 2.4);
  f.put('barrel', f.right - 2.4, f.back + 3.8);
  f.put('lamp', -2, 3.6);
  f.put('pathway', 0, 4.6, { w: 2, d: 3 });
  f.station(5, -0.2, 'Skip stones', { kind: 'game', game: 'stones' });
  f.look(
    f.right - 2.8,
    f.back + 5,
    'The old boathouse',
    'Someone kept a boat here once. The oars are still in the rack, and one has teeth marks.',
  );
  f.look(
    -7,
    -1.6,
    'Wild flowers',
    'They grew back the moment the brambles came out, as if they had been waiting.',
  );
}

function hillGarden(f: Fitter, safe: boolean): void {
  edgePlanting(f, 7);
  for (let i = 0; i < 4; i++) f.put('flowers', -9 + i * 3, -3.6, safe ? {} : { colour: '#6a5a3a' });
  if (!safe) {
    // Grazers up from the fog, at the beds: sacks of their stolen greens where they dropped them.
    f.put('sacks', -6, 0.4);
    f.put('sacks', 3, -0.6);
    f.put('bramble', 7.5, -2.2);
    f.station(-4.5, 2.6, 'Shoo the grazers', {
      kind: 'clear',
      place: 'hill',
      show: { motion: 'bop', burst: 'puff', colour: '#d8d0b8', sound: 'stomp', tx: -4.5, tz: -0.4 },
      fight: 'grazers',
    });
    return;
  }
  f.put('bell', 7, -2.6);
  f.put('table', -7.5, 1.6);
  f.put('chair', -9, 1.6);
  f.put('lamp', 3, 3.2);
  show(f, { x: 7, z: -0.8 }, 'Ring the wind bell', {
    motion: 'wake',
    burst: 'glow',
    colour: '#fff0a0',
    sound: 'tick',
    tx: 7,
    tz: -2.6,
  });
  f.look(
    f.left + 2,
    3.4,
    'The view',
    'Below, the fog lies over the grounds like milk in a saucer. The Kiln’s smoke comes up through it in a thread.',
    'Nothing that crawls can climb this far. Only the grazers, up out of the fog at dusk, and someone has to see them off.',
  );
  f.station(-1.6, 0.6, 'Guard the beds at dusk', { kind: 'game', game: 'grazers' });
  f.look(
    -6.2,
    -1.6,
    'The beds',
    'Mended, watered and fenced with string. A Sproutling has put a pebble at the end of each row, for luck.',
  );
}

function towerCrown(f: Fitter, safe: boolean): void {
  f.put('bell', 0, f.back + 2.4, { w: 1.6, d: 1.6 });
  if (!safe) {
    f.put('crate', -3, -1.4);
    f.put('barrel', 3.4, -0.6);
    f.put('crate', 6, -3);
    f.station(0, f.back + 4.4, 'Free the great bell', {
      kind: 'clear',
      place: 'tower',
      show: {
        motion: 'bop',
        burst: 'sparks',
        colour: '#ffd070',
        sound: 'knock',
        tx: 0,
        tz: f.back + 2.4,
      },
    });
    return;
  }
  f.put('coil', -7, -3);
  f.put('lamp', 7.5, 2.6);
  f.put('lamp', -7.5, 2.6);
  f.put('banner', 7, f.back + 0.3, { colour: '#c9a040' });
  show(f, { x: -7, z: -1 }, 'Wind the spring', {
    motion: 'gather',
    burst: 'sparks',
    colour: '#f0d020',
    sound: 'zap',
    tx: -7,
    tz: -3,
  });
  show(f, { x: 0, z: f.back + 4.4 }, 'Ring the great bell', {
    motion: 'wake',
    burst: 'glow',
    colour: '#ffe08a',
    sound: 'knock',
    tx: 0,
    tz: f.back + 2.4,
  });
  // The four bells of the Clock's tune, low to high, each in its own colour.
  BELL_COLOURS.forEach((colour, i) => f.put('bell', 3.4 + i * 1.3, -3, { colour }));
  f.station(5.35, -1.2, 'Ring the bells', { kind: 'game', game: 'bells' });
  f.look(
    f.right - 2.4,
    1.6,
    'The view from the crown',
    'The whole of the grounds, and past the lake the Quad, the Orchard and the Foundry’s chimneys.',
    'From up here it is plain the Clock was built to be seen from everywhere. Soon it will be heard, too.',
  );
}

function finish(f: Fitter, look: RoomLook): Room {
  return {
    w: f.w,
    d: f.d,
    look,
    props: f.props,
    stations: f.stations,
    sprouts: f.sprouts,
    entry: { x: 0, z: f.d / 2 - 1.2 },
  };
}

/** What the Warden walks round inside: the walls (the doorway left open) and solid furniture. */
export function roomSolids(room: Room): Box[] {
  const { w, d } = room;
  const side = (w - DOOR_WIDTH) / 2;
  return [
    { x: 0, z: -d / 2, w: w + 1, d: 0.6 },
    { x: -w / 2, z: 0, w: 0.6, d: d + 1 },
    { x: w / 2, z: 0, w: 0.6, d: d + 1 },
    { x: -(DOOR_WIDTH / 2 + side / 2), z: d / 2, w: side, d: 0.6 },
    { x: DOOR_WIDTH / 2 + side / 2, z: d / 2, w: side, d: 0.6 },
    ...room.props.filter((p) => p.solid).map((p) => ({ x: p.x, z: p.z, w: p.w, d: p.d })),
  ];
}

/** The nearest thing within reach inside, or null. */
export function stationNear(room: Room, x: number, z: number): Station | null {
  let best: Station | null = null;
  let bestDist = ROOM_REACH;
  for (const station of room.stations) {
    const dist = Math.hypot(station.x - x, station.z - z);
    if (dist < bestDist) {
      best = station;
      bestDist = dist;
    }
  }
  return best;
}

/** Whether the Warden has walked out through the door. */
export function outOfDoor(room: Room, x: number, z: number): boolean {
  return z > room.d / 2 - 0.45 && Math.abs(x) < DOOR_WIDTH / 2 + 0.2;
}
