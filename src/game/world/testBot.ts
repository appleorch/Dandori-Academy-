import { crewStrength, hasRoute } from '../carry/carrySystem';
import { NO_INPUT, type InputState } from '../commands/input';
import { NO_ENTITY, type Entity } from '../core/ecs';
import { approachPoint, damageTaken, isTargetable, wardenWeakness } from '../enemies/combat';
import { ENEMY, ENEMY_SPECS, HAZARDS } from '../enemies/enemyKinds';
import type { Point } from '../navigation/NavGrid';
import { createMover, steerTo } from '../navigation/steering';
import type { Carryable, Enemy, Transform } from '../simulation/components';
import type { Simulation } from '../simulation/Simulation';
import { SPROUT_KINDS, SPROUTS, type SproutKind } from '../workers/sprouts';
import type { GateSpawn } from './levelTypes';
import { heightAt } from './heightMap';
import { FlowField } from '../pathfinding/flowField';
import { PACE_STYLE } from './paceStyles';

/**
 * The test player's own map of walking distance from the Warden, over the whole field (the
 * squad's own field reaches only so far). Kept per day, and worked out again when the Warden
 * moves to another cell or the ground changes.
 */
const wardenFields = new WeakMap<Simulation, { field: FlowField; version: number; at: number }>();

/** On a field this big (in cells), the map is refreshed only every few steps: it is slow. */
/** Escort's guest: a beast this near them is gone after first. */
const GUEST_GUARD = 9;
const BIG_FIELD = 20000;
const BIG_FIELD_EVERY = 15;

function wardenField(sim: Simulation): FlowField {
  let kept = wardenFields.get(sim);
  if (!kept) {
    kept = { field: new FlowField(sim.nav), version: sim.navVersion, at: -Infinity };
    wardenFields.set(sim, kept);
  }
  const changed = kept.version !== sim.navVersion;
  if (changed) {
    kept.field.invalidate();
    kept.version = sim.navVersion;
  }
  if (changed || sim.nav.size < BIG_FIELD || sim.tick - kept.at >= BIG_FIELD_EVERY) {
    kept.field.compute(sim.nav.cellIndexAt(sim.anchor.x, sim.anchor.z));
    kept.at = sim.tick;
  }
  return kept.field;
}

/**
 * The test player used to measure every lesson: see `playGreedy`. It lives outside the
 * test files so the balance report can use it too. It is never shipped in the game.
 */

/**
 * Small differences in how the test player plays: how close it walks before throwing and how
 * near an enemy may come before it turns to fight or back off. The first is the standard
 * player every Platinum time is measured with; the others are a player trying again.
 */
export interface BotStyle {
  throwDistance: number;
  threatDistance: number;
  /**
   * Plays like a strong player (the expert, see EXPERT_STYLES): throws while still walking in,
   * from as far as the throw reaches, rather than stopping first.
   */
  onTheMove?: boolean;
  /**
   * Sends a full crew (twice the weight, the fastest a haul goes) whenever the squad has the
   * hands to spare, as a strong player does, instead of just enough to lift it.
   */
  fullCrews?: boolean;
  /**
   * Plans ahead (C8): weighs how far each haul is from home against the walk to it, and starts
   * the long hauls first so that every crew comes home at about the same time, as a strong
   * player schedules a day. The weight given to the way home; none plays nearest-first.
   */
  plans?: number;
}

export const BOT_STYLES: readonly BotStyle[] = [
  { throwDistance: 6, threatDistance: 6.5 },
  { throwDistance: 5, threatDistance: 8 },
  { throwDistance: 7.5, threatDistance: 5 },
];

/**
 * The expert player, used to measure the Diamond times (C8): throws on the move from long range.
 * Its best day over these styles is what a very strong player can do.
 */
export const EXPERT_STYLES: readonly BotStyle[] = [
  { throwDistance: 8.5, threatDistance: 6, onTheMove: true },
  { throwDistance: 7, threatDistance: 6.5, onTheMove: true },
  { throwDistance: 9.5, threatDistance: 5, onTheMove: true },
  { throwDistance: 6, threatDistance: 6.5, onTheMove: true },
  { throwDistance: 8.5, threatDistance: 6, onTheMove: true, fullCrews: true },
  { throwDistance: 7, threatDistance: 6.5, onTheMove: true, fullCrews: true },
  { throwDistance: 6, threatDistance: 6.5, onTheMove: true, fullCrews: true },
  // Planners (C8): the long hauls first.
  { throwDistance: 8.5, threatDistance: 6, onTheMove: true, fullCrews: true, plans: 0.6 },
  { throwDistance: 7, threatDistance: 6.5, onTheMove: true, plans: 0.4 },
];

