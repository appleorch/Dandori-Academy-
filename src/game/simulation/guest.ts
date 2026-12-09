import { GUEST } from '../core/config';
import type { GuestSpawn } from '../world/levelTypes';
import type { Simulation } from './Simulation';

/**
 * Escort's second form (J1a): a person from the story seen along a route. They wait until the
 * Warden comes, then walk leg by leg while the Warden keeps close, stopping to study or gather
 * where the route says. Beasts come for them as for the Warden; out of hearts, the day is lost.
 */
export interface Guest {
  who: GuestSpawn['who'];
  errand: string;
  x: number;
  z: number;
  facing: number;
  hp: number;
  invuln: number;
  /** The route point they are walking to (or staying at). */
  leg: number;
  /** Seconds left at a stop, or 0 while walking. */
  staying: number;
  /** Stops already made, by route point, so each is made once. */
  stayed: number;
  started: boolean;
  arrived: boolean;
  /** Why they are not walking just now, for the HUD. */
  held: 'waiting' | 'warden' | 'beast' | 'studying' | null;
  /** The route's whole length, and how much of it is behind them. */
  length: number;
  walked: number;
}

export function makeGuest(spawn: GuestSpawn): Guest {
  const [first] = spawn.route;
  let length = 0;
  for (let i = 1; i < spawn.route.length; i++) {
    const a = spawn.route[i - 1];
    const b = spawn.route[i];
    length += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return {
    who: spawn.who,
    errand: spawn.errand,
    x: first.x,
    z: first.z,
    facing: 0,
    hp: GUEST.hp,
    invuln: 0,
    leg: 1,
    staying: 0,
    stayed: 0,
    started: false,
    arrived: false,
    held: 'waiting',
    length: Math.max(1, length),
    walked: 0,
  };
}

/** Moves the guest on a step. Returns true on the step they set off. */
export function updateGuest(sim: Simulation, guest: Guest, dt: number): boolean {
  const route = sim.level.guest?.route ?? [];
  guest.invuln = Math.max(0, guest.invuln - dt);
  if (guest.arrived || guest.hp <= 0) return false;
  const warden = sim.captainTransform;
  const toWarden = Math.hypot(warden.x - guest.x, warden.z - guest.z);
  if (!guest.started) {
    if (toWarden > GUEST.start) return false;
    guest.started = true;
    guest.held = null;
    return true;
  }
  if (guest.staying > 0) {
    guest.staying = Math.max(0, guest.staying - dt);
    guest.held = guest.staying > 0 ? 'studying' : null;
    return false;
  }
  if (toWarden > GUEST.near) {
    guest.held = 'warden';
    return false;
  }
  for (const [entity, enemy] of sim.enemies.entries()) {
    if (enemy.hp <= 0 || enemy.kind === 'gate' || enemy.kind === 'mound') continue;
    const at = sim.transforms.require(entity);
    if (Math.hypot(at.x - guest.x, at.z - guest.z) < GUEST.cower + enemy.radius) {
      guest.held = 'beast';
      return false;
    }
  }
  guest.held = null;
  const target = route[guest.leg];
  if (!target) return false;
  const dx = target.x - guest.x;
  const dz = target.z - guest.z;
  const dist = Math.hypot(dx, dz);
  const step = Math.min(dist, GUEST.speed * dt);
  if (dist > 1e-3) {
    guest.facing = Math.atan2(dx, dz);
    guest.x += (dx / dist) * step;
    guest.z += (dz / dist) * step;
    guest.walked = Math.min(guest.length, guest.walked + step);
  }
  if (dist - step <= 1e-3) {
    if ((target.stay ?? 0) > 0 && guest.stayed < guest.leg) {
      guest.stayed = guest.leg;
      guest.staying = target.stay ?? 0;
      guest.held = 'studying';
    }
    guest.leg++;
    if (guest.leg >= route.length) {
      guest.arrived = guest.staying <= 0;
      if (!guest.arrived) guest.leg = route.length - 1;
    }
  }
  return false;
}

/** A blow landing within `range` of a point hurts the guest there too. */
export function hurtGuestNear(sim: Simulation, x: number, z: number, range: number): void {
  const guest = sim.guest;
  if (!guest || !guest.started || guest.arrived || guest.invuln > 0 || guest.hp <= 0) return;
  if (Math.hypot(guest.x - x, guest.z - z) > range) return;
  guest.hp--;
  guest.invuln = GUEST.invuln;
  sim.emit('relicDown', guest.x, guest.z);
}
