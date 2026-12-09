import { updateCaptain } from '../captain/captainSystem';
import type { CastawayId, FieldCastaway } from '../story/castaways';

import type { Gear } from '../captain/gear';
import { DEEP, heightFieldOf, waterCells, type HeightField } from '../world/terrain';
import { updateCarrying } from '../carry/carrySystem';
import { NO_INPUT, type InputState } from '../commands/input';
import { CAPTAIN, ESCORT, KILN, SIM_DT, WORKER } from '../core/config';
import { makeGuest, updateGuest, type Guest } from './guest';
import { createMover, moveAgent, steerTo } from '../navigation/steering';
import type { Conveyor, GateSpawn, TreasureSpawn } from '../world/levelTypes';
import { HARD } from '../core/difficulty';
import { EcsWorld, type Entity, type Store } from '../core/ecs';
import { Rng } from '../core/rng';
import { updateEnemies } from '../enemies/enemySystem';
import { updateDrips } from '../enemies/dripSystem';
import { updateVents } from '../enemies/ventSystem';
import { updateGusts } from '../enemies/gustSystem';
import { updateHazards } from '../enemies/hazardSystem';
import { updateBlooms } from '../carry/bloomSystem';
import { applySeparation } from '../flocking/separation';
import { updateKiln } from '../kiln/kilnSystem';
import { updateConveyors } from '../world/conveyorSystem';
import { TRACK_EVERY } from '../modes/timeAttack';
import { updateDewdrops } from '../workers/growth';
import { emptyFog, reveal } from '../campaign/fog';
import type { Ability } from '../campaign/upgrades';
import { NavGrid, type Box, type Point } from '../navigation/NavGrid';
import { FlowField } from '../pathfinding/flowField';
import { updateSelection, updateThrowing } from '../throwing/throwSystem';
import { updateWhistle } from '../whistle/whistleSystem';
import { dismissSquad, removeWorker, rushSquad, sendCrew, type DeathCause } from '../workers/squad';
import { updateWorkers } from '../workers/workerSystem';
import { shardCount, type LevelDefinition } from '../world/level';
import { Beacon, updateBeacons } from '../carry/beacon';
import { BridgeSite } from '../carry/bridgeSite';
import {
  spawnEnemy,
  spawnLog,
  spawnPod,
  spawnSap,
  spawnTreasure,
  spawnWorker,
  spawnBerry,
} from '../world/spawn';
import type {
  Captain,
  Carryable,
  CarryKind,
  Enemy,
  Hazard,
  Kiln,
  Transform,
  Worker,
} from './components';
import type { EnemyKind } from '../enemies/enemyKinds';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import type { HaulJingle, SimEvent, SimEventType } from './events';

/** How close the Warden must come to someone held by a boss to bring them away. */
export const FIND_REACH = 2.2;

/** The sprays and the second Warden: how long, how far, and when two Wardens merge. */
const ITEM = { brewSeconds: 20, stillSeconds: 8, stillRange: 12, mergeRange: 3 } as const;
/** Emberbrew's boost to walking and to striking. */
/** How close the Warden must stand to the Kiln to call Sproutlings out or send them in. */
/** How far (in path length) the squad's way to its Warden is worked out. */
const SQUAD_FIELD_REACH = 80;

export const KILN_REACH = 6;

export const BREW = { speed: 4 / 3, attack: 1.5 } as const;
import { PhysicsWorld } from './physics';

/** The starting squad as a list of kinds: the lesson's make-up, or all Emberlings. */
export function startingKinds(level: LevelDefinition): SproutKind[] {
  if (!level.squad) return Array.from({ length: level.startingWorkers }, () => 'ember' as const);
  return SPROUT_KINDS.flatMap((kind) =>
    Array.from({ length: level.squad?.[kind] ?? 0 }, () => kind),
  );
}

/**
 * How a day ended. `allCollected`: the mode's goal is met (every Sunshard home, or everything
 * collected). `endedEarly`: the player called the day from the pause menu. `decided`: a battle
 * was won or lost before the clock ran out.
 */
export type DayEnd =
  | 'timeUp'
  | 'allCollected'
  | 'captainDown'
  | 'wipedOut'
  | 'endedEarly'
  | 'decided'
  | 'relicDropped'
  | 'guestLost';

/**
 * When a day ends on its own, besides the clock and disasters: once every Sunshard is home
 * (the story), once everything is collected (every Sunshard home, every beast defeated and its
 * carcass home), or only when the clock runs out.
 */
export type EndsWhen = 'shards' | 'everything' | 'clock';

/** One haul delivered: what it was, for the modes that score or tick off particular things. */
export interface Delivery {
  kind: CarryKind;
  /** Treasure id, or the carcass's beast. */
  id: string;
  from: EnemyKind | null;
  weight: number;
  time: number;
}

export interface SimOptions {
  /** A cave entered from the surface; see `Simulation.visit`. */
  visit?: boolean;
  endsWhen?: EndsWhen;
  /** Whether the Kiln grows new Sproutlings. Off for a fixed-squad trial. */
  growth?: boolean;
  /**
   * The story: Sproutlings start inside the Kiln to be called out, new ones go in there the same
   * way, and beaten beasts drop Dewdrops that grow them. Off everywhere paces are measured.
   */
  story?: boolean;
  /** Story only: the Great Clock's gifts in force today (see campaign/upgrades.ts). */
  abilities?: ReadonlySet<Ability>;
  /** The Warden's gear (story only): what it turns aside from the Warden. */
  gear?: ReadonlySet<Gear>;
  /** Each lake's surface level as the story left it; absent: the level's own. */
  lakeLevels?: readonly number[];
  /** Story only: what the Warden had already seen of this section; marked further as they go. */
  explored?: Uint8Array;
  /** Story only: sprays brought along. */
  items?: { emberbrew: number; stillwater: number };
  /** Story only: how the home base's training has each kind walking, striking and carrying. */
  boost?: SproutBoost;
  /** Story only: how many Sproutlings the field holds today (the home base's Bunkhouse). */
  fieldLimit?: number;
  /** Story only: people held by the section's boss, to be found (story/castaways.ts). */
  castaways?: readonly FieldCastaway[];
  /**
   * Local co-op: a second Warden played by a second player at the same time, with half the
   * squad. Each step takes both players' inputs (see `step`).
   */
  coop?: boolean;
}

/** Multipliers on each kind's walking, striking and carrying, from the story's home base. */
export interface SproutBoost {
  speed: Record<SproutKind, number>;
  attack: Record<SproutKind, number>;
  carry: Record<SproutKind, number>;
}

const evenly = (): Record<SproutKind, number> =>
  Object.fromEntries(SPROUT_KINDS.map((kind) => [kind, 1])) as Record<SproutKind, number>;

/** No boost at all: every mode but the story. */
export const NO_BOOST: SproutBoost = { speed: evenly(), attack: evenly(), carry: evenly() };

/** What one Warden carries that the other does not: kept for the Warden not being stepped. */
interface WardenSide {
  x: number;
  z: number;
  facing: number;
  state: Captain;
  cursorX: number;
  cursorZ: number;
  selected: SproutKind;
}

