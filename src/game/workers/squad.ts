import { hasRoute } from '../carry/carrySystem';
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
export function rushSquad(sim: Simulation): void {
  let sent = false;
  for (const [, worker] of sim.workers.entries()) {
    if (worker.state !== 'follow' || worker.stun > 0 || worker.party !== sim.activeWarden) continue;
    const spot = sim.nav.nearestWalkable(
      sim.cursor.x + sim.rng.range(-0.8, 0.8),
      sim.cursor.z + sim.rng.range(-0.8, 0.8),
    );
    worker.state = 'rush';
    worker.rushX = spot.x;
    worker.rushZ = spot.z;
    worker.rushTime = WORKER.rushTimeout;
    worker.scan = 0;
    sent = true;
  }
  if (sent) sim.emit('rush', sim.captainTransform.x, sim.captainTransform.z);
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
