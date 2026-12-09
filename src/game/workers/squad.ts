import { crewStrength, hasRoute } from '../carry/carrySystem';
import { WORKER } from '../core/config';
import { approachPoint, enemyReach, isTargetable } from '../enemies/combat';
import type { Entity } from '../core/ecs';
import { NO_ENTITY } from '../core/ecs';
import type { Enemy, Worker } from '../simulation/components';
import type { Simulation } from '../simulation/Simulation';
import { SPROUTS, type SproutKind } from './sprouts';

function removeFrom(list: Entity[], entity: Entity): void {
  const index = list.indexOf(entity);
  if (index >= 0) list.splice(index, 1);
}

/** Frees a worker from whatever it is assigned to and puts it back on walkable ground. */
export function detachWorker(sim: Simulation, entity: Entity, worker: Worker): void {
  const carryable = sim.carryables.get(worker.target);
  if (carryable) {
    removeFrom(carryable.claimed, entity);
    removeFrom(carryable.carriers, entity);
  }
  const enemy = sim.enemies.get(worker.target);
  if (enemy) removeFrom(enemy.latched, entity);
  worker.target = NO_ENTITY;

  const transform = sim.transforms.require(entity);
  const ground = sim.nav.nearestWalkable(transform.x, transform.z);
  transform.x = ground.x;
  transform.z = ground.z;
  transform.y = 0;
}

/** Makes a worker idle. It looks for nearby work again after `scanDelay` seconds. */
export function setIdle(sim: Simulation, entity: Entity, worker: Worker, scanDelay = 0): void {
  detachWorker(sim, entity, worker);
  worker.state = 'idle';
  worker.scan = scanDelay;
}

/** Calls a worker to the squad. A dazed worker snaps out of it almost at once. */
export function joinSquad(sim: Simulation, entity: Entity, worker: Worker): void {
  detachWorker(sim, entity, worker);
  worker.state = 'follow';
  worker.party = sim.activeWarden;
  worker.stun = Math.min(worker.stun, 0.2);
  // The whistle is what saves a burning or floundering Sproutling.
  if (worker.peril) {
    const at = sim.transforms.require(entity);
    sim.stats.rescued++;
    sim.emit('rescued', at.x, at.z, 0, worker.kind);
  }
  worker.peril = null;
  worker.perilTime = 0;
}

/** Takes a worker out of the world without it counting as lost: it went somewhere else. */
export function removeWorker(sim: Simulation, entity: Entity, worker: Worker): void {
  detachWorker(sim, entity, worker);
  sim.ecs.destroy(entity);
}

/** Sends every squad member off duty; they pick up nearby work on their own. */
export function dismissSquad(sim: Simulation): void {
  for (const [entity, worker] of sim.workers.entries()) {
    if (worker.state === 'follow' && worker.party === sim.activeWarden)
      setIdle(sim, entity, worker);
  }
  sim.emit('dismiss', sim.captainTransform.x, sim.captainTransform.z);
}

/** Orders the whole squad to run to the cursor and take on whatever is there. */
/** Spacing of the wedge a charge order forms (L4). */
const WEDGE_GAP = 0.9;

/**
 * The i-th place in a charge's wedge (L4): the tip on the cursor, each row behind one wider, so
 * the squad arrives as one point instead of a crowd.
 */
export function wedgeSpot(
  tipX: number,
  tipZ: number,
  dirX: number,
  dirZ: number,
  index: number,
): { x: number; z: number } {
  const row = Math.floor((Math.sqrt(8 * index + 1) - 1) / 2);
  const along = index - (row * (row + 1)) / 2;
  const across = (along - row / 2) * WEDGE_GAP;
  return {
    x: tipX - dirX * row * WEDGE_GAP + dirZ * across,
    z: tipZ - dirZ * row * WEDGE_GAP - dirX * across,
  };
}