export interface SimStats {
  treasureValue: number;
  treasuresCollected: string[];
  treasuresTotal: number;
  workersLost: number;
  /** Sproutlings lost today, by what took them (J6): for the day's card. */
  lostTo: Record<DeathCause, number>;
  /** Story only: berries carried home today, by kind. */
  berries: { ember: number; still: number };
  enemiesDefeated: number;
  /** Kinds of beast beaten today. */
  beatenKinds: string[];
  bossesDefeated: string[];
  bloomsCollected: number;
  /** Seconds into the day at which each Sunshard arrived, in order: the day's splits. */
  deliveryTimes: number[];
  /** Longest run of deliveries each within CHAIN.window of the last. */
  bestChain: number;
  /** Optional treasure taken: Glowcaps home, twin pairs paid, Dewglass home whole, and points. */
  bonus: {
    glowcaps: number;
    glowcapPoints: number;
    twins: number;
    twinPoints: number;
    dewglass: number;
    dewglassPoints: number;
  };
  /** Sproutlings the Kiln was given to grow today. */
  grown: number;
  /** Sproutlings whistled out of fire or water in time. */
  rescued: number;
  /** Story: sprouts plucked from the ground, and beasts poisoned by a Thornling they bit. */
  plucked: number;
  poisoned: number;
  /** Sproutlings lost to fire or water. */
  perilLosses: number;
  /** Every haul delivered, in order. */
  deliveries: Delivery[];
  /** Total weight of treasure, carcasses and Glowcaps delivered (not pods, Sap or logs). */
  weightDelivered: number;
}

export interface WorkerCounts {
  total: number;
  squad: number;
  idle: number;
  working: number;
}

/**
 * The whole game state plus the fixed-step update. It has no rendering or DOM
 * dependencies: the same inputs always produce the same day.
 * `initPhysics()` must have resolved before constructing one.
 */
/** How often the day's timeline is noted, in steps: every five seconds. */
export const TIMELINE_EVERY = 300;
/** How often idle hands are counted, in steps. */
const WORKLOAD_EVERY = 30;
/** How far from the Kiln a practice puzzle may be set. */
const PRACTICE_REACH = 60;

/** What an Icebuck weighs on pond ice, standing (charging, four times as much). */
const ICEBUCK_WEIGHT = 4;
/** Seconds an Icebuck flounders after going through the ice. */
export const ICEBUCK_FLOUNDER = 7;

export class Simulation {
  readonly ecs = new EcsWorld();
  readonly transforms: Store<Transform> = this.ecs.createStore();
  readonly workers: Store<Worker> = this.ecs.createStore();
  readonly carryables: Store<Carryable> = this.ecs.createStore();
  readonly enemies: Store<Enemy> = this.ecs.createStore();
  readonly hazards: Store<Hazard> = this.ecs.createStore();
  /** What happened during the most recent step. Cleared at the start of the next. */
  readonly events: SimEvent[] = [];

  /** True on Hard: tougher, faster enemies and lethal drips (see core/difficulty). */
  readonly hard: boolean;
  readonly captainMaxHp: number;
  /** Bridge sites, in the lesson's order. */
  readonly bridges: BridgeSite[];
  /** Beacons, in the lesson's order: second drop-offs once the Warden lights them. */
  readonly beacons: Beacon[];
  /** Where the next new Emberlings appear: the Kiln, or the beacon that took the last pod. */
  readonly hatchAt: Point;
  /** Seconds of Sap left; while positive every haul moves faster. */
  sapTimer = 0;
  /** Story only: photos taken today, each kind's goals met (see story/photos.ts). */
  readonly photos: Record<string, string[]> = {};
  /** When the field camera has wound on for the next photo. */
  photoReadyAt = 0;
  /** Where Glowcaps wilted unlifted today: a Glowbumble can bring one back (see beasts.ts). */
  readonly wilted: { x: number; z: number; weight: number }[] = [];
  /** Deliveries in the current chain, and when the last one arrived. */
  chain = 0;
  lastDelivery = -Infinity;
  /** Twins that arrived alone, waiting for their partner. */
  readonly twinArrivals = new Map<string, { time: number; value: number }>();
  /** Every solid box: the lesson's walls, water, unbuilt bridges, and gates not yet broken. */
  readonly walls: Box[];
  readonly nav: NavGrid;
  /**
   * The same ground for those who wade: walls and gates are solid, water is not. Dewlings
   * walk and carry on it; anyone else in the water (thrown there, or whistled out) uses it
   * only to scramble back to the bank.
   */
  readonly wadeWalls: Box[];
  readonly wadeNav: NavGrid;
  /** The level's terrain with depth, if it has one (see `terrain.ts`). */
  readonly terrain: HeightField | null;
  /** Frost: the ponds are frozen over, and no one enters deep water, until the thaw. */
  frozen = false;
  /** Whether each conveyor belt is running (see `startBelts`). */
  beltRunning: boolean[] = [];
  /** Whether each spark line is live (see `cutCoils`). */
  coilLive: boolean[] = [];
  /** Each lake's surface level now (see `setLakeLevel`). */
  readonly lakeLevels: number[];
  /** Per cell: the water's depth band (0 dry, 1 shallow, 2 deep) and its surface, or null. */
  water: { depth: Uint8Array; surface: Float32Array } | null = null;
  /** Shortest wading paths to the Kiln, for a crew of Dewlings. */
  readonly wadeKilnField: FlowField;
  /** The kind of Sproutling the Warden throws next. */
  selected: SproutKind;
  readonly physics: PhysicsWorld;
  readonly rng: Rng;
  /** Shortest paths to the Kiln, followed by hauls. */
  readonly kilnField: FlowField;
  /** Shortest paths to the captain, followed by the squad. */
  readonly squadField: FlowField;
  /** Counts changes to the walking grid (a wall gone, a lake lowered), for fields kept elsewhere. */
  navVersion = 0;

  readonly captain: Entity;
  readonly captainTransform: Transform;
  readonly captainState: Captain = {
    hp: CAPTAIN.maxHp,
    invuln: 0,
    throwCooldown: 0,
    throwLatched: false,
    whistleRadius: 0,
  };
  /** Walkable point nearest the captain; where the squad gathers. */
  readonly anchor: Point;
  readonly cursor: Point;
  readonly kiln: Kiln = { queue: [], spawnTimer: 0 };
  /**
   * Every kind of Sproutling that has been part of the day: those it started with, those its
   * seed pods grow, and any that came down from above. The Kiln never lets one of them die out.
   */
  readonly knownKinds = new Set<SproutKind>();

  readonly stats: SimStats;
  squadSize = 0;
  timeLeft: number;
  tick = 0;
  ended: DayEnd | null = null;
  /** Bumped whenever a haul, enemy or glob is created or destroyed, so renderers can resync. */
  entityVersion = 0;