/**
 * Every style a pace is measured with: the plain greedy player first, then the experts. A field's
 * pace is the best clear among them (`npm run paces:expert`), and the style that made it is noted
 * in PACE_STYLE so the slow tests replay just that one.
 */
export const PACE_STYLES: readonly BotStyle[] = [
  { throwDistance: 6, threatDistance: 6.5 },
  ...EXPERT_STYLES,
];

/** The style that set a field's pace (an index into PACE_STYLES). */
export function paceStyle(id: string): BotStyle {
  return PACE_STYLES[PACE_STYLE[id] ?? 0] ?? PACE_STYLES[0];
}

/** How close the expert walks in while throwing on the move. */
const EXPERT_CLOSE = 3;

const FULL_SQUAD = 6;
const CHARGE_REACH = 19;
const DODGE_WIDTH = 3.5;
/** Width either side of a charger's body inside which a trailing follower counts as in its path. */
const SQUAD_MARGIN = 0.6;
const RESCUE_RANGE = 10;

/** Strength a haul still needs before it moves (a Stoneling lifts like two). */
function shortfall(sim: Simulation, entity: Entity): number {
  const carryable = sim.carryables.require(entity);
  return Math.max(0, carryable.weight - crewStrength(sim, carryable.claimed));
}

/** Margin round a vent or coil inside which a Sproutling sent to a job would be caught. */
const HAZARD_MARGIN = 1.8;

/** Distance from a point to a segment. */
function segmentDistance(x: number, z: number, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = dx * dx + dz * dz;
  const t = length > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length)) : 0;
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}

/**
 * The one kind of Sproutling a job can be done with, or null if any will do: only Dewlings
 * go into water, only Emberlings work by a flame vent, only Sparklings under a coil's arc.
 */
function requiredKind(sim: Simulation, x: number, z: number): SproutKind | null {
  if (sim.inWater(x, z)) return 'dew';
  for (const vent of sim.level.vents ?? []) {
    if (Math.hypot(vent.x - x, vent.z - z) < HAZARDS.flame.radius + HAZARD_MARGIN) return 'ember';
  }
  for (const coil of sim.level.coils ?? []) {
    if (segmentDistance(x, z, coil.a, coil.b) < HAZARDS.arc.radius + HAZARD_MARGIN) return 'spark';
  }
  return null;
}

/** Strength of the squad, of one kind or of all. */
function squadStrength(sim: Simulation, kind: SproutKind | null): number {
  let strength = 0;
  for (const [, worker] of sim.workers.entries()) {
    if (worker.state !== 'follow' || worker.stun > 0) continue;
    if (kind === null || worker.kind === kind) strength += SPROUTS[worker.kind].strength;
  }
  return strength;
}

/** Squad members of a kind, ready to throw. */
function squadOf(sim: Simulation, kind: SproutKind): number {
  let count = 0;
  for (const [, worker] of sim.workers.entries()) {
    if (worker.state === 'follow' && worker.stun <= 0 && worker.kind === kind) count++;
  }
  return count;
}

/**
 * The kind to throw at a job: the one it needs, if it needs one; Stonelings at a crystal
 * gate; otherwise the kind there are most of, so no single kind runs dry.
 */
