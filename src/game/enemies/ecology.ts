import type { Entity } from '../core/ecs';
import type { Enemy, Transform } from '../simulation/components';
import type { Simulation } from '../simulation/Simulation';
import { ENEMY_SPECS, type EnemyKind } from './enemyKinds';

/**
 * Beast ecology (ROADMAP D1), story days only: how beasts get on with each other and with the
 * grounds when they are not after the squad. Rivals spar, allies cover each other, herds keep
 * together, and every beast keeps clear of a flaring vent. A charging Ramhorn that runs into a
 * gate breaks it (see `ramGate`), so it can be lured to open one.
 *
 * Interactions only start near the Warden, inside about a screen of them, so the player is
 * there to see them. Lessons and challenges are left exactly as they were.
 */

/** How far from the Warden beasts start anything with each other. */
export const ECOLOGY_RANGE = 28;

/** Who spars with whom: the same kind, head to head. */
const RIVALS: ReadonlySet<EnemyKind> = new Set(['ramhorn', 'hedgehog', 'shellback']);

/** Who covers whom: a beast in the key comes to help one of these that is after prey. */
const COVERS: Partial<Record<EnemyKind, readonly EnemyKind[]>> = {
  spitter: ['mossback', 'ramhorn'],
  skitter: ['skitter'],
};

/** Who keeps to a herd while grazing. */
const HERDS: ReadonlySet<EnemyKind> = new Set(['mossback', 'shellback', 'slug']);

/** A spar's stages, kept in the beast's `ecology` record. */
interface Spar {
  other: Entity;
  /** Seconds left in this clash. */
  timer: number;
  /** Clashes left before they part. */
  bouts: number;
}

/** Per beast: its spar if any, and how long until it will start another. */
interface Mood {
  spar: Spar | null;
  rest: number;
}

const moods = new WeakMap<Enemy, Mood>();

function moodOf(enemy: Enemy): Mood {
  let mood = moods.get(enemy);
  if (!mood) {
    mood = { spar: null, rest: 4 };
    moods.set(enemy, mood);
  }
  return mood;
}

const near = (sim: Simulation, at: Transform): boolean =>
  Math.hypot(at.x - sim.captainTransform.x, at.z - sim.captainTransform.z) < ECOLOGY_RANGE;

/** Whether a beast is free to do something of its own: idle, unhurt, with nobody on it. */
const free = (enemy: Enemy): boolean =>
  enemy.state === 'roam' && !enemy.alert && enemy.latched.length === 0 && enemy.hp > 0;

/** Steps a beast toward (x, z) at a walk, keeping to open ground. */
function stepToward(
  sim: Simulation,
  at: Transform,
  x: number,
  z: number,
  speed: number,
  dt: number,
): void {
  const dx = x - at.x;
  const dz = z - at.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-3) return;
  const step = Math.min(dist, speed * dt);
  const nx = at.x + (dx / dist) * step;
  const nz = at.z + (dz / dist) * step;
  if (sim.nav.canMove(at.x, at.z, nx, nz)) {
    at.x = nx;
    at.z = nz;
  }
  at.facing = Math.atan2(dx, dz);
}

/**
 * The ecology's say in an idle beast's step. True when it has decided what the beast does this
 * step (the usual roaming is skipped).
 */