  /**
   * True for a cave entered from the surface: it keeps no clock (the surface's is stopped
   * while the Warden is below), and it has a way back up where the Warden arrives.
   */
  readonly visit: boolean;
  readonly endsWhen: EndsWhen;
  /** Whether the Kiln grows new Sproutlings from pods and carcasses. */
  readonly growth: boolean;
  /** A day with no clock (see `LevelDefinition.untimed`): only its goal or the player ends it. */
  readonly untimed: boolean;
  /** The story's growing and plucking (see `SimOptions.story`). */
  readonly story: boolean;
  /** The Great Clock's gifts in force today; always empty outside the story. */
  readonly abilities: ReadonlySet<Ability>;
  readonly gear: ReadonlySet<Gear>;
  /** Story only: the fog-of-war map of what the Warden has seen (see campaign/fog.ts). */
  readonly explored: Uint8Array | null;
  /**
   * Story only, once the Clock grants it: the second Warden. One is played (`activeWarden`);
   * the other stands at `otherWarden` with their own squad. Null for a day with one Warden,
   * which is every day outside the story: nothing below changes anything then.
   */
  otherWarden: { x: number; z: number } | null = null;
  /**
   * Where the Warden not in play is walking by themself (sent from the map before the switch),
   * with their squad behind them; null while they stand.
   */
  otherGoal: { x: number; z: number } | null = null;
  private readonly otherMover = createMover();
  private readonly otherDir = { x: 0, z: 0 };
  activeWarden = 0;
  /**
   * Story only: people held by a boss (I8). Each is found when the Warden walks up to them
   * with the boss beaten; `found` lists them in the order they were found today.
   */
  castaways: (FieldCastaway & { found: boolean })[] = [];
  readonly found: CastawayId[] = [];
  /** Story only: sprays in hand today, and seconds left of an Emberbrew. */
  readonly items = { emberbrew: 0, stillwater: 0 };
  brewTimer = 0;
  /** Whether the Warden throws whoever stands nearest, whatever their kind. */
  throwAny = false;
  /** Whether the squad walks sorted by kind, each kind in its own group behind the Warden. */
  squadSorted = false;
  /** Escort: how many of the level's ambushes have arrived. */
  private ambushed = 0;
  /**
   * Escort (J1a): the relic, when it was first lifted (the beasts come out then, and the ambushes
   * are timed from it), the path distance home it set off from, the farthest share of that way it
   * has come (0 to 1), and how long it has lain unlifted since it set off. Null on other days.
   */
  readonly escort: {
    relic: Entity | null;
    started: number | null;
    from: number;
    best: number;
    down: number;
  } | null;
  /** Escort's second form (J1a): the person seen along a route, on a field that has one. */
  readonly guest: Guest | null;
  /** Escort: the field's beasts, kept back until the relic is lifted. */
  private heldBeasts: LevelDefinition['enemies'] = [];
  /** Local co-op: whether both Wardens are played at once, and the one not being stepped. */
  readonly coop: boolean;
  private partner: WardenSide | null = null;
  /** Worker-seconds spent idle and in all, sampled through the day: the share left idle. */
  readonly workload = { idle: 0, all: 0 };
  /** Story only: whether the guided morning's fence was standing, and has been opened. */
  fenceUp = false;
  fenceOpened = false;
  /** The Warden's path through the day, (x, z) every TRACK_EVERY steps: a best run's ghost. */
  readonly track: number[] = [];
  /** The day as it went, every TIMELINE_EVERY steps: Sproutlings on the field and hauls home. */
  readonly timeline: { field: number[]; home: number[] } = { field: [], home: [] };
  /** Treasure the telescope has yet to show, and whether it has been looked through today. */
  readonly hiddenTreasures: TreasureSpawn[] = [];
  telescopeAimed = false;
  /** Dewdrops lying on the field, waiting to be drunk. */
  readonly dewdrops: Point[];
  /**
   * The story's Sproutlings waiting inside the Kiln, called out by the Warden standing at it
   * (`callOut`) and sent back in (`sendIn`). They are safe there at sunset.
   */
  readonly kilnStore: { kind: SproutKind; growth: number }[] = [];
  /** Each kind's walking, striking and carrying (the story's home base; even everywhere else). */
  readonly boost: SproutBoost;
  /** How many Sproutlings the field holds: `WORKER.maxOnField`, or less early in the story. */
  readonly fieldLimit: number;
  /** Recent losses, newest last, for drawing each one's last moment (never read by the rules). */
  readonly fallen: { x: number; z: number; kind: SproutKind; cause: DeathCause; tick: number }[] =
    [];

