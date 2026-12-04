import type { CampaignState } from '../campaign/campaign';
import { levelOf, type BuildingId } from '../campaign/homeBase';
import type { EnemyKind } from '../enemies/enemyKinds';
import type { Box, Point } from '../navigation/NavGrid';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import type { HubSpot } from './layout';
import { galleries, specimens } from './museum';

/**
 * The insides of the buildings, as places to walk round: each room's furniture (what is drawn,
 * and what is solid), the Sproutlings found in it, and the things in it to use or look at. A
 * desk, a counter or a wardrobe opens the building's own page; most other things only have
 * something to say. Rooms are laid out about their own middle, the door in the middle of the
 * front wall (+z), which is left open toward the camera. Plain data; drawn by Interior.tsx.
 */

export type PropKind =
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
  | 'pen';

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
}

export type StationAct =
  /** The building's own page: building, shop or wardrobe. */
  | { kind: 'panel' }
  /** The field notes. */
  | { kind: 'notes' }
  /** Something to look at: a line at a time. */
  | { kind: 'look'; lines: readonly string[] }
  /** A relic on its plinth, shown on a placard while near. */
  | { kind: 'relic'; gallery: number; index: number }
  /** A beast on its pedestal, likewise. */
  | { kind: 'creature'; creature: EnemyKind };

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
  pen: [9, 5, true],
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
  desk(f, f.right - 2.6, f.front - 2.4, 'The hall’s register');
}

const TINT: Record<SproutKind, string> = {
  ember: '#d8402a',
  dew: '#3a7ae0',
  stone: '#8a8a96',
  spark: '#f0d020',
  thorn: '#6a3a9a',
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
  f.station(f.right - 1.6, f.back + 2.4, 'The wardrobe', { kind: 'panel' });
  f.station(-3, 2.8, 'Your field notes', { kind: 'notes' });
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
  f.look(
    f.left + 1.8,
    1.4,
    'The bookcase',
    '“A Warden’s First Year”, “Soil and Its Moods”, and a very thin book called “Beasts I Have Befriended”.',
  );
}

/**
 * The vault, as a museum: a long gallery of plinths for each section on the west side, and the
 * beasts' habitats on the east: a fenced pen for each kind, dressed after its home section,
 * where the beasts beaten in the story walk about. Bosses have the big pens along the back.
 */
export const MUSEUM = { w: 70, d: 40 } as const;
/** The plinths' spacing along a row, and the rows' places. */
const PLINTH_STEP = 1.2;
const ROW_START = -31.8;
const ROW_Z = -17.1;
const PER_ROW = 24;
/** The wall between the relic wing and the habitats. */
const WING_END = -1.2;
/** The habitats: the hall's west edge, the lanes between pens, and the two sizes of pen. */
const HALL_X = WING_END + 0.6;
const LANE = 2;
const PEN = { w: 9, d: 5 } as const;
const BOSS_PEN = { w: 4.6, d: 6.2 } as const;

/** Where a relic's plinth stands: its gallery's double row, and its place along it. */
export function plinthAt(gallery: number, index: number): Point {
  const face = Math.floor(index / PER_ROW);
  return {
    x: ROW_START + (index % PER_ROW) * PLINTH_STEP,
    z: ROW_Z + gallery * 4.6 + face * 1.1,
  };
}

/** Where a habitat lies and how big it is: bosses along the back, the rest in rows before. */
export function penAt(boss: boolean, index: number): Box {
  if (boss) {
    return {
      x: HALL_X + LANE + BOSS_PEN.w / 2 + index * (BOSS_PEN.w + LANE),
      z: -MUSEUM.d / 2 + 0.6 + BOSS_PEN.d / 2,
      w: BOSS_PEN.w,
      d: BOSS_PEN.d,
    };
  }
  const col = index % 3;
  const row = Math.floor(index / 3);
  return {
    x: HALL_X + LANE + PEN.w / 2 + col * (PEN.w + LANE),
    z: -MUSEUM.d / 2 + 0.6 + BOSS_PEN.d + LANE + PEN.d / 2 + row * (PEN.d + LANE),
    w: PEN.w,
    d: PEN.d,
  };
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
  const beasts = specimens(state);
  let bosses = 0;
  let others = 0;
  for (const specimen of beasts) {
    const pen = penAt(specimen.boss, specimen.boss ? bosses++ : others++);
    f.put('pen', pen.x, pen.z, {
      w: pen.w,
      d: pen.d,
      creature: specimen.kind,
      home: specimen.home,
    });
    // The placard on the lane in front of the pen.
    f.station(
      pen.x,
      pen.z + pen.d / 2 + 0.7,
      specimen.name,
      { kind: 'creature', creature: specimen.kind },
      true,
    );
  }
  f.put('desk', -6, 15);
  f.look(-6, 16.4, 'The visitors’ book', ...museumSummary(state));
  f.put('rug', 0, 16.5, { colour: '#7a2a3a' });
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