export function rushSquad(sim: Simulation): void {
  let sent = false;
  const from = sim.captainTransform;
  const span = Math.hypot(sim.cursor.x - from.x, sim.cursor.z - from.z);
  const dirX = span > 1e-3 ? (sim.cursor.x - from.x) / span : Math.sin(from.facing);
  const dirZ = span > 1e-3 ? (sim.cursor.z - from.z) / span : Math.cos(from.facing);
  let index = 0;
  for (const [, worker] of sim.workers.entries()) {
    if (worker.state !== 'follow' || worker.stun > 0 || worker.party !== sim.activeWarden) continue;
    // The old spread's two draws are still taken, so the day's luck after a charge is unchanged.
    sim.rng.range(-0.8, 0.8);
    sim.rng.range(-0.8, 0.8);
    const place = wedgeSpot(sim.cursor.x, sim.cursor.z, dirX, dirZ, index++);
    const spot = sim.nav.nearestWalkable(place.x, place.z);
    worker.state = 'rush';
    worker.rushX = spot.x;
    worker.rushZ = spot.z;
    worker.rushTime = WORKER.rushTimeout;
    worker.scan = 0;
    sent = true;
  }
  if (sent) sim.emit('rush', sim.captainTransform.x, sim.captainTransform.z);
}

/** A crew send (L1) picks the haul this near the cursor, and only one this near the Warden. */
export const CREW_PICK = 1.6;
export const CREW_RANGE = 22;

/**
 * Sends a crew to the haul under the cursor in one go (L1): just enough to lift it, or with
 * `full` as many as it takes (the fastest). Those already holding it, on their way or in the air
 * towards it count; the rest are the squad's nearest that can reach it. Either way the held
 * throw stops, so the press that asked for the crew throws no more. Returns how many were sent.
 */
export function sendCrew(sim: Simulation, full: boolean): number {
  const { cursor, captainTransform: warden } = sim;
  let haul: Entity = NO_ENTITY;
  let nearest = Infinity;
  for (const [entity, carryable] of sim.carryables.entries()) {
    const at = sim.transforms.require(entity);
    const gap = Math.hypot(at.x - cursor.x, at.z - cursor.z) - carryable.radius;
    if (gap > CREW_PICK || gap >= nearest) continue;
    if (Math.hypot(at.x - warden.x, at.z - warden.z) > CREW_RANGE) continue;
    haul = entity;
    nearest = gap;
  }
  if (haul === NO_ENTITY) return 0;
  const carryable = sim.carryables.require(haul);
  const at = sim.transforms.require(haul);
  const wet = sim.inWater(at.x, at.z) || !hasRoute(sim, carryable, at);
  if (wet && !hasRoute(sim, carryable, at, true)) return 0;
  // In the air towards it already: they will take hold when they land.
  const flying: Entity[] = [];
  for (const [entity, worker] of sim.workers.entries()) {
    if (worker.state !== 'thrown') continue;
    const gap = Math.hypot(worker.throwToX - at.x, worker.throwToZ - at.z);
    if (gap <= carryable.radius + 1) flying.push(entity);
  }
  const goal = full ? carryable.maxCarriers : carryable.weight;
  let strength = crewStrength(sim, carryable.claimed) + crewStrength(sim, flying);
  let room = carryable.maxCarriers - carryable.claimed.length - flying.length;
  const ready: { entity: Entity; worker: Worker; dist: number }[] = [];
  for (const [entity, worker] of sim.workers.entries()) {
    if (worker.state !== 'follow' || worker.stun > 0 || worker.party !== sim.activeWarden) continue;
    if (wet && !SPROUTS[worker.kind].wades) continue;
    const where = sim.transforms.require(entity);
    ready.push({ entity, worker, dist: Math.hypot(where.x - at.x, where.z - at.z) });
  }
  ready.sort((a, b) => a.dist - b.dist || a.entity - b.entity);
  let sent = 0;
  for (const { entity, worker } of ready) {
    if (strength >= goal || room <= 0) break;
    assignTask(sim, entity, worker, haul);
    worker.scan = 0;
    strength += SPROUTS[worker.kind].strength;
    room--;
    sent++;
  }
  sim.captainState.throwLatched = true;
  if (sent > 0) sim.emit('rush', warden.x, warden.z);
  return sent;
}