  constructor(
    readonly level: LevelDefinition,
    options: SimOptions = {},
  ) {
    this.visit = options.visit ?? false;
    this.endsWhen = options.endsWhen ?? 'shards';
    this.growth = options.growth ?? true;
    this.untimed = level.untimed ?? false;
    this.story = options.story ?? false;
    // The story brings its own sprays; a field may grant some of its own.
    this.items.emberbrew = this.story
      ? (options.items?.emberbrew ?? 0)
      : (level.items?.emberbrew ?? 0);
    this.items.stillwater = this.story
      ? (options.items?.stillwater ?? 0)
      : (level.items?.stillwater ?? 0);
    this.abilities = this.story ? (options.abilities ?? new Set()) : new Set();
    this.gear = this.story || this.visit ? (options.gear ?? new Set()) : new Set();
    this.boost = this.story ? (options.boost ?? NO_BOOST) : NO_BOOST;
    this.fieldLimit = this.story
      ? Math.min(WORKER.maxOnField, options.fieldLimit ?? WORKER.maxOnField)
      : WORKER.maxOnField;
    this.explored = this.story ? (options.explored ?? emptyFog(level)) : null;
    this.dewdrops = [];
    this.hard = level.difficulty === 'hard';
    this.fenceUp = (level.gates ?? []).some((gate) => gate.style === 'fence');
    this.captainMaxHp = this.hard ? HARD.captainHp : CAPTAIN.maxHp;
    this.captainState.hp = this.captainMaxHp;
    this.walls = [
      ...level.obstacles,
      ...(level.gates ?? []),
      ...(level.water ?? []),
      ...(level.bridges ?? []).filter((bridge) => !bridge.built && !bridge.ice),
    ];
    this.nav = new NavGrid(level.width, level.depth, this.walls);
    this.nav.setLedges(level.ledges ?? []);
    this.wadeWalls = [...level.obstacles, ...(level.gates ?? [])];
    this.wadeNav = new NavGrid(level.width, level.depth, this.wadeWalls);
    this.wadeNav.setLedges(level.ledges ?? []);
    // Terrain with depth: both grids judge moves by the ground.
    this.terrain = heightFieldOf(level);
    this.nav.setTerrain(this.terrain);
    this.wadeNav.setTerrain(this.terrain);
    // Water with depth: lakes over the terrain, at the levels the story left them (or their own).
    this.lakeLevels = (level.lakes ?? []).map((lake, i) => options.lakeLevels?.[i] ?? lake.surface);
    this.frozen = level.thawAt !== undefined && (level.lakes ?? []).length > 0;
    this.refreshWater();
    this.beltRunning = (level.conveyors ?? []).map((belt) => !belt.stopped);
    this.coilLive = (level.coils ?? []).map((coil) => !coil.off);
    this.nav.setBelts(this.runningBelts());
    this.wadeNav.setBelts(this.runningBelts());
    this.wadeKilnField = new FlowField(this.wadeNav, true);
    this.wadeKilnField.compute(this.wadeNav.cellIndexAt(level.kiln.x, level.kiln.z));
    this.physics = new PhysicsWorld(level.width, level.depth, this.walls, level.captain, SIM_DT);
    this.rng = new Rng(level.seed);
    this.kilnField = new FlowField(this.nav, true);
    this.kilnField.compute(this.nav.cellIndexAt(level.kiln.x, level.kiln.z));
    // Followers are never far behind: the field need not spread over the whole of a big field.
    this.squadField = new FlowField(this.nav, false, SQUAD_FIELD_REACH);
    this.bridges = (level.bridges ?? []).map((bridge) => {
      const site = new BridgeSite(bridge, bridge.bank, bridge.needs, this.nav);
      if (bridge.ice) {
        site.ice = bridge.ice;
        site.built = true;
      } else if (bridge.built) {
        site.built = true;
        site.delivered = bridge.needs;
      } else {
        site.delivered = Math.min(bridge.needs - 1, bridge.laid ?? 0);
      }
      return site;
    });
    this.beacons = (level.beacons ?? []).map((spot) => {
      const beacon = new Beacon(
        spot.x,
        spot.z,
        this.nav,
        (level.water ?? []).length > 0 || (level.bridges ?? []).length > 0 ? this.wadeNav : null,
      );
      beacon.lit = spot.lit ?? false;
      return beacon;
    });
    this.hatchAt = { ...level.kiln };
    this.timeLeft = level.dayLength;
    this.stats = {
      treasureValue: 0,
      treasuresCollected: [],
      treasuresTotal: shardCount(level),
      workersLost: 0,
      lostTo: { fire: 0, water: 0, shock: 0, crushed: 0, eaten: 0 },
      enemiesDefeated: 0,
      berries: { ember: 0, still: 0 },
      beatenKinds: [],
      bossesDefeated: [],
      bloomsCollected: 0,
      deliveryTimes: [],
      bestChain: 0,
      bonus: {
        glowcaps: 0,
        glowcapPoints: 0,
        twins: 0,
        twinPoints: 0,
        dewglass: 0,
        dewglassPoints: 0,
      },
      grown: 0,
      rescued: 0,
      plucked: 0,
      poisoned: 0,
      perilLosses: 0,
      deliveries: [],
      weightDelivered: 0,
    };

    this.captain = this.ecs.create();
    this.captainTransform = this.transforms.set(this.captain, {
      x: level.captain.x,
      y: 0,
      z: level.captain.z,
      facing: 0,
    });
    this.anchor = { ...level.captain };
    if (this.explored) reveal(this.explored, level, level.captain.x, level.captain.z);
    this.coop = options.coop === true;
    if (this.abilities.has('secondWarden') || this.coop) {
      // The second Warden starts beside the Kiln, ready to be switched to.
      this.otherWarden = this.nav.nearestWalkable(level.kiln.x + 4, level.kiln.z + 4);
    }
    this.cursor = { ...level.captain };

    const kinds = startingKinds(level);
    const seen: Partial<Record<SproutKind, number>> = {};
    kinds.forEach((kind, i) => {
      const nth = seen[kind] ?? 0;
      seen[kind] = nth + 1;
      const growth = level.squadGrowth?.[kind]?.[nth] ?? 0;
      const angle = (i / kinds.length) * Math.PI * 2;
      if (this.story) {
        // The story's squad waits inside the Kiln, to be called out by the Warden.
        this.kilnStore.push({ kind, growth });
        return;
      }
      const spot = this.nav.nearestWalkable(
        level.captain.x + Math.sin(angle) * 1.5,
        level.captain.z + Math.cos(angle) * 1.5,
      );
      spawnWorker(this, spot.x, spot.z, 'follow', kind, growth);
    });
    this.selected = kinds[0] ?? 'ember';
    // Co-op: every other Sproutling of the starting squad goes with the second player.
    if (this.coop) {
      let i = 0;
      for (const [, worker] of this.workers.entries()) if (i++ % 2 === 1) worker.party = 1;
    }
    if (this.story) {
      (level.berries ?? []).forEach((berry, index) => spawnBerry(this, berry, index, berry.kind));
      for (const drop of level.dewdrops ?? [])
        this.dewdrops.push(this.nav.nearestWalkable(drop.x, drop.z));
    }
    // Treasure shown only by the telescope waits until it is looked through.
    const hidden = new Set(level.telescope?.reveals ?? []);
    for (const treasure of level.treasures) {
      if (hidden.has(treasure.id)) this.hiddenTreasures.push(treasure);
      // Buried treasure lies under a mound until the mound is dug.
      else if (treasure.buried)
        spawnEnemy(this, treasure.x, treasure.z, 'mound', { buried: treasure });
      else spawnTreasure(this, treasure);
    }
    level.pods.forEach((pod, index) => spawnPod(this, pod, index, pod.kind));
    for (const pod of level.pods) if (pod.kind) this.knownKinds.add(pod.kind);
    (level.logs ?? []).forEach((log, index) => spawnLog(this, log, index));
    (level.saps ?? []).forEach((sap, index) => spawnSap(this, sap, index));
    // People to find, stood on open ground beside the beast that holds them.
    this.castaways = this.story
      ? (options.castaways ?? []).map((who) => ({
          ...who,
          ...this.nav.nearestWalkable(who.x, who.z),
          found: false,
        }))
      : [];
    // An Escort starts with time to prepare: its beasts come out when the relic is lifted.
    const escorting = level.challenge?.mode === 'escort';
    this.escort = escorting
      ? { relic: this.findRelic(), started: null, from: 0, best: 0, down: 0 }
      : null;
    if (escorting) this.heldBeasts = level.enemies;
    this.guest = escorting && level.guest ? makeGuest(level.guest) : null;
    (escorting ? [] : level.enemies).forEach((enemy, spawn) => {
      spawnEnemy(this, enemy.x, enemy.z, enemy.kind, {
        drop: enemy.drop ?? 0,
        reveals: enemy.reveals,
        spawn,
      });
    });
    (level.gates ?? []).forEach((gate, spawn) => {
      const enemy = spawnEnemy(this, gate.x, gate.z, 'gate', { hp: gate.hp, shape: gate, spawn });
      // A gate worn down on an earlier day of the story starts the day as damaged as it was.
      if (gate.left !== undefined) this.enemies.require(enemy).hp = Math.min(gate.hp, gate.left);
    });
    for (const root of level.roots ?? []) {
      const core = spawnEnemy(this, root.x, root.z, 'lanternroot', { drop: root.drop });
      for (const knot of root.knots) spawnEnemy(this, knot.x, knot.z, 'rootknot', { parent: core });
    }
  }

  /** Seconds since the day began. */
  get elapsed(): number {
    return this.tick * SIM_DT;
  }

  /**
   * `elapsed` as it was one step ago. Computed the same way, so it matches the previous
   * step's `elapsed` exactly; timers that fire "when a time is crossed" rely on that.
   */
  get previousElapsed(): number {
    return (this.tick - 1) * SIM_DT;
  }

  /** What a Warden does with a step's input: walk, aim, whistle, throw, dismiss, charge. */
  private wardenPhase(input: InputState, dt: number): void {
    updateSelection(this, input);
    updateCaptain(this, input, dt);
    updateBeacons(this);
    updateWhistle(this, input, dt);
    updateThrowing(this, input, dt);
    if (input.dismiss) dismissSquad(this);
    if (input.rush) rushSquad(this);
  }

