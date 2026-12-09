import type { GustSpawn } from '../enemies/gustSystem';
import type { Lake, TerrainFeature } from './terrain';
import type { Gear } from '../captain/gear';
import type { EnemyKind } from '../enemies/enemyKinds';
import type { Box, Ledge, Point } from '../navigation/NavGrid';
import type { ShardVariant } from '../simulation/components';
import type { Difficulty } from '../core/difficulty';
import type { Squad, SproutKind } from '../workers/sprouts';
import type { BattleId, ChallengeId } from '../modes/modes';

/**
 * A field built for one challenge: which, its place in that challenge's list, and the test
 * player's measured result there, which sets Platinum. That is seconds to finish for the timed
 * challenges, Sproutlings at sunset for a Growing Season, and Sproutlings lost for a Trial.
 */
export interface ChallengeField {
  mode: ChallengeId;
  order: number;
  pace: number;
}

/** A seed pod lying in the field. */
/** Escort's guest (J1a): who, and the route they take, from where they wait to where they are going. */
export interface GuestSpawn {
  who: 'pip' | 'wick' | 'hob';
  /** What they are out for, in a few words, for the HUD: "measuring the stream". */
  errand: string;
  route: (Point & { stay?: number })[];
}

export interface PodSpawn extends Point {
  kind?: SproutKind;
}

/** A vent in the ground that bursts into flame every `period` seconds, starting `offset` seconds in. */
export interface VentSpawn extends Point {
  period: number;
  offset: number;
  /**
   * What the fire comes from, drawn as that thing: an iron grate over a pit (the default), a
   * furnace flue, a brazier, or a garden incinerator.
   */
  source?: 'grate' | 'flue' | 'brazier' | 'incinerator';
}

/** Two pylons that arc between `a` and `b` every `period` seconds, starting `offset` seconds in. */
export interface CoilSpawn {
  a: Point;
  b: Point;
  period: number;
  offset: number;
  /** What arcs: two coil pylons (the default), a snapped lamp-wire between lamp posts, or a fence wire. */
  source?: 'pylon' | 'lampWire' | 'fence';
  /** Dead: its fuse box broken on an earlier day of the story (see GateSpawn's `cuts`). */
  off?: boolean;
}

/** The look and sound of a lesson's setting. It changes nothing about the rules. */
export type LevelTheme =
  | 'meadow'
  | 'autumn'
  | 'marsh'
  | 'dusk'
  | 'cave'
  | 'terrarium'
  /** The Ice House grounds (C6): snow, frozen ponds, a low winter sun. */
  | 'winter'
  /** The Bell Tower rooftops (C6): slate, lead and sky, high over the Academy. */
  | 'rooftop';

/**
 * How a wall is drawn. Rules treat every wall alike. Besides rock, ruins, terrace cliffs and
 * parapets, a wall can be drawn as one of the garden's giant everyday objects (see
 * docs-design/ART_DIRECTION.md and src/game/rendering/kit.ts).
 */
export type WallLook =
  | 'rock'
  | 'ruin'
  | 'cliff'
  | 'parapet'
  | 'hedge'
  | 'brick'
  | 'flowerpot'
  | 'fence'
  | 'book'
  | 'tile'
  | 'root'
  | 'glass'
  | 'gear'
  /** A drop: no walking across, though a throw carries over. */
  | 'pit';

/** A giant everyday object placed for art only (see `LevelDefinition.props`). */
export type PropKind =
  | 'flowerpot'
  | 'watering-can'
  | 'trowel'
  | 'glove'
  | 'croquet-hoop'
  | 'button'
  | 'teacup'
  | 'acorn-cap'
  | 'conker'
  | 'spool'
  | 'pocket-watch'
  | 'thimble'
  | 'coin'
  | 'candle'
  | 'book-stack'
  | 'plant-label'
  | 'lily-pad'
  | 'gear';

export interface PropSpawn extends Point {
  kind: PropKind;
  /** Size relative to the prop's usual size (see the art direction's scale table). */
  scale?: number;
  /** Turn about the vertical, in radians. */
  turn?: number;
}

/** A solid box in the level, with how it should look. */
export interface Wall extends Box {
  look?: WallLook;
}