export function ecologyStep(
  sim: Simulation,
  entity: Entity,
  enemy: Enemy,
  at: Transform,
  dt: number,
): boolean {
  if (!sim.story || !near(sim, at)) return false;
  const spec = ENEMY_SPECS[enemy.kind];
  if (spec.boss || spec.speed === 0) return false;
  const mood = moodOf(enemy);
  mood.rest = Math.max(0, mood.rest - dt);

  // Fire first: every beast backs away from a vent about to flare or flaring.
  for (const [, hazard] of sim.hazards.entries()) {
    if (hazard.kind !== 'flame') continue;
    const dx = at.x - hazard.toX;
    const dz = at.z - hazard.toZ;
    const dist = Math.hypot(dx, dz);
    if (dist < hazard.radius + enemy.radius + 1.5 && dist > 1e-3) {
      mood.spar = null;
      stepToward(sim, at, at.x + (dx / dist) * 3, at.z + (dz / dist) * 3, spec.speed, dt);
      return true;
    }
  }

  // A spar under way: close in, clash, back off, again.
  if (mood.spar) {
    const spar = mood.spar;
    const other = sim.enemies.get(spar.other);
    const there = other ? sim.transforms.get(spar.other) : undefined;
    if (!other || !there || !free(enemy) || other.hp <= 0 || other.latched.length > 0) {
      mood.spar = null;
      mood.rest = 20;
      return false;
    }
    spar.timer -= dt;
    const dist = Math.hypot(there.x - at.x, there.z - at.z);
    const reach = enemy.radius + other.radius + 0.2;
    if (dist > reach) {
      stepToward(sim, at, there.x, there.z, spec.speed * 0.8, dt);
    } else if (spar.timer <= 0) {
      // The clash: both knocked back a step, and a moment to shake their heads.
      sim.emit('slam', (at.x + there.x) / 2, (at.z + there.z) / 2);
      const ux = (at.x - there.x) / Math.max(dist, 1e-3);
      const uz = (at.z - there.z) / Math.max(dist, 1e-3);
      stepToward(sim, at, at.x + ux * 2, at.z + uz * 2, 20, 0.1);
      spar.bouts--;
      spar.timer = 1.6;
      if (spar.bouts <= 0) {
        mood.spar = null;
        mood.rest = 30;
      }
    }
    return true;
  }

  if (!free(enemy) || mood.rest > 0) return false;

  // Rivals: two of a kind close together square up.
  if (RIVALS.has(enemy.kind)) {
    for (const [otherEntity, other] of sim.enemies.entries()) {
      if (otherEntity === entity || other.kind !== enemy.kind || !free(other)) continue;
      const there = sim.transforms.require(otherEntity);
      if (Math.hypot(there.x - at.x, there.z - at.z) > 9) continue;
      const theirs = moodOf(other);
      if (theirs.spar || theirs.rest > 0) continue;
      mood.spar = { other: otherEntity, timer: 0.8, bouts: 3 };
      theirs.spar = { other: entity, timer: 0.8, bouts: 3 };
      sim.emit('chargeWindup', at.x, at.z);
      return true;
    }
  }

  // Allies: come to the help of one already after prey, and go for the same target.
  const covers = COVERS[enemy.kind];
  if (covers) {
    for (const [otherEntity, other] of sim.enemies.entries()) {
      if (otherEntity === entity || !other.alert || !covers.includes(other.kind)) continue;
      const there = sim.transforms.require(otherEntity);
      if (Math.hypot(there.x - at.x, there.z - at.z) > 11) continue;
      // Walk to the ally's side; once close, the usual hunt takes over as prey comes in range.
      stepToward(sim, at, other.targetX, other.targetZ, spec.speed, dt);
      return true;
    }
  }

  // Herds: a grazer that strays too far from its kind wanders back toward them.
  if (HERDS.has(enemy.kind)) {
    let sx = 0;
    let sz = 0;
    let n = 0;
    for (const [otherEntity, other] of sim.enemies.entries()) {
      if (otherEntity === entity || other.kind !== enemy.kind) continue;
      const there = sim.transforms.require(otherEntity);
      if (Math.hypot(there.x - at.x, there.z - at.z) > 16) continue;
      sx += there.x;
      sz += there.z;
      n++;
    }
    if (n > 0 && Math.hypot(sx / n - at.x, sz / n - at.z) > 5) {
      enemy.wanderX = sx / n;
      enemy.wanderZ = sz / n;
      enemy.wanderTimer = Math.max(enemy.wanderTimer, 2);
    }
  }
  return false;
}

/** Whether a gate lies just ahead of a charge that stopped against something. */
export function gateAhead(
  sim: Simulation,
  x: number,
  z: number,
): { entity: Entity; enemy: Enemy } | null {
  for (const [entity, enemy] of sim.enemies.entries()) {
    const box = enemy.shape;
    if (enemy.kind !== 'gate' || !box || enemy.hp <= 0) continue;
    if (Math.abs(x - box.x) <= box.w / 2 + 0.6 && Math.abs(z - box.z) <= box.d / 2 + 0.6) {
      return { entity, enemy };
    }
  }
  return null;
}

/**
 * Whether the straight line between two points is closed only by a gate (story Ramhorns charge
 * at prey they can see through the bramble, and so break the gate on the way).
 */
export function onlyGateBetween(
  sim: Simulation,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
): boolean {
  const dist = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(1, Math.ceil(dist / 0.5));
  let gate = false;
  for (let i = 1; i < steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const z = z0 + ((z1 - z0) * i) / steps;
    if (sim.nav.isWalkable(x, z)) continue;
    if (!gateAhead(sim, x, z)) return false;
    gate = true;
  }
  return gate;
}

/** How hard a Ramhorn's charge hits a gate it runs into (story only). */
export const RAM_GATE_DAMAGE = 90;