  /**
   * Co-op: puts the other Warden in the first's place for their turn (position, hearts, aim,
   * chosen kind, whistle), keeping the first's aside, and the other way round. The world sees
   * one Warden at a time; the one aside stands where they are, their squad round them.
   */
  private swapSides(): void {
    const here: WardenSide = {
      x: this.captainTransform.x,
      z: this.captainTransform.z,
      facing: this.captainTransform.facing,
      state: { ...this.captainState },
      cursorX: this.cursor.x,
      cursorZ: this.cursor.z,
      selected: this.selected,
    };
    const other = this.otherWarden;
    if (!other) return;
    const side = this.partner ?? {
      x: other.x,
      z: other.z,
      facing: 0,
      state: { ...this.captainState, whistleRadius: 0, throwCooldown: 0, throwLatched: false },
      cursorX: other.x,
      cursorZ: other.z,
      selected: this.selected,
    };
    this.captainTransform.x = side.x;
    this.captainTransform.z = side.z;
    this.captainTransform.facing = side.facing;
    Object.assign(this.captainState, side.state);
    this.cursor.x = side.cursorX;
    this.cursor.z = side.cursorZ;
    this.selected = side.selected;
    this.physics.placeCaptain(this.captainTransform);
    this.partner = here;
    this.otherWarden = { x: here.x, z: here.z };
    this.activeWarden = 1 - this.activeWarden;
    // The squad's way to its Warden follows whoever is in place.
    const anchor = this.nav.nearestWalkable(this.captainTransform.x, this.captainTransform.z);
    this.anchor.x = anchor.x;
    this.anchor.z = anchor.z;
    this.squadField.target(this.nav.cellIndexAt(anchor.x, anchor.z));
  }

  /** Co-op: the second player's Warden takes a hit (no knock-back: they are not in play). */
  hurtPartner(): void {
    if (!this.coop || !this.otherWarden) return;
    // Before their first turn their side is not yet set aside: take it as it starts.
    if (!this.partner) {
      this.swapSides();
      this.swapSides();
    }
    const side = this.partner;
    if (!side || side.state.invuln > 0) return;
    side.state.hp--;
    side.state.invuln = CAPTAIN.invulnTime;
    this.emit('captainHurt', side.x, side.z);
    if (side.state.hp <= 0) this.ended = 'captainDown';
  }

  /** Co-op: where the second player's Warden is, and how they stand, between steps. */
  get partnerWarden(): { x: number; z: number; hp: number; selected: SproutKind } | null {
    if (!this.coop || !this.otherWarden) return null;
    return {
      x: this.otherWarden.x,
      z: this.otherWarden.z,
      hp: this.partner?.state.hp ?? this.captainState.hp,
      selected: this.partner?.selected ?? this.selected,
    };
  }

  /**
   * Story: a small, safe puzzle for a kind met for the first time, near the Kiln and for today
   * only. Dewlings: a shard in the nearest water, which only they can fetch. Stonelings: a heavy
   * shard, which two of them lift as four of anyone else would. (Sparklings have the section's
   * corner ledge.) Returns where it was put, or null.
   */
  spawnPractice(kind: SproutKind): { x: number; z: number } | null {
    const { kiln } = this.level;
    if (kind === 'dew') {
      let best: { x: number; z: number } | null = null;
      let bestDist = PRACTICE_REACH;
      for (let dx = -PRACTICE_REACH; dx <= PRACTICE_REACH; dx += 2) {
        for (let dz = -PRACTICE_REACH; dz <= PRACTICE_REACH; dz += 2) {
          const x = kiln.x + dx;
          const z = kiln.z + dz;
          const dist = Math.hypot(dx, dz);
          if (dist < bestDist && this.inWater(x, z)) {
            best = { x, z };
            bestDist = dist;
          }
        }
      }
      if (!best) return null;
      spawnTreasure(this, { id: 'practice-dew', ...best, weight: 1 });
      return best;
    }
    if (kind === 'stone') {
      const spot = this.nav.nearestWalkable(kiln.x + 8, kiln.z + 6);
      spawnTreasure(this, { id: 'practice-stone', x: spot.x, z: spot.z, weight: 4 });
      return spot;
    }
    return null;
  }

  /** Sorts the squad by kind behind the Warden, or mixes it again. */
  /** Whether the Warden stands close enough to the Kiln to call Sproutlings out or send them in. */
  atKiln(): boolean {
    const { x, z } = this.captainTransform;
    return Math.hypot(x - this.level.kiln.x, z - this.level.kiln.z) <= KILN_REACH;
  }

  /**
   * Calls up to `count` Sproutlings out of the Kiln into the squad, of one kind or any, as many
   * as the field has room for. Those grown most come first. Returns how many came out.
   */
  callOut(count: number, kind?: SproutKind): number {
    let called = 0;
    const room = this.fieldLimit - this.workers.size;
    const order = this.kilnStore
      .map((sprout, i) => ({ ...sprout, i }))
      .filter((sprout) => kind === undefined || sprout.kind === kind)
      .sort((a, b) => b.growth - a.growth)
      .slice(0, Math.max(0, Math.min(count, room)));
    const taken = new Set(order.map((sprout) => sprout.i));
    const { x, z } = this.level.kiln;
    order.forEach((sprout, n) => {
      const turn = (n / Math.max(1, order.length)) * Math.PI * 2;
      const spot = this.nav.nearestWalkable(
        x + Math.sin(turn) * KILN.spawnRing,
        z + Math.cos(turn) * KILN.spawnRing,
      );
      spawnWorker(this, spot.x, spot.z, 'follow', sprout.kind, sprout.growth);
      called++;
    });
    if (called > 0) {
      for (let i = this.kilnStore.length - 1; i >= 0; i--)
        if (taken.has(i)) this.kilnStore.splice(i, 1);
      this.entityVersion++;
      this.emit('spawn', x, z, called);
    }
    return called;
  }

  /** Sends the squad following the Warden back into the Kiln. Returns how many went in. */
  sendIn(): number {
    let sent = 0;
    for (const [entity, worker] of [...this.workers.entries()]) {
      if (worker.state !== 'follow' || worker.party !== this.activeWarden) continue;
      this.kilnStore.push({ kind: worker.kind, growth: worker.growth });
      removeWorker(this, entity, worker);
      sent++;
    }
    if (sent > 0) {
      this.entityVersion++;
      this.emit('spawn', this.level.kiln.x, this.level.kiln.z, sent);
    }
    return sent;
  }

  /** Sproutlings waiting in the Kiln, by kind. */
  kilnCounts(): Record<SproutKind, number> {
    const counts: Record<SproutKind, number> = { ember: 0, dew: 0, stone: 0, spark: 0, thorn: 0 };
    for (const sprout of this.kilnStore) counts[sprout.kind]++;
    return counts;
  }

  /** Sends a crew to the haul under the cursor (L1): just enough, or with `full` the fastest. */
  sendCrew(full: boolean): number {
    return sendCrew(this, full);
  }

  sortSquad(): void {
    this.squadSorted = !this.squadSorted;
    this.emit('select', this.captainTransform.x, this.captainTransform.z, 1);
  }