/** Raised ground. Its edges are cliffs except where a ramp or a ledge meets them. */
export interface Plateau extends Box {
  height: number;
}

/** A slope from the ground up to a plateau edge, rising toward (dx, dz). */
export interface Ramp extends Box {
  /** Height at the top, and at the foot (0 unless it starts on a lower plateau). */
  height: number;
  base?: number;
  dx: number;
  dz: number;
}

export interface TreasureSpawn extends Point {
  id: string;
  weight: number;
  /** Plain Sunshard by default. */
  variant?: ShardVariant;
  /** Rune shared with exactly one other treasure: both home within 10 s earns a bonus. */
  twin?: string;
  /** Buried: under a mound with a faint sparkle, until dug up by Sproutlings. */
  buried?: boolean;
}

/** A river crossing waiting to be built: a water box that becomes walkable once enough Span-logs arrive at its bank. */
export interface BridgeSpawn extends Box {
  bank: Point;
  needs: number;
  /** Already standing when the day begins: built on an earlier day of the story. */
  built?: boolean;
  /** Span-logs already laid at its bank on earlier days of the story. */
  laid?: number;
  /**
   * A sheet of pond ice instead of planks: standing from the start, it bears this much
   * carried weight-seconds before it cracks back into open water (and then wants logs).
   */
  ice?: number;
}

/** A beacon; `lit` when it was lit on an earlier day of the story and still burns. */
export interface BeaconSpawn extends Point {
  lit?: boolean;
}

export interface EnemySpawn extends Point {
  kind: EnemyKind;
  /** Weight of the Sunshard it drops when beaten. It counts towards the lesson's total. */
  drop?: number;
  /** Mounds only: something else buried inside. */
  reveals?: 'pod' | 'sap';
  /** Story only: a boss carrying a piece of the Warden's gear, kept for good once it is beaten. */
  gear?: Gear;
  /** Bosses only: how the ground round it changes as it reaches each phase (C7). */
  arena?: readonly ArenaShift[];
}

/**
 * A boss arena's change at a phase (C7): lakes rising or falling, belts set running, spark lines
 * put out. For the day only: the next morning the ground is as it was, unless the boss is beaten.
 */
export interface ArenaShift {
  /** The phase it comes with: 1 at the first threshold, 2 at the second. */
  phase: number;
  /** Lakes (indexes into `lakes`) and how far each rises (or, below zero, falls) from where it is. */
  lakes?: readonly { lake: number; by: number }[];
  /** Belts (indexes into `conveyors`) set running. */
  starts?: readonly number[];
  /** Spark lines (indexes into `coils`) put out. */
  cuts?: readonly number[];
}

/** A belt over a box of ground that carries what is on it in direction (dx, dz), a unit vector. */
export interface Conveyor extends Box {
  dx: number;
  dz: number;
  /** Jammed at the start: it carries nothing until a gate that `starts` it is broken. */
  stopped?: boolean;
}

/** A bramble wall across a path, with the health it takes to break. */
export interface GateSpawn extends Box {
  hp: number;
  /** Bramble by default; crystal gates are the Academy's own, grown over the old doorways. */
  /** `hidden`: a weak wall that looks like any other, but for a crack: a secret way in. */
  /** `sluice`: wooden boards holding a lake back; broken open, the lake drains (see `drains`). */
  /** `jam`: a cog wedged in a belt's drive; broken free, the belts it `starts` run again. */
  /** `fuse`: a fuse box feeding spark lines; broken open, the lines it `cuts` go dark. */
  style?: 'bramble' | 'crystal' | 'hidden' | 'fence' | 'pillar' | 'sluice' | 'jam' | 'fuse';
  /** Health it has left, when worn down on an earlier day of the story; `hp` otherwise. */
  left?: number;
  /** Broken open, it lowers a lake (an index into `lakes`) to this surface level, for good. */
  drains?: { lake: number; to: number };
  /** Broken open, it sets these conveyor belts (indexes into `conveyors`) running, for good. */
  starts?: readonly number[];
  /** Broken open, it puts out these spark lines (indexes into `coils`), for good. */
  cuts?: readonly number[];
}

