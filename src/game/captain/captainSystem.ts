import { hurtGuestNear } from '../simulation/guest';
import type { InputState } from '../commands/input';
import { throwKnack } from './wardens';
import { CAPTAIN } from '../core/config';
import { SPROUTS } from '../workers/sprouts';
import { DEEP, WARDEN_SAFE_DROP } from '../world/terrain';
import type { Simulation } from '../simulation/Simulation';

/** Moves the captain, clamps the cursor to command range and refreshes the squad's path field. */
export function updateCaptain(sim: Simulation, input: InputState, dt: number): void {
  const state = sim.captainState;
  const transform = sim.captainTransform;
  state.invuln = Math.max(0, state.invuln - dt);

  const length = Math.hypot(input.moveX, input.moveZ);
  if (length > 0) {
    const dirX = input.moveX / length;
    const dirZ = input.moveZ / length;
    const fromX = transform.x;
    const fromZ = transform.z;
    let stepX = dirX * CAPTAIN.speed * dt;
    let stepZ = dirZ * CAPTAIN.speed * dt;
    // Uphill is slower, downhill a little quicker (on a level with terrain).
    const factor = sim.wadeNav.slope(fromX, fromZ, stepX, stepZ);
    stepX *= factor;
    stepZ *= factor;
    sim.physics.moveCaptain(stepX, stepZ, transform);
    // The physics world has no ledges, slopes or deep water; the nav grid does, and it has
    // the last word. With the Diving Bell the Warden walks the lake bed like a Dewling.
    const swims = sim.gear.has('divingBell');
    const nav = swims ? sim.wadeNav : sim.nav;
    const climbs = sim.gear.has('grappleVine');
    // With Hobnail Boots a frozen pond is ground like any other, to the Warden alone.
    const skates = sim.frozen && sim.gear.has('hobnails');
    const refused = (x: number, z: number): boolean =>
      nav.climbsBetween(fromX, fromZ, x, z, climbs) ||
      (!swims && !skates && nav.waterAt(x, z) === DEEP);
    // Where the full move is refused, slide along the edge on one axis, as the Sproutlings do.
    if (refused(transform.x, transform.z)) {
      const movedX = transform.x - fromX;
      const movedZ = transform.z - fromZ;
      transform.x = fromX;
      transform.z = fromZ;
      if (nav.terrain) {
        if (Math.abs(movedX) > 1e-6 && !refused(fromX + movedX, fromZ))
          transform.x = fromX + movedX;
        else if (Math.abs(movedZ) > 1e-6 && !refused(fromX, fromZ + movedZ))
          transform.z = fromZ + movedZ;
      }
      sim.physics.placeCaptain(transform);
    }
    transform.facing = Math.atan2(dirX, dirZ);
    // A long drop off a cliff edge costs a heart (cells hold the ground the rules use).
    const field = sim.nav.terrain;
    if (field) {
      const from = sim.nav.cellIndexAt(fromX, fromZ);
      const to = sim.nav.cellIndexAt(transform.x, transform.z);
      if (from !== to && field.cell(from) - field.cell(to) > WARDEN_SAFE_DROP) {
        damageCaptain(sim, transform.x, transform.z);
      }
    }
  }

  const dx = input.cursorX - transform.x;
  const dz = input.cursorZ - transform.z;
  const reach = Math.hypot(dx, dz);
  // How far the cursor reaches is how far the chosen kind of Sproutling can be thrown.
  // With both Wardens out, the first throws a little further (I8).
  const range = SPROUTS[sim.selected].throwRange * throwKnack(sim);
  const scale = reach > range ? range / reach : 1;
  sim.cursor.x = transform.x + dx * scale;
  sim.cursor.z = transform.z + dz * scale;

  const anchor = sim.nav.nearestWalkable(transform.x, transform.z);
  sim.anchor.x = anchor.x;
  sim.anchor.z = anchor.z;
  sim.squadField.target(sim.nav.cellIndexAt(anchor.x, anchor.z));
}

/**
 * Hurts every Warden within `range` of (x, z): the one in play, and in co-op the second
 * player's too.
 */
export function hurtWardensNear(
  sim: Simulation,
  x: number,
  z: number,
  range: number,
  fromX: number,
  fromZ: number,
): void {
  const captain = sim.captainTransform;
  if (Math.hypot(captain.x - x, captain.z - z) <= range) damageCaptain(sim, fromX, fromZ);
  const partner = sim.partnerWarden;
  if (partner && Math.hypot(partner.x - x, partner.z - z) <= range) sim.hurtPartner();
  hurtGuestNear(sim, x, z, range);
}

/**
 * Applies a hit from the given point: the captain loses a heart and is knocked
 * back, unless still invulnerable from the last hit.
 */
export function damageCaptain(sim: Simulation, fromX: number, fromZ: number): void {
  const state = sim.captainState;
  if (state.invuln > 0) return;
  state.hp--;
  state.invuln = CAPTAIN.invulnTime;
  const transform = sim.captainTransform;
  const dx = transform.x - fromX;
  const dz = transform.z - fromZ;
  const dist = Math.hypot(dx, dz);
  if (dist > 1e-3) {
    const push = CAPTAIN.knockback / dist;
    sim.physics.moveCaptain(dx * push, dz * push, transform);
  }
  sim.emit('captainHurt', transform.x, transform.z);
  if (state.hp <= 0) sim.ended = 'captainDown';
}