  /** Opens the guided morning's fence: every fence gate gives way at once. */
  openFence(): void {
    if (!this.fenceUp) return;
    for (const [, enemy] of this.enemies.entries()) {
      if (enemy.kind === 'gate' && (enemy.shape as GateSpawn | null)?.style === 'fence') {
        enemy.hp = 0;
      }
    }
    this.fenceUp = false;
    this.fenceOpened = true;
  }

  /** Takes a wall out of the world (a broken gate) and reroutes everything around the change. */
  removeWall(box: Box): void {
    const index = this.walls.indexOf(box);
    if (index < 0) return;
    this.walls.splice(index, 1);
    this.nav.setObstacles(this.walls);
    // A broken gate opens the wading ground too; a finished bridge was never solid there.
    const wading = this.wadeWalls.indexOf(box);
    if (wading >= 0) {
      this.wadeWalls.splice(wading, 1);
      this.wadeNav.setObstacles(this.wadeWalls);
      this.wadeKilnField.invalidate();
      this.wadeKilnField.compute(this.wadeNav.cellIndexAt(this.level.kiln.x, this.level.kiln.z));
    }
    this.physics.removeWall(box);
    this.rerouteDry();
  }

  /** Puts a wall back into the world (pond ice given way) and reroutes round it. */
  addWall(box: Box): void {
    if (this.walls.includes(box)) return;
    this.walls.push(box);
    this.nav.setObstacles(this.walls);
    this.physics.addWall(box);
    this.rerouteDry();
  }

  /** Recomputes the dry walking fields after the walls change. */
  private rerouteDry(): void {
    this.kilnField.invalidate();
    this.kilnField.compute(this.nav.cellIndexAt(this.level.kiln.x, this.level.kiln.z));
    this.squadField.invalidate();
    this.navVersion++;
    for (const site of this.bridges) site.refresh();
    for (const beacon of this.beacons) beacon.refresh();
  }

  /**
   * Pond ice bears what is carried over it, weight by the second; past its strength it cracks
   * into open water, once the Warden is off it. Anyone left on it is in the water.
   */
  private strainIce(dt: number): void {
    for (const site of this.bridges) {
      if (site.ice <= 0 || site.cracked) continue;
      const box = site.box;
      const on = (x: number, z: number): boolean =>
        Math.abs(x - box.x) <= box.w / 2 && Math.abs(z - box.z) <= box.d / 2;
      let load = 0;
      for (const [entity, carryable] of this.carryables.entries()) {
        if (!carryable.moving) continue;
        const at = this.transforms.require(entity);
        if (on(at.x, at.z)) load += carryable.weight;
      }
      // An Icebuck is heavy enough on its own, and a charging one is heavier still.
      for (const [entity, enemy] of this.enemies.entries()) {
        if (enemy.kind !== 'icebuck' || enemy.hp <= 0) continue;
        const at = this.transforms.require(entity);
        if (on(at.x, at.z)) load += ICEBUCK_WEIGHT * (enemy.state === 'charge' ? 4 : 1);
      }
      if (load > 0) {
        const before = site.strain;
        site.strain = Math.min(site.ice, site.strain + load * dt);
        // A creak at half strength: a warning to finish the crossing.
        if (before < site.ice / 2 && site.strain >= site.ice / 2) {
          this.emit('creak', box.x, box.z);
        }
      }
      if (site.strain < site.ice || on(this.captainTransform.x, this.captainTransform.z)) continue;
      site.cracked = true;
      site.built = false;
      site.delivered = 0;
      this.addWall(box);
      this.emit('crack', box.x, box.z);
      // An Icebuck that went through scrambles out onto the bank and flounders there.
      for (const [entity, enemy] of this.enemies.entries()) {
        if (enemy.kind !== 'icebuck' || enemy.hp <= 0) continue;
        const at = this.transforms.require(entity);
        if (!on(at.x, at.z)) continue;
        this.emit('splash', at.x, at.z);
        const bank = this.nav.nearestWalkable(at.x, at.z);
        at.x = bank.x;
        at.z = bank.z;
        enemy.state = 'recover';
        enemy.timer = ICEBUCK_FLOUNDER;
      }
    }
  }

