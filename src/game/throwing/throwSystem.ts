import type { InputState } from '../commands/input';
import { THROW } from '../core/config';
import type { Entity } from '../core/ecs';
import { NO_ENTITY } from '../core/ecs';
import type { Simulation } from '../simulation/Simulation';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import { THROW_LIFT, throwLanding } from '../world/terrain';
import { heightAt } from '../world/heightMap';

/**
 * Whether a throw from one spot to another goes as a lob (L3): up onto higher ground, or over
 * a wall or a crest in the way. Anything else is thrown flat and fast. Chosen by the throw
 * itself, so it needs no input of its own; the aim arc shows which is coming.
 */
export function isLob(
  sim: Simulation,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): boolean {
  const level = sim.level;
  const feet = heightAt(level, fromX, fromZ);
  const land = heightAt(level, toX, toZ);
  if (land - feet > THROW.lobRise) return true;
  if (!sim.wadeNav.lineOfSight(fromX, fromZ, toX, toZ)) return true;
  const ends = Math.max(feet, land) + THROW.lobRise;
  const dist = Math.hypot(toX - fromX, toZ - fromZ);
  const steps = Math.ceil(dist / 0.5);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (heightAt(level, fromX + (toX - fromX) * t, fromZ + (toZ - fromZ) * t) > ends) return true;
  }
  return false;
}

/** The kinds of Sproutling in the squad right now, ready to throw. */
function readyKinds(sim: Simulation): Set<SproutKind> {
  const kinds = new Set<SproutKind>();
  for (const [, worker] of sim.workers.entries()) {
    if (worker.state === 'follow' && worker.stun <= 0) kinds.add(worker.kind);
  }
  return kinds;
}

/**
 * The next kind after `from` in table order (or before it, going back) that is in `kinds`;
 * `from` itself if none is.
 */
function nextKind(from: SproutKind, kinds: Set<SproutKind>, direction: 1 | -1 = 1): SproutKind {
  const start = SPROUT_KINDS.indexOf(from);
  const count = SPROUT_KINDS.length;
  for (let step = 1; step <= count; step++) {
    const kind = SPROUT_KINDS[(((start + step * direction) % count) + count) % count];
    if (kinds.has(kind)) return kind;
  }
  return from;
}

/**
 * Chooses which kind of Sproutling the Warden throws: a key picks one, the cycle buttons step
 * to the next or the previous, and when the chosen kind runs out of the squad the next one present takes over.
 */
export function updateSelection(sim: Simulation, input: InputState): void {
  const kinds = readyKinds(sim);
  const before = sim.selected;
  // 'Any' throws whoever stands nearest; choosing a kind (or cycling) ends it.
  if (input.selectKind === 'any') sim.throwAny = kinds.size > 0;
  else if (input.selectKind || input.cycleKind || input.cycleBack) sim.throwAny = false;
  if (input.selectKind && input.selectKind !== 'any' && kinds.has(input.selectKind))
    sim.selected = input.selectKind;
  else if (input.cycleKind) sim.selected = nextKind(sim.selected, kinds);
  else if (input.cycleBack) sim.selected = nextKind(sim.selected, kinds, -1);
  else if (!kinds.has(sim.selected) && kinds.size > 0) {
    sim.selected = nextKind(sim.selected, kinds);
    if (input.throwHeld) sim.captainState.throwLatched = true;
  }
  if (sim.selected !== before && (input.selectKind || input.cycleKind || input.cycleBack)) {
    const { x, z } = sim.captainTransform;
    sim.emit('select', x, z, 1 + SPROUT_KINDS.indexOf(sim.selected) * 0.12);
  }
}

/** While throw is held, launches the squad member of the chosen kind nearest the captain at the cursor. */
export function updateThrowing(sim: Simulation, input: InputState, dt: number): void {
  const state = sim.captainState;
  state.throwCooldown = Math.max(0, state.throwCooldown - dt);
  if (!input.throwHeld) state.throwLatched = false;
  if (!input.throwHeld || input.whistleHeld || state.throwCooldown > 0 || state.throwLatched)
    return;

  const from = sim.captainTransform;
  let chosen: Entity = NO_ENTITY;
  let chosenDist: number = THROW.pickupRange;
  for (const [entity, worker] of sim.workers.entries()) {
    if (worker.state !== 'follow' || worker.stun > 0) continue;
    if (!sim.throwAny && worker.kind !== sim.selected) continue;
    if (worker.party !== sim.activeWarden) continue;
    const at = sim.transforms.require(entity);
    const dist = Math.hypot(at.x - from.x, at.z - from.z);
    if (dist < chosenDist) {
      chosen = entity;
      chosenDist = dist;
    }
  }
  if (chosen === NO_ENTITY) return;

  const worker = sim.workers.require(chosen);
  // Aim assist: a throw aimed near an enemy goes for the enemy itself.
  let aimX = sim.cursor.x;
  let aimZ = sim.cursor.z;
  let lockDist: number = THROW.aimAssist;
  for (const [entity, enemy] of sim.enemies.entries()) {
    // Gates are aimed at like ground, so a throw can still clear one.
    if (enemy.shape) continue;
    const at = sim.transforms.require(entity);
    const dist = Math.hypot(at.x - sim.cursor.x, at.z - sim.cursor.z) - enemy.radius;
    if (enemy.hp > 0 && dist < lockDist) {
      lockDist = dist;
      aimX = at.x;
      aimZ = at.z;
    }
  }
  // A little scatter keeps a volley from landing on a single point. Water is somewhere a
  // Sproutling can land: a Dewling wades, anything else flounders until whistled out.
  let landX = aimX + sim.rng.range(-THROW.scatter, THROW.scatter);
  let landZ = aimZ + sim.rng.range(-THROW.scatter, THROW.scatter);
  // On terrain, high ground may be out of the kind's reach, and a ridge may be in the way.
  if (sim.terrain) {
    const lift = THROW_LIFT[worker.kind] ?? THROW_LIFT.ember;
    ({ x: landX, z: landZ } = throwLanding(sim.terrain, from.x, from.z, landX, landZ, lift));
  }
  const landing = sim.wadeNav.nearestWalkable(landX, landZ);
  worker.state = 'thrown';
  worker.throwFromX = from.x;
  worker.throwFromZ = from.z;
  worker.throwToX = landing.x;
  worker.throwToZ = landing.z;
  worker.throwTime = 0;
  worker.lob = isLob(sim, from.x, from.z, landing.x, landing.z);
  worker.throwDuration = Math.max(
    THROW.minDuration,
    Math.hypot(landing.x - from.x, landing.z - from.z) / THROW.speed,
  );
  from.facing = Math.atan2(landing.x - from.x, landing.z - from.z);
  state.throwCooldown = THROW.cooldown;
  sim.emit('throw', from.x, from.z, 0, worker.kind);
}