/** A spot where a dewdrop falls every `period` seconds, starting `offset` seconds in. */
export interface DripSpawn extends Point {
  period: number;
  offset: number;
  /** Where the water falls from: a leaf overhead (the default), a leaking pipe, or a gutter. */
  source?: 'leaf' | 'pipe' | 'gutter';
}

/** A Glowcap that appears `at` seconds into the day and wilts `lifetime` seconds later. */
export interface BloomSpawn extends Point {
  weight: number;
  at: number;
  lifetime: number;
}

/** A Lanternroot boss, the three knots that shield it, and the shard it drops. */
export interface RootSpawn extends Point {
  knots: readonly Point[];
  drop: number;
}

export interface LevelDefinition {
  id: string;
  /** 1-based stage number stored in the save file. */
  stage: number;
  name: string;
  /** One or two sentences shown on the lesson list: what this lesson teaches. */
  brief: string;
  width: number;
  depth: number;
  dayLength: number;
  /**
   * Seconds into the day by which every Sunshard must be home, with no Sproutlings
   * lost, to earn Platinum. Set at the test player's best clear over all its styles, greedy and
   * expert (see EXPERT_STYLES), rounded up to the next second: Platinum means matching a strong
   * player who knows the map, and losing fewer Sproutlings than it does. `npm run balance` measures every lesson into
   * BALANCE.md.
   */
  platinumTime: number;
  /** Score that earns Platinum. Derived from `platinumTime`; see `withPar`. */
  parScore: number;
  /** Seconds into the day for Diamond: a clear well ahead of the bot. Derived; see `withPar`. */
  diamondTime: number;
  /** Score that earns Diamond. Derived from `diamondTime`; see `withPar`. */
  diamondScore: number;
  /** Scores for Gold, Silver and Bronze, paced off Platinum (see `pacedRanks`). Derived. */
  goldScore?: number;
  silverScore?: number;
  bronzeScore?: number;
  /** Normal, or Hard with the modifiers in core/difficulty. */
  difficulty: Difficulty;
  seed: number;
  startingWorkers: number;
  /** Which kinds the starting squad is made of; it must add up to `startingWorkers`. All Emberlings if absent. */
  squad?: Squad;
  /**
   * Story only: the growth (see `stageOf`) of each starting Sproutling, per kind, in the order
   * they are spawned. Missing entries are leaves.
   */
  squadGrowth?: Partial<Record<SproutKind, readonly number[]>>;
  /**
   * Story only: berry bushes. A berry carried home is brewed into a spray: an Emberberry into
   * Emberbrew, a Stillberry into Stillwater.
   */
  berries?: readonly (Point & { kind: 'ember' | 'still' })[];
  /** Story only: Dewdrops of nectar growing on plants, drunk by the first Sproutling to reach one. */
  dewdrops?: readonly Point[];
  captain: Point;
  kiln: Point;
  obstacles: Wall[];
  /** Raised ground, the slopes up to it, and the one-way drops off it. Walls are in `obstacles`. */
  plateaus?: Plateau[];
  /**
   * Terrain with depth (see `terrain.ts`): when present, the ground's height is part of the
   * rules, not only the picture. Applied on top of any plateaus and ramps.
   */
  terrain?: readonly TerrainFeature[];
  /** Water with depth over the terrain: lakes, ponds and rivers with a surface level. */
  lakes?: readonly Lake[];
  /** Story only: the day's weather (see campaign/weather.ts). */
  weather?: 'clear' | 'rain' | 'wind' | 'frost' | 'mist';
  /** Rain: every lake this much deeper where it is wet (its shore stays where it is). */
  waterRise?: number;
  /** Frost: the ponds are frozen over (no one enters deep water) until this many seconds in. */
  thawAt?: number;
  /** Story only: a dusk run (campaign/dusk.ts): the light is low and the beasts glow. */
  dusk?: boolean;
  ramps?: Ramp[];
  ledges?: Ledge[];
  treasures: TreasureSpawn[];
  /** Emberpods: light hauls that hatch into new workers. */
  /** Seed pods; each grows into Sproutlings of its kind (the lesson's most common kind if not given). */
  pods: PodSpawn[];
  /** Flame vents: they flare every `period` seconds. Only Emberlings walk through fire. */
  vents?: VentSpawn[];
  /** Conveyor belts: anything on one (hauls, Sproutlings on foot) is carried along it. */
  conveyors?: Conveyor[];
  /**
   * Story only: a telescope that, once looked through (the interact key beside it), shows
   * treasure hidden until then: the treasures listed in `reveals`.
   */
  telescope?: Point & { reveals: string[] };
  /**
   * Waterfalls, drawn only (the pool below is a lake): each pours off a cliff's lip at (x, z),
   * `w` wide, falling in direction (dx, dz) from the ground above to the water below.
   */
  falls?: readonly (Point & { w: number; dx: number; dz: number })[];
  /** Spark coils: a pair of pylons that arc across the gap between them now and then. Only Sparklings are safe. */
  coils?: CoilSpawn[];
  enemies: EnemySpawn[];
  /** Sprays the day starts with, outside the story (two Escort fields grant some). */
  items?: { emberbrew: number; stillwater: number };
  /** Glass floors over drops: walkable panes, drawn over the dark below (art only). */
  glassFloors?: { x: number; z: number; w: number; d: number }[];
  /**
   * Escort's second form (J1a): a person from the story to see along a route, instead of a relic.
   * They set off when the Warden comes to them, walk each leg while the Warden keeps close, and
   * stop `stay` seconds at a point to study or gather. Beasts come for them.
   */
  guest?: GuestSpawn;
  /** Escort: beasts that arrive during the day, each `at` seconds in (see Simulation.step). */
  ambushes?: (EnemySpawn & { at: number })[];
  gates?: GateSpawn[];
  drips?: DripSpawn[];
  blooms?: BloomSpawn[];
  /** A Lanternroot boss and its knots. */
  roots?: RootSpawn[];
  /** Water: blocks walking and hauling, never throwing. */
  water?: Box[];
  bridges?: BridgeSpawn[];
  /** Gust lanes (C6): wind in bursts that pushes everyone and everything in them downwind. */
  gusts?: GustSpawn[];
  /** Span-logs, carried to the nearest unbuilt bridge's bank. */
  logs?: Point[];
  /** Sapdrops: delivered to the Kiln, they speed up every haul for a while. */
  saps?: Point[];
  /** Beacons: cold until the Warden reaches them, then a second place to deliver hauls. */
  beacons?: BeaconSpawn[];
  theme: LevelTheme;
  /** A small door in the rock. Something is going on behind it. */
  secret?: Point;
  /** A way down: stepping on it finds the side lesson `to`, which can then be played. */
  descent?: Point & { to: string };
  /** Other ways down from the same field, each to its own floor: a choice of route (J1a). */
  descents?: (Point & { to: string })[];
  /** A side lesson: not part of the numbered run, opened by finding its way down. */
  side?: boolean;
  /** How walls without a `look` of their own are drawn. Art only: no rule reads it. */
  wallLook?: WallLook;
  /**
   * Giant everyday objects placed round the field for art only: no rule, test player or
   * fingerprint sees them. Keep them out of where anything walks or is carried.
   */
  props?: PropSpawn[];
  /** A challenge's own field; see `ChallengeField`. Lessons have none. */
  challenge?: ChallengeField;
  /** A battle arena: the battle it is built for (Marble Race, Bingo Race or Dandori Duel). */
  arena?: BattleId;
  /** No clock: the day lasts until its goal is met, or the player calls it. `dayLength` is 0. */
  untimed?: boolean;
  /**
   * An Expedition's caves, shallowest first: the field's way down leads to the first, and each
   * but the last has a way down to the next. Their treasure is the day's, counted with the
   * field's own (see `shardCount`); each is played as its own simulation (see Expedition).
   */
  floors?: readonly LevelSpec[];
}

/** A lesson as written, before its par score is derived. The theme defaults to its chapter's. */
export type LevelSpec = Omit<
  LevelDefinition,
  | 'parScore'
  | 'diamondTime'
  | 'diamondScore'
  | 'goldScore'
  | 'silverScore'
  | 'bronzeScore'
  | 'difficulty'
  | 'theme'
> & {
  theme?: LevelTheme;
};