  /** Advances the day by one fixed step. Does nothing once the day has ended. */
  step(input: InputState, partner?: InputState): void {
    if (this.ended) return;
    const dt = SIM_DT;
    this.tick++;
    this.events.length = 0;
    this.wardenPhase(input, dt);
    if (this.otherWarden && this.otherGoal && !this.coop) this.walkOther(dt);
    // Local co-op: the second player's Warden takes their turn, then the first is put back.
    if (this.coop && this.otherWarden) {
      this.swapSides();
      this.wardenPhase(
        partner ?? {
          ...NO_INPUT,
          cursorX: this.captainTransform.x,
          cursorZ: this.captainTransform.z,
        },
        dt,
      );
      this.swapSides();
    }
    // Frost: the ponds thaw at their hour.
    if (this.frozen && this.level.thawAt !== undefined && this.elapsed >= this.level.thawAt)
      this.thaw();
    // Escort: the relic's way home, and the day's ambushes, timed from when it set off.
    if (this.escort) this.updateEscort(dt);
    const ambushes = this.level.ambushes;
    const since = this.escort ? this.elapsed - (this.escort.started ?? Infinity) : this.elapsed;
    while (ambushes && this.ambushed < ambushes.length && since >= ambushes[this.ambushed].at) {
      const ambush = ambushes[this.ambushed++];
      const at = this.nav.nearestWalkable(ambush.x, ambush.z);
      spawnEnemy(this, at.x, at.z, ambush.kind, { drop: 0 });
      this.emit('spawn', at.x, at.z);
    }
    updateEnemies(this, dt);
    if (this.castaways.length > 0) this.findCastaways();
    updateDrips(this);
    updateVents(this);
    updateGusts(this, dt);
    updateBlooms(this);
    updateHazards(this, dt);
    updateWorkers(this, dt);
    applySeparation(this);
    updateCarrying(this, dt);
    if (this.bridges.some((site) => site.ice > 0 && !site.cracked)) this.strainIce(dt);
    updateConveyors(this, dt);
    // The guided morning's fence opens once the first Clock part is home.
    if (this.fenceUp && this.stats.treasuresCollected.some((id) => id.startsWith('part-'))) {
      this.openFence();
    }
    if (this.tick % WORKLOAD_EVERY === 0) {
      const counts = this.countWorkers();
      this.workload.idle += counts.idle * WORKLOAD_EVERY * SIM_DT;
      this.workload.all += counts.total * WORKLOAD_EVERY * SIM_DT;
    }
    if (this.tick % TIMELINE_EVERY === 0) {
      this.timeline.field.push(this.workers.size);
      this.timeline.home.push(this.stats.treasuresCollected.length);
    }
    if (this.tick % TRACK_EVERY === 0) {
      this.track.push(
        Math.round(this.captainTransform.x * 10) / 10,
        Math.round(this.captainTransform.z * 10) / 10,
      );
    }
    updateKiln(this, dt);
    updateDewdrops(this);
    this.brewTimer = Math.max(0, this.brewTimer - dt);
    // Two Wardens close together merge their squads (never in co-op: each player keeps theirs).
    if (this.otherWarden && !this.coop) {
      const { x, z } = this.otherWarden;
      if (Math.hypot(this.captainTransform.x - x, this.captainTransform.z - z) < ITEM.mergeRange) {
        for (const [, worker] of this.workers.entries()) worker.party = this.activeWarden;
      }
    }
    // The fog lifts round the Warden: a few times a second is plenty.
    if (this.explored && this.tick % 15 === 0) {
      reveal(this.explored, this.level, this.captainTransform.x, this.captainTransform.z);
    }

    if (!this.visit && !this.untimed) this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.ended) return;
    if (this.goalMet()) {
      this.ended = 'allCollected';
    } else if (
      this.workers.size === 0 &&
      this.kiln.queue.length === 0 &&
      // Those waiting inside the Kiln are not lost.
      this.kilnStore.length === 0
    ) {
      this.ended = 'wipedOut';
    } else if (this.timeLeft === 0 && !this.untimed) {
      this.ended = 'timeUp';
    }
  }

  /** Escort: the field's Lodestone, the relic to bring home. */
  private findRelic(): Entity | null {
    for (const [entity, carryable] of this.carryables.entries()) {
      if (carryable.variant === 'lodestone') return entity;
    }
    return null;
  }

  /** The path distance from a spot to the Kiln, or the straight one where no path is known. */
  private distanceHome(x: number, z: number): number {
    const dist = this.kilnField.dist[this.nav.cellIndexAt(x, z)];
    return Number.isFinite(dist) ? dist : Math.hypot(x - this.level.kiln.x, z - this.level.kiln.z);
  }

  /**
   * Escort (J1a): the first lift lets the beasts out; after it, the relic must not lie unlifted
   * for more than a few seconds (the day is lost), and the farthest it comes counts.
   */
  private updateEscort(dt: number): void {
    const escort = this.escort;
    if (escort && this.guest) {
      this.updateGuestEscort(dt);
      return;
    }
    if (!escort || escort.relic === null) return;
    const relic = this.carryables.get(escort.relic);
    if (!relic) {
      // Home: the whole way.
      escort.best = 1;
      return;
    }
    const at = this.transforms.require(escort.relic);
    if (escort.started === null) {
      if (!relic.moving) return;
      escort.started = this.elapsed;
      escort.from = Math.max(1, this.distanceHome(at.x, at.z));
      this.emit('escortStart', at.x, at.z);
      this.releaseBeasts();
    }
    const share = 1 - this.distanceHome(at.x, at.z) / escort.from;
    escort.best = Math.max(escort.best, Math.min(1, share));
    if (relic.moving) {
      escort.down = 0;
      return;
    }
    if (escort.down === 0) this.emit('relicDown', at.x, at.z);
    escort.down += dt;
    if (escort.down >= ESCORT.dropGrace) this.ended = 'relicDropped';
  }

  /** Escort's second form: the guest sets off (and the beasts come), walks on, or falls. */
  private updateGuestEscort(dt: number): void {
    const escort = this.escort;
    const guest = this.guest;
    if (!escort || !guest) return;
    if (updateGuest(this, guest, dt)) {
      escort.started = this.elapsed;
      escort.from = guest.length;
      this.emit('escortStart', guest.x, guest.z);
      this.releaseBeasts();
    }
    escort.best = guest.arrived ? 1 : guest.walked / guest.length;
    if (guest.hp <= 0) this.ended = 'guestLost';
  }

  /** Escort: the field's beasts come out (the relic is lifted, or the guest sets off). */
  private releaseBeasts(): void {
    this.heldBeasts.forEach((enemy, spawn) => {
      spawnEnemy(this, enemy.x, enemy.z, enemy.kind, {
        drop: enemy.drop ?? 0,
        reveals: enemy.reveals,
        spawn,
      });
      this.emit('spawn', enemy.x, enemy.z);
    });
    this.heldBeasts = [];
  }

  /**
   * Escort: how far home the relic has come, in whole percent. Home (at the Kiln or a lit beacon)
   * is the whole way, however short the road it took.
   */
  get escortDistance(): number {
    if (!this.escort) return 0;
    if (this.guest)
      return this.guest.arrived ? 100 : Math.min(99, Math.floor(this.escort.best * 100));
    return this.cleared ? 100 : Math.min(99, Math.floor(this.escort.best * 100));
  }

  /** Whether every Sunshard is home. */
  get cleared(): boolean {
    return this.stats.treasuresCollected.length === this.stats.treasuresTotal;
  }

  /** Beasts still standing: not mounds, gates or root-knots (the Lanternroot itself counts). */
  beastsLeft(): number {
    let left = 0;
    for (const [, enemy] of this.enemies.entries()) {
      if (enemy.hp <= 0 || enemy.shape) continue;
      if (enemy.kind === 'mound' || enemy.kind === 'rootknot' || enemy.kind === 'gate') continue;
      left++;
    }
    return left;
  }

  /** Whether everything is collected: every Sunshard home, every beast down, every carcass home. */
  everythingCollected(): boolean {
    if (!this.cleared || this.beastsLeft() > 0) return false;
    for (const [, carryable] of this.carryables.entries()) {
      if (carryable.kind === 'carcass') return false;
    }
    return true;
  }

  /** Whether the day's own goal is met, by the mode's rule. */
  private goalMet(): boolean {
    if (this.endsWhen === 'clock') return false;
    // Escort's second form: the day is done once the guest is where they were going.
    if (this.guest) return this.guest.arrived;
    return this.endsWhen === 'everything' ? this.everythingCollected() : this.cleared;
  }

  /** Ends the day now, from the pause menu: whatever is home counts, and the clock stops here. */
  endNow(): void {
    if (!this.ended) this.ended = 'endedEarly';
  }

  /**
   * Raises or lowers a lake (a sluice opened, a cistern drained): what is shallow and what is
   * deep changes, and everything reroutes round the new shore.
   */
  setLakeLevel(index: number, surface: number): void {
    if (index < 0 || index >= this.lakeLevels.length || this.lakeLevels[index] === surface) return;
    this.lakeLevels[index] = surface;
    this.refreshWater();
    this.kilnField.invalidate();
    this.kilnField.compute(this.nav.cellIndexAt(this.level.kiln.x, this.level.kiln.z));
    this.wadeKilnField.invalidate();
    this.wadeKilnField.compute(this.wadeNav.cellIndexAt(this.level.kiln.x, this.level.kiln.z));
    this.squadField.invalidate();
    this.navVersion++;
    for (const site of this.bridges) site.refresh();
    for (const beacon of this.beacons) beacon.refresh();
  }

  /** The belts running now (a jammed one carries nothing). */
  runningBelts(): Conveyor[] {
    return (this.level.conveyors ?? []).filter((_, i) => this.beltRunning[i]);
  }

  /** Puts spark lines out for good (their fuse box broken open). */
  cutCoils(indexes: readonly number[]): void {
    for (const i of indexes) {
      if (i < 0 || i >= this.coilLive.length || !this.coilLive[i]) continue;
      this.coilLive[i] = false;
      const coil = this.level.coils?.[i];
      if (coil) this.emit('sparksOut', (coil.a.x + coil.b.x) / 2, (coil.a.z + coil.b.z) / 2);
    }
  }

  /** Sets jammed belts running (a jam broken free): everything reroutes along them. */
  startBelts(indexes: readonly number[]): void {
    let changed = false;
    for (const i of indexes) {
      if (i >= 0 && i < this.beltRunning.length && !this.beltRunning[i]) {
        this.beltRunning[i] = true;
        changed = true;
      }
    }
    if (!changed) return;
    this.nav.setBelts(this.runningBelts());
    this.wadeNav.setBelts(this.runningBelts());
    this.kilnField.invalidate();
    this.kilnField.compute(this.nav.cellIndexAt(this.level.kiln.x, this.level.kiln.z));
    this.wadeKilnField.invalidate();
    this.wadeKilnField.compute(this.wadeNav.cellIndexAt(this.level.kiln.x, this.level.kiln.z));
    this.squadField.invalidate();
    this.navVersion++;
  }

  /** Works out the water over the terrain from the lakes' levels, for both grids. */
  private refreshWater(): void {
    const lakes = this.level.lakes ?? [];
    this.water =
      this.terrain && lakes.length > 0
        ? waterCells(this.terrain, lakes, this.lakeLevels, this.level.waterRise ?? 0)
        : null;
    this.nav.setWater(this.water?.depth ?? null, true);
    // Frozen over: the ice is too thin to walk and too hard to swim, for everyone.
    this.wadeNav.setWater(this.water?.depth ?? null, this.frozen);
  }

  /** The frost thaws: the deep water is open to Dewlings again. */
  private thaw(): void {
    this.frozen = false;
    this.refreshWater();
    this.wadeKilnField.invalidate();
    this.wadeKilnField.compute(this.wadeNav.cellIndexAt(this.level.kiln.x, this.level.kiln.z));
    this.squadField.invalidate();
    this.navVersion++;
    for (const site of this.bridges) site.refresh();
    for (const beacon of this.beacons) beacon.refresh();
    this.emit('crack', this.captainTransform.x, this.captainTransform.z);
  }

  /** The water's surface at a point over a lake, or null where there is none. */
  surfaceAt(x: number, z: number): number | null {
    if (!this.water) return null;
    const level = this.water.surface[this.nav.cellIndexAt(x, z)];
    return Number.isNaN(level) ? null : level;
  }

  /** True on open water: a river, a deep lake, or a bridge site not yet built. */
  inWater(x: number, z: number): boolean {
    if (this.water && this.water.depth[this.nav.cellIndexAt(x, z)] === DEEP) return true;
    const inside = (box: Box): boolean =>
      Math.abs(x - box.x) <= box.w / 2 && Math.abs(z - box.z) <= box.d / 2;
    if ((this.level.water ?? []).some(inside)) return true;
    return this.bridges.some((site) => !site.built && inside(site.box));
  }

  emit(
    type: SimEventType,
    x: number,
    z: number,
    amount = 0,
    kind?: SproutKind,
    haul?: HaulJingle,
  ): void {
    const event: SimEvent = kind ? { type, x, z, amount, kind } : { type, x, z, amount };
    if (haul) event.haul = haul;
    this.events.push(event);
  }

  /** Anyone held by a beaten boss, with the Warden beside them, is found. */
  private findCastaways(): void {
    const at = this.captainTransform;
    this.castaways.forEach((who, index) => {
      if (who.found || Math.hypot(who.x - at.x, who.z - at.z) > FIND_REACH) return;
      if (who.boss !== null) {
        const held = [...this.enemies.entries()].some(
          ([, enemy]) => enemy.spawn === who.boss && enemy.hp > 0,
        );
        if (held) return;
      }
      who.found = true;
      this.found.push(who.id);
      this.emit('found', who.x, who.z, index);
    });
  }

  /** The Warden not in play walks on toward where they were sent, and stops there. */
  private walkOther(dt: number): void {
    const at = this.otherWarden;
    const goal = this.otherGoal;
    if (!at || !goal) return;
    if (Math.hypot(goal.x - at.x, goal.z - at.z) < 1.2) {
      this.otherGoal = null;
      return;
    }
    steerTo(this.nav, this.otherMover, at, goal.x, goal.z, dt, this.otherDir);
    moveAgent(
      this.nav,
      at,
      this.otherDir.x * CAPTAIN.speed * dt,
      this.otherDir.z * CAPTAIN.speed * dt,
    );
  }

  /**
   * Switches to the other Warden: the camera and the controls go to them, and the Warden just
   * left stands where they are with their squad.
   */
  switchWarden(): boolean {
    const other = this.otherWarden;
    // In co-op each player has their own Warden: there is nobody to switch to.
    if (!other || this.coop) return false;
    const here = { x: this.captainTransform.x, z: this.captainTransform.z };
    this.physics.placeCaptain(other);
    this.captainTransform.x = other.x;
    this.captainTransform.z = other.z;
    this.otherWarden = here;
    this.activeWarden = 1 - this.activeWarden;
    this.otherMover.path.length = 0;
    this.otherMover.goalCell = -1;
    this.emit('select', other.x, other.z);
    return true;
  }

  /** Sends half of the squad (the back half of each kind) over to the other Warden. */
  splitSquad(): number {
    if (!this.otherWarden) return 0;
    const squad = [...this.workers.entries()].filter(
      ([, w]) => w.state === 'follow' && w.party === this.activeWarden,
    );
    let sent = 0;
    squad.forEach(([, worker], i) => {
      if (i % 2 === 1) {
        worker.party = 1 - this.activeWarden;
        sent++;
      }
    });
    return sent;
  }

  /** Emberbrew: for 20 seconds the squad walks a third faster and strikes half as hard again. */
  sprayEmberbrew(): boolean {
    if (this.items.emberbrew <= 0) return false;
    this.items.emberbrew--;
    this.brewTimer = ITEM.brewSeconds;
    this.emit('sap', this.captainTransform.x, this.captainTransform.z, ITEM.brewSeconds);
    return true;
  }

  /** Stillwater: every beast near the Warden stands frozen for 8 seconds. */
  sprayStillwater(): boolean {
    if (this.items.stillwater <= 0) return false;
    this.items.stillwater--;
    const { x, z } = this.captainTransform;
    for (const [entity, enemy] of this.enemies.entries()) {
      if (enemy.shape || enemy.hp <= 0) continue;
      const at = this.transforms.require(entity);
      if (Math.hypot(at.x - x, at.z - z) > ITEM.stillRange) continue;
      enemy.state = 'recover';
      enemy.timer = Math.max(enemy.timer, ITEM.stillSeconds);
    }
    this.emit('splash', x, z);
    return true;
  }

  /** Looks through the telescope: the treasure it shows appears where it lies. */
  aimTelescope(): boolean {
    if (this.telescopeAimed || !this.level.telescope) return false;
    this.telescopeAimed = true;
    for (const treasure of this.hiddenTreasures.splice(0)) spawnTreasure(this, treasure);
    this.entityVersion++;
    this.emit('beaconLit', this.level.telescope.x, this.level.telescope.z);
    return true;
  }

  countWorkers(): WorkerCounts {
    const counts: WorkerCounts = { total: this.workers.size, squad: 0, idle: 0, working: 0 };
    for (const [, worker] of this.workers.entries()) {
      if (worker.state === 'follow' && worker.party === this.activeWarden) counts.squad++;
      else if (worker.state === 'idle' || worker.state === 'planted') counts.idle++;
      else counts.working++;
    }
    return counts;
  }

  dispose(): void {
    this.physics.dispose();
  }
}