function throwKind(sim: Simulation, job: Entity): SproutKind | null {
  const at = sim.transforms.require(job);
  const needed = requiredKind(sim, at.x, at.z);
  if (needed) return needed;
  const foe = sim.enemies.get(job);
  if (
    (foe?.shape as GateSpawn | null | undefined)?.style === 'crystal' &&
    squadOf(sim, 'stone') > 0
  )
    return 'stone';
  // Stonelings flip a Shellback and curl a Thornback; Sparklings are safe from Spark Wasps.
  if ((foe?.kind === 'shellback' || foe?.kind === 'hedgehog') && squadOf(sim, 'stone') > 0)
    return 'stone';
  if ((foe?.kind === 'sparkwasp' || foe?.kind === 'waspnest') && squadOf(sim, 'spark') > 0)
    return 'spark';
  // The Hollow Warden: whichever kind truly hurts it in this phase.
  if (foe?.kind === 'hollowwarden' && squadOf(sim, wardenWeakness(foe)) > 0)
    return wardenWeakness(foe);
  let best: SproutKind | null = null;
  let bestCount = 0;
  for (const kind of SPROUT_KINDS) {
    const count = squadOf(sim, kind);
    if (count > bestCount) {
      best = kind;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Whether the test player goes after a foe: anything the squad can hurt, and besides that a
 * Pollen Moth (only throws reach it) and a Mimic Cap it has seen through (a throw unmasks it
 * without a bite).
 */
function worthFighting(sim: Simulation, entity: Entity, enemy: Enemy): boolean {
  if (enemy.hp <= 0) return false;
  if (enemy.kind === 'moth' || enemy.kind === 'mimic' || enemy.kind === 'galewing') return true;
  return isTargetable(sim, entity, enemy);
}

/** True while a live enemy's home is close enough that it would hunt workers at this spot. */
function guarded(sim: Simulation, x: number, z: number): boolean {
  for (const [, enemy] of sim.enemies.entries()) {
    const spec = ENEMY_SPECS[enemy.kind];
    if (spec.attack === 'none') continue;
    // A Burrow Grub cannot be fought until it surfaces: carry on and take the risk.
    if (enemy.kind === 'grub') continue;
    // A boss hunts across its whole territory, and its hauls' paths cross it too.
    const reach = spec.boss
      ? spec.territory + spec.aggroRange
      : spec.aggroRange + ENEMY.wanderRange;
    if (Math.hypot(enemy.homeX - x, enemy.homeZ - z) < reach) return true;
  }
  return false;
}

/** Spare hands a full crew takes: only when the squad keeps this many over for the next job. */
const FULL_CREW_SPARE = 4;

/** More strength the expert would put on a haul already lifted, to carry it at full speed. */
function extraCrew(sim: Simulation, job: Entity): number {
  const carryable = sim.carryables.get(job);
  if (!carryable) return 0;
  const at = sim.transforms.require(job);
  const room = carryable.maxCarriers - crewStrength(sim, carryable.claimed);
  if (room <= 0) return 0;
  return squadStrength(sim, requiredKind(sim, at.x, at.z)) >= room + FULL_CREW_SPARE ? room : 0;
}

function unfinished(sim: Simulation, job: Entity, style?: BotStyle): boolean {
  if (style?.fullCrews && extraCrew(sim, job) > 0) return true;
  const enemy = sim.enemies.get(job);
  if (enemy)
    return enemy.hp > 0 && (worthFighting(sim, job, enemy) || ENEMY_SPECS[enemy.kind].boss);
  if (!sim.carryables.has(job)) return false;
  const needed = shortfall(sim, job);
  if (needed <= 0) return false;
  // A job that needs a kind the squad has run out of is put down until there are enough.
  const at = sim.transforms.require(job);
  const kind = requiredKind(sim, at.x, at.z);
  return kind === null || squadStrength(sim, kind) >= needed;
}

/** Sproutlings of a kind anywhere on the field. */
function fieldOf(sim: Simulation, kind: SproutKind): number {
  let count = 0;
  for (const [, worker] of sim.workers.entries()) if (worker.kind === kind) count++;
  return count;
}

/** True when the haul has a way to where it goes; one shut behind a gate or river waits. */
function reachable(sim: Simulation, entity: Entity, wading = false): boolean {
  return hasRoute(sim, sim.carryables.require(entity), sim.transforms.require(entity), wading);
}

/** From this many in the squad, a test player with two Wardens splits it between them. */
const SPLIT_SQUAD = 20;
const SPLIT_APART = 12;

/** Sproutlings waiting round the other Warden, ready to be led. */
function waitingWithOther(sim: Simulation): number {
  let count = 0;
  for (const [, worker] of sim.workers.entries()) {
    if (worker.state === 'follow' && worker.party !== sim.activeWarden) count++;
  }
  return count;
}

/** The Warden gives a haul up after standing within this distance this many steps, unclaimed. */
const STUCK_DISTANCE = 1;
const STUCK_STEPS = 60 * 10;
const STUCK_ABOVE = 2;

/** Farthest the Warden ever stands from a job to throw at it (the widest style's throw). */
const THROW_REACH = 7.5;
const REACH_RINGS = [2, 4, 6, THROW_REACH];
const REACH_ANGLES = 12;

/**
 * Whether the Warden can get within throwing reach of (x, z): the spot itself, or some spot
 * around it, can be walked to. A job behind a closed gate, or across water with no way over,
 * fails this until the way opens; one at the top of a cliff passes, as it is thrown up to.
 */
function throwable(sim: Simulation, x: number, z: number): boolean {
  const dist = wardenField(sim).dist;
  if (Number.isFinite(dist[sim.nav.cellIndexAt(x, z)])) return true;
  for (const ring of REACH_RINGS) {
    for (let i = 0; i < REACH_ANGLES; i++) {
      const angle = (i / REACH_ANGLES) * Math.PI * 2;
      const px = x + Math.sin(angle) * ring;
      const pz = z + Math.cos(angle) * ring;
      if (!sim.nav.isWalkable(px, pz)) continue;
      if (Number.isFinite(dist[sim.nav.cellIndexAt(px, pz)])) return true;
    }
  }
  return false;
}

/**
 * How far away a job looks. Across open ground a player judges by eye, in a straight
 * line; in tunnels the only honest measure is the walk, and a spot that cannot be
 * walked to counts as very far.
 */
function walkDistance(sim: Simulation, x: number, z: number): number {
  const from = sim.captainTransform;
  const line = Math.hypot(x - from.x, z - from.z);
  // On flat open ground the eye is good enough; terraces and tunnels need the walk.
  if (sim.level.theme !== 'cave' && !sim.level.plateaus?.length) return line;
  const dist = wardenField(sim).dist[sim.nav.cellIndexAt(x, z)];
  return Number.isFinite(dist) ? dist : 1000 + line;
}

/**
 * Where to stand to throw at a haul in the water: the nearest dry spot within throwing
 * reach that the Warden can actually walk to (the near bank, not the far one).
 */
function bankSpot(sim: Simulation, at: Point): Point {
  let best: Point | null = null;
  let bestDist = Infinity;
  for (let ring = 1; ring <= 8; ring++) {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const x = at.x + Math.sin(angle) * ring;
      const z = at.z + Math.cos(angle) * ring;
      if (!sim.nav.isWalkable(x, z)) continue;
      const walk = wardenField(sim).dist[sim.nav.cellIndexAt(x, z)];
      if (!Number.isFinite(walk)) continue;
      const score = walk + ring * 2;
      if (score < bestDist) {
        best = { x, z };
        bestDist = score;
      }
    }
    if (best) return best;
  }
  return sim.nav.nearestWalkable(at.x, at.z);
}

/** Where to stand to attack: for a gate, the middle of whichever face the captain can walk to. */
function reachSpot(sim: Simulation, foe: Enemy, at: Transform): Point {
  const box = foe.shape;
  if (!box) return at;
  if (sim.level.theme !== 'cave') {
    const from = sim.captainTransform;
    return approachPoint(sim, foe, at, from.x, from.z);
  }
  let best: Point = at;
  let bestDist = Infinity;
  for (const [sx, sz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const x = box.x + sx * (box.w / 2 + 1);
    const z = box.z + sz * (box.d / 2 + 1);
    if (!sim.nav.isWalkable(x, z)) continue;
    const dist = wardenField(sim).dist[sim.nav.cellIndexAt(x, z)];
    if (dist < bestDist) {
      best = { x, z };
      bestDist = dist;
    }
  }
  return best;
}

/** Nearest job the squad can fully staff: an unguarded haul, else an enemy when at full strength. */
function chooseJob(
  sim: Simulation,
  squad: number,
  total: number,
  prefer?: (carryable: Carryable) => boolean,
  skip: ReadonlySet<Entity> = new Set(),
  plans = 0,
): Entity {
  const nearest = (candidates: Entity[]): Entity => {
    let best: Entity = NO_ENTITY;
    let bestDist = Infinity;
    for (const entity of candidates) {
      if (skip.has(entity)) continue;
      const at = sim.transforms.require(entity);
      const foe = sim.enemies.get(entity);
      const wet = sim.inWater(at.x, at.z);
      const spot = foe ? reachSpot(sim, foe, at) : wet ? bankSpot(sim, at) : at;
      let dist = walkDistance(sim, spot.x, spot.z);
      // A planner starts the long hauls first: their way home counts against the walk there.
      if (plans > 0 && !foe) {
        const home = sim.kilnField.dist[sim.nav.cellIndexAt(at.x, at.z)];
        if (Number.isFinite(home)) dist -= plans * home;
      }
      if (dist < bestDist) {
        best = entity;
        bestDist = dist;
      }
    }
    return best;
  };
  const hauls: Entity[] = [];
  for (const [entity] of sim.carryables.entries()) {
    const at = sim.transforms.require(entity);
    const needed = shortfall(sim, entity);
    const kind = requiredKind(sim, at.x, at.z);
    if (
      needed > 0 &&
      squadStrength(sim, kind) >= needed &&
      !guarded(sim, at.x, at.z) &&
      reachable(sim, entity, kind === 'dew') &&
      // A haul in the water is thrown to from a bank (see bankSpot); others need the Warden near.
      (kind === 'dew' || throwable(sim, at.x, at.z))
    ) {
      hauls.push(entity);
    }
  }
  // Hauls it prefers come first, when any can be staffed.
  const preferred = prefer ? hauls.filter((entity) => prefer(sim.carryables.require(entity))) : [];
  if (preferred.length > 0) return nearest(preferred);
  if (hauls.length > 0) return nearest(hauls);
  // A haul is waiting for a kind that is standing idle somewhere: fetch them before fighting.
  if (wantedKind(sim)) return NO_ENTITY;
  if (squad < Math.min(FULL_SQUAD, total)) return NO_ENTITY;
  // Fight what can be hurt; a shielded boss is left until its knots are down, and a foe
  // standing in a hazard waits for the one kind that can go in after it.
  const foes = [...sim.enemies.entries()]
    .filter(([entity, enemy]) => {
      if (!worthFighting(sim, entity, enemy)) return false;
      // Crystal is left for Stonelings while there are any to call on.
      if ((enemy.shape as GateSpawn | null)?.style === 'crystal' && fieldOf(sim, 'stone') > 0) {
        if (squadOf(sim, 'stone') === 0) return false;
      }
      const at = sim.transforms.require(entity);
      // A beast across water with no way over yet, or behind a closed gate, waits.
      const spot = reachSpot(sim, enemy, at);
      if (!throwable(sim, spot.x, spot.z)) return false;
      const kind = requiredKind(sim, at.x, at.z);
      return kind === null || squadOf(sim, kind) >= Math.min(FULL_SQUAD, squad);
    })
    .map(([entity]) => entity);
  return nearest(foes);
}

/**
 * Whistles dazed workers back before the enemy that shook them off can eat them, and
 * Sproutlings that are burning or drowning before it is too late.
 */
function rescue(sim: Simulation, input: InputState): void {
  const from = sim.captainTransform;
  for (const [entity, worker] of sim.workers.entries()) {
    if (worker.peril === null && (worker.stun <= 0 || worker.state !== 'idle')) continue;
    const at = sim.transforms.require(entity);
    if (Math.hypot(at.x - from.x, at.z - from.z) > RESCUE_RANGE) continue;
    input.cursorX = at.x;
    input.cursorZ = at.z;
    input.whistleHeld = true;
    input.throwHeld = false;
    return;
  }
}

/** Steps out of a glob's landing zone or a Ramhorn's charge line, as any player would. */
function dodge(sim: Simulation, input: InputState): void {
  const from = sim.captainTransform;
  for (const [, hazard] of sim.hazards.entries()) {
    const dx = from.x - hazard.toX;
    const dz = from.z - hazard.toZ;
    const dist = Math.hypot(dx, dz);
    if (dist < hazard.radius + 1.5) {
      input.moveX = dist > 0.01 ? dx / dist : 1;
      input.moveZ = dist > 0.01 ? dz / dist : 0;
      return;
    }
  }
  // A bite is telegraphed: step back out of reach of the mouth while the jaws wind up.
  for (const [entity, enemy] of sim.enemies.entries()) {
    if (ENEMY_SPECS[enemy.kind].attack !== 'bite' || enemy.state !== 'windup') continue;
    const at = sim.transforms.require(entity);
    const mouthX = at.x + Math.sin(at.facing) * enemy.radius;
    const mouthZ = at.z + Math.cos(at.facing) * enemy.radius;
    const dx = from.x - mouthX;
    const dz = from.z - mouthZ;
    const dist = Math.hypot(dx, dz);
    if (dist < ENEMY.biteRange + 1.2) {
      input.moveX = dist > 0.01 ? dx / dist : Math.sin(at.facing);
      input.moveZ = dist > 0.01 ? dz / dist : Math.cos(at.facing);
      return;
    }
  }
  for (const [entity, enemy] of sim.enemies.entries()) {
    if (
      ENEMY_SPECS[enemy.kind].attack !== 'charge' ||
      (enemy.state !== 'windup' && enemy.state !== 'charge')
    ) {
      continue;
    }
    const at = sim.transforms.require(entity);
    // The squad follows the Warden into danger, so the Warden leads it out: away from the
    // charge line until neither they nor any follower stands in it.
    const inLine = (x: number, z: number, width: number) => {
      const along = (x - at.x) * enemy.aimX + (z - at.z) * enemy.aimZ;
      const across = (x - at.x) * enemy.aimZ - (z - at.z) * enemy.aimX;
      return along > -2 && along < CHARGE_REACH && Math.abs(across) < width ? across : null;
    };
    let across = inLine(from.x, from.z, DODGE_WIDTH);
    if (across === null) {
      for (const [follower, worker] of sim.workers.entries()) {
        if (worker.state !== 'follow') continue;
        const spot = sim.transforms.require(follower);
        if (inLine(spot.x, spot.z, enemy.radius + SQUAD_MARGIN) !== null) {
          across = inLine(from.x, from.z, Infinity);
          break;
        }
      }
    }
    if (across !== null) {
      const side = across >= 0 ? 1 : -1;
      input.moveX = enemy.aimZ * side;
      input.moveZ = -enemy.aimX * side;
      return;
    }
  }
}

/** A point on the line from the boss through the captain, `hold` away from the boss. */
function holdSpot(at: { x: number; z: number }, from: { x: number; z: number }, hold: number) {
  const dx = from.x - at.x;
  const dz = from.z - at.z;
  const dist = Math.hypot(dx, dz) || 1;
  return { x: at.x + (dx / dist) * hold, z: at.z + (dz / dist) * hold };
}

/** Just in front of the nearest pillar, on the side facing the charger, so a charge ends in stone. */
function baitSpot(sim: Simulation, at: { x: number; z: number }) {
  let best = sim.level.obstacles[0];
  let bestDist = Infinity;
  for (const box of sim.level.obstacles) {
    if (box.w > 4 || box.d > 4) continue;
    const dist = Math.hypot(box.x - at.x, box.z - at.z);
    if (dist < bestDist) {
      best = box;
      bestDist = dist;
    }
  }
  const dx = at.x - best.x;
  const dz = at.z - best.z;
  const dist = Math.hypot(dx, dz) || 1;
  const offset = Math.max(best.w, best.d) / 2 + 1.6;
  return sim.nav.nearestWalkable(best.x + (dx / dist) * offset, best.z + (dz / dist) * offset);
}

function nearestEnemy(sim: Simulation): Entity {
  const from = sim.captainTransform;
  let best: Entity = NO_ENTITY;
  let bestDist = Infinity;
  for (const [entity, enemy] of sim.enemies.entries()) {
    const spec = ENEMY_SPECS[enemy.kind];
    if (spec.attack === 'none' || spec.boss) continue;
    const at = sim.transforms.require(entity);
    const dist = Math.hypot(at.x - from.x, at.z - from.z);
    if (dist < bestDist) {
      best = entity;
      bestDist = dist;
    }
  }
  return best;
}

/**
 * The kind a waiting haul needs more of than the squad has, when there are idle ones of that
 * kind on the field to call back; null otherwise.
 */
function wantedKind(sim: Simulation): SproutKind | null {
  for (const [entity] of sim.carryables.entries()) {
    const at = sim.transforms.require(entity);
    const kind = requiredKind(sim, at.x, at.z);
    if (!kind) continue;
    if (squadStrength(sim, kind) >= shortfall(sim, entity)) continue;
    for (const [, worker] of sim.workers.entries()) {
      if (worker.kind === kind && worker.state === 'idle') return kind;
    }
  }
  return null;
}

/** Nearest idle worker to call back; failing that, one stuck on a haul too heavy for its crew. */
function nearestIdle(sim: Simulation, kind: SproutKind | null = null): Entity {
  const from = sim.captainTransform;
  const nearest = (test: (entity: Entity) => boolean): Entity => {
    let best: Entity = NO_ENTITY;
    let bestDist = Infinity;
    for (const [entity] of sim.workers.entries()) {
      if (!test(entity)) continue;
      const at = sim.transforms.require(entity);
      const dist = Math.hypot(at.x - from.x, at.z - from.z);
      if (dist < bestDist) {
        best = entity;
        bestDist = dist;
      }
    }
    return best;
  };
  const idle = nearest((entity) => {
    const worker = sim.workers.require(entity);
    return worker.state === 'idle' && (kind === null || worker.kind === kind);
  });
  if (idle !== NO_ENTITY) return idle;
  // Only a crew that cannot be completed, even with the whole squad, is called off.
  const { squad } = sim.countWorkers();
  return nearest((entity) => {
    const worker = sim.workers.require(entity);
    const haul = sim.carryables.get(worker.target);
    return (
      worker.state === 'carrying' && haul !== undefined && haul.claimed.length + squad < haul.weight
    );
  });
}

const BEACON_DETOUR = 18;
const FIGHT_RANGE = 14;

/** True while the job is a boss with workers still on or around it: no time to wander off. */
function bossFight(sim: Simulation, job: Entity): boolean {
  const foe = sim.enemies.get(job);
  if (!foe || !ENEMY_SPECS[foe.kind].boss) return false;
  if (foe.latched.length === 0 && !isTargetable(sim, job, foe)) return false;
  const at = sim.transforms.require(job);
  for (const [entity] of sim.workers.entries()) {
    const spot = sim.transforms.require(entity);
    if (Math.hypot(spot.x - at.x, spot.z - at.z) < FIGHT_RANGE) return true;
  }
  return false;
}

/** Nearest cold beacon the captain can walk to and is already close to. */
function coldBeacon(sim: Simulation): { x: number; z: number } | null {
  const from = sim.captainTransform;
  let best: { x: number; z: number } | null = null;
  let bestDist = BEACON_DETOUR;
  for (const beacon of sim.beacons) {
    if (beacon.lit) continue;
    if (!Number.isFinite(wardenField(sim).dist[sim.nav.cellIndexAt(beacon.x, beacon.z)])) continue;
    const dist = Math.hypot(beacon.x - from.x, beacon.z - from.z);
    if (dist < bestDist) {
      best = beacon;
      bestDist = dist;
    }
  }
  return best;
}

/**
 * A plain greedy player: commit to the nearest job the squad can staff, throw workers
 * at it until it is staffed or dead, and otherwise walk to idle workers and whistle
 * them back. An enemy that gets close is fought with a squad and avoided without one.
 */
export function playGreedy(
  sim: Simulation,
  watch?: (tick: number, job: Entity) => void,
  style: BotStyle = BOT_STYLES[0],
): void {
  const player = greedyPlayer(sim, style);
  for (let tick = 0; tick < 60 * 1500 && !sim.ended; tick++) {
    sim.step(player.input(tick));
    watch?.(tick, player.job);
  }
}

/** The test player one step at a time: what it would press now. Used for the CPU rival. */
export interface GreedyPlayer {
  input(tick: number): InputState;
  /** The job it is on, for watching. */
  readonly job: Entity;
  /** Times it has switched to the other Warden. */
  readonly switches: number;
}

/**
 * The greedy player as a step-by-step controller. `prefer`, if given, picks out hauls it goes
 * for first (a battle's marbles, or the squares on its bingo card).
 */
export function greedyPlayer(
  sim: Simulation,
  style: BotStyle = BOT_STYLES[0],
  prefer?: (carryable: Carryable) => boolean,
): GreedyPlayer {
  const mover = createMover();
  const dir = { x: 0, z: 0 };
  let job: Entity = NO_ENTITY;
  // Jobs given up on today: the Warden stood still at one for a while and nobody took it on
  // (a relic on a ledge out of every reach but a kind's it has not got, say).
  const skipped = new Set<Entity>();
  let split = false;
  let switches = 0;
  const still = { x: sim.captainTransform.x, z: sim.captainTransform.z, since: 0 };
  const input = (tick: number): InputState => {
    const from = sim.captainTransform;
    const { squad, total } = sim.countWorkers();
    if (Math.hypot(from.x - still.x, from.z - still.z) > STUCK_DISTANCE) {
      still.x = from.x;
      still.z = from.z;
      still.since = tick;
    } else if (tick - still.since > STUCK_STEPS && job !== NO_ENTITY) {
      const haul = sim.carryables.get(job);
      const at = sim.transforms.get(job);
      // Only a haul well above the Warden, up where they stood still below it, is given up on
      // (a high ledge); one waiting on a bridge, a gate or the water is worth waiting for.
      const above =
        at !== undefined &&
        heightAt(sim.level, at.x, at.z) - heightAt(sim.level, from.x, from.z) > STUCK_ABOVE;
      if (haul && above && haul.claimed.length === 0 && haul.carriers.length === 0) {
        skipped.add(job);
        job = NO_ENTITY;
        still.since = tick;
      }
    }
    // With a second Warden (the story's gift): a big squad is split between them, and when this
    // Warden's squad is all at work the other takes over with theirs.
    if (sim.otherWarden && !sim.coop) {
      const apart = Math.hypot(from.x - sim.otherWarden.x, from.z - sim.otherWarden.z);
      // Split only well away from the other Warden: Wardens close together merge their squads.
      if (!split && squad >= SPLIT_SQUAD && apart > SPLIT_APART) {
        sim.splitSquad();
        split = true;
      } else if (squad <= 2 && waitingWithOther(sim) >= 5 && sim.switchWarden()) {
        job = NO_ENTITY;
        switches++;
      }
    }
    if (!unfinished(sim, job, style) || (squad === 0 && !bossFight(sim, job))) {
      job = chooseJob(sim, squad, total, prefer, skipped, style.plans);
    }
    // An enemy this close is dealt with first: fought with a squad, avoided without one.
    const threat = nearestEnemy(sim);
    let threatDist = Infinity;
    if (threat !== NO_ENTITY) {
      const at = sim.transforms.require(threat);
      threatDist = Math.hypot(at.x - from.x, at.z - from.z);
      if (threatDist < style.threatDistance && squad > 0) job = threat;
    }
    // Escort's guest (J1a): no hauls, only the beasts that come for them, and keeping close.
    const guest = sim.guest && !sim.guest.arrived ? sim.guest : null;
    const escorting = guest !== null && (guest.started || squad >= total);
    if (guest) {
      if (!sim.enemies.has(job)) job = NO_ENTITY;
      let nearDist: number = GUEST_GUARD;
      for (const [entity, enemy] of sim.enemies.entries()) {
        if (enemy.hp <= 0 || enemy.kind === 'gate' || enemy.kind === 'mound') continue;
        const at = sim.transforms.require(entity);
        const dist = Math.hypot(at.x - guest.x, at.z - guest.z);
        if (dist < nearDist && squad > 0) {
          job = entity;
          nearDist = dist;
        }
      }
    }
    const input: InputState = { ...NO_INPUT, cursorX: from.x, cursorZ: from.z };
    const goal = job !== NO_ENTITY ? job : nearestIdle(sim, wantedKind(sim));
    const foe = sim.enemies.get(job);
    const cold = coldBeacon(sim);
    if (cold) {
      // A cold beacon nearby is lit first: it shortens every haul around it.
      steerTo(sim.nav, mover, sim.anchor, cold.x, cold.z, 1 / 60, dir);
      input.moveX = dir.x;
      input.moveZ = dir.z;
    } else if (
      foe &&
      ENEMY_SPECS[foe.kind].armour < 1 &&
      damageTaken(sim, job, foe) < 1 &&
      // A Shellback never lies open by itself: it is flipped by throwing at it, not waited out.
      foe.kind !== 'shellback'
    ) {
      // An armoured boss: call everyone off it, wait out of reach until it lies open,
      // then pile on. A charger is baited into a pillar so that it ends up winded.
      const at = sim.transforms.require(job);
      // A slammer is baited by standing just outside its ring, close enough that it rears.
      const spot =
        ENEMY_SPECS[foe.kind].attack === 'charge'
          ? baitSpot(sim, at)
          : holdSpot(at, from, foe.radius + ENEMY.slamReach - 0.3);
      const dist = Math.hypot(spot.x - from.x, spot.z - from.z);
      if (dist > 0.8) {
        steerTo(sim.nav, mover, sim.anchor, spot.x, spot.z, 1 / 60, dir);
        input.moveX = dir.x;
        input.moveZ = dir.z;
      }
      if (foe.latched.length > 0) {
        input.cursorX = at.x;
        input.cursorZ = at.z;
        input.whistleHeld = true;
      }
    } else if (guest && escorting && job === NO_ENTITY) {
      // Walk at the guest's shoulder, a little ahead on their way, tapping the whistle.
      const next = sim.level.guest?.route[guest.leg] ?? guest;
      const ahead = Math.hypot(next.x - guest.x, next.z - guest.z) || 1;
      const spot = sim.nav.nearestWalkable(
        guest.x + ((next.x - guest.x) / ahead) * 1.5,
        guest.z + ((next.z - guest.z) / ahead) * 1.5,
      );
      if (Math.hypot(spot.x - from.x, spot.z - from.z) > 1) {
        steerTo(sim.nav, mover, sim.anchor, spot.x, spot.z, 1 / 60, dir);
        input.moveX = dir.x;
        input.moveZ = dir.z;
      }
      input.whistleHeld = tick % 2 === 0;
    } else if (goal !== NO_ENTITY) {
      const at = sim.transforms.require(goal);
      // A gate is reached at its near face, not its centre; a haul in the water from the bank.
      const wet = sim.inWater(at.x, at.z);
      const spot = foe ? reachSpot(sim, foe, at) : wet ? bankSpot(sim, at) : at;
      // Measured from the nearest walkable point: the captain may stand where the grid says blocked.
      const base = sim.anchor;
      const dist = Math.hypot(spot.x - base.x, spot.z - base.z);
      input.cursorX = at.x;
      input.cursorZ = at.z;
      // Emberlings fly over a cliff edge, so a job just above one is thrown to from below.
      const upCliff = heightAt(sim.level, spot.x, spot.z) > heightAt(sim.level, base.x, base.z);
      const clear =
        upCliff ||
        sim.nav.lineOfSight(base.x, base.z, spot.x, spot.z) ||
        (wet && sim.wadeNav.lineOfSight(base.x, base.z, at.x, at.z));
      if (dist > style.throwDistance || !clear) {
        steerTo(sim.nav, mover, sim.anchor, spot.x, spot.z, 1 / 60, dir);
        input.moveX = dir.x;
        input.moveZ = dir.z;
      } else if (job !== NO_ENTITY) {
        const kind = throwKind(sim, job);
        if (kind) {
          input.selectKind = kind;
          input.throwHeld = squadOf(sim, kind) > 0;
        }
        // The expert keeps walking in while it throws: the haul's way home is the way it came.
        if (style.onTheMove && dist > EXPERT_CLOSE && !foe) {
          steerTo(sim.nav, mover, sim.anchor, spot.x, spot.z, 1 / 60, dir);
          input.moveX = dir.x;
          input.moveZ = dir.z;
        }
      } else {
        // Tapping keeps the call circle small, so nearby carriers stay on the job.
        input.whistleHeld = tick % 2 === 0;
      }
    }
    // Without a squad it backs away from big game; it simply outruns a Skitter to fetch help.
    const small = threat !== NO_ENTITY && sim.enemies.require(threat).radius < 1;
    if (threatDist < style.threatDistance && squad === 0 && !(small && goal !== NO_ENTITY)) {
      const at = sim.transforms.require(threat);
      input.moveX = (from.x - at.x) / threatDist;
      input.moveZ = (from.z - at.z) / threatDist;
    }
    rescue(sim, input);
    dodge(sim, input);
    return input;
  };
  return {
    input,
    get job() {
      return job;
    },
    get switches() {
      return switches;
    },
  };
}