/** Assigns a worker to haul or attack `target`, whichever kind of entity it is. */
export function assignTask(sim: Simulation, entity: Entity, worker: Worker, target: Entity): void {
  const carryable = sim.carryables.get(target);
  if (carryable) {
    carryable.claimed.push(entity);
    worker.state = 'toCarry';
  } else {
    worker.state = 'toAttack';
  }
  worker.target = target;
}

/** Attaches a worker to an enemy's back, where it deals damage and cannot be bitten. */
export function latchOn(
  sim: Simulation,
  entity: Entity,
  worker: Worker,
  enemyEntity: Entity,
  enemy: Enemy,
): void {
  const transform = sim.transforms.require(entity);
  const enemyTransform = sim.transforms.require(enemyEntity);
  if (enemy.shape) transform.y = 0.55;
  worker.state = 'attacking';
  worker.target = enemyEntity;
  worker.slot = Math.atan2(transform.x - enemyTransform.x, transform.z - enemyTransform.z);
  enemy.latched.push(entity);
  sim.emit('latch', transform.x, transform.z, 0, worker.kind);
}

/** How a Sproutling was lost, for how its last moment is drawn. */
export type DeathCause = 'fire' | 'water' | 'shock' | 'crushed' | 'eaten';

/** How many recent losses are kept for the renderer. */
const FALLEN_KEPT = 64;

export function killWorker(
  sim: Simulation,
  entity: Entity,
  worker: Worker,
  cause: DeathCause = 'crushed',
): void {
  detachWorker(sim, entity, worker);
  const at = sim.transforms.require(entity);
  sim.fallen.push({ x: at.x, z: at.z, kind: worker.kind, cause, tick: sim.tick });
  if (sim.fallen.length > FALLEN_KEPT) sim.fallen.shift();
  sim.events.push({ type: 'workerLost', x: at.x, z: at.z, amount: 0, kind: worker.kind, cause });
  sim.ecs.destroy(entity);
  sim.stats.workersLost++;
  sim.stats.lostTo[cause]++;
}

/**
 * Nearest job within range and line of sight: a haul with a free carrier slot that
 * has a way home, or an enemy or gate that can be hurt. NO_ENTITY when there is none.
 */
export function findTask(
  sim: Simulation,
  x: number,
  z: number,
  range: number,
  kind: SproutKind = 'ember',
): Entity {
  let best: Entity = NO_ENTITY;
  let bestDist = range;
  const wades = SPROUTS[kind].wades;
  const nav = wades ? sim.wadeNav : sim.nav;
  for (const [entity, carryable] of sim.carryables.entries()) {
    if (carryable.claimed.length >= carryable.maxCarriers) continue;
    const at = sim.transforms.require(entity);
    // Only a wader goes into the water after a haul.
    if (!wades && sim.inWater(at.x, at.z)) continue;
    // A haul shut off from where it goes (behind a gate or a river) waits until the way is
    // open; Dewlings may carry it through the water instead.
    if (!hasRoute(sim, carryable, at) && !(wades && hasRoute(sim, carryable, at, true))) continue;
    const dist = Math.hypot(at.x - x, at.z - z) - carryable.radius;
    if (dist < bestDist && nav.lineOfSight(x, z, at.x, at.z)) {
      best = entity;
      bestDist = dist;
    }
  }
  for (const [entity, enemy] of sim.enemies.entries()) {
    if (!isTargetable(sim, entity, enemy)) continue;
    const at = sim.transforms.require(entity);
    const dist = enemyReach(enemy, at, x, z);
    const spot = approachPoint(sim, enemy, at, x, z);
    if (dist < bestDist && nav.lineOfSight(x, z, spot.x, spot.z)) {
      best = entity;
      bestDist = dist;
    }
  }
  return best;
}
