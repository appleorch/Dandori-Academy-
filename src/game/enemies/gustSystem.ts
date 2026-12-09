import type { Box } from '../navigation/NavGrid';
import type { Simulation } from '../simulation/Simulation';

/**
 * Wind on the rooftops (C6). A gust lane is a stretch of roof the wind sweeps in bursts: each
 * burst is foretold by a second of streaming leaves, then blows for a few seconds along the
 * lane, pushing everyone and everything in it downwind. Over a roof's edge that means off it,
 * down to the roof below: nobody is lost, but a haul blown off the ridge is a haul to fetch
 * again. Leaden Soles keep the Warden's feet; nothing keeps the squad's.
 */
export interface GustSpawn extends Box {
  /** The way it blows, as a direction (need not be unit length). */
  dx: number;
  dz: number;
  /** Seconds from one burst to the next, and how far into the cycle the first comes. */
  period: number;
  offset: number;
  /** Seconds each burst blows; GUST.blow when absent. */
  blow?: number;
}

export const GUST = {
  /** Seconds a burst blows. */
  blow: 2.5,
  /** Seconds of warning before a burst. */
  warn: 1.2,
  /** How fast the wind pushes what stands in it, in units a second. */
  push: 3.4,
  /** How much a carried haul's crew holds it against the wind. */
  hauled: 0.5,
} as const;

/** Where a gust is in its cycle: seconds since its last burst began (from 0 to its period). */
function phase(gust: GustSpawn, elapsed: number): number {
  const t = (elapsed - gust.offset) % gust.period;
  return t < 0 ? t + gust.period : t;
}

/** Whether a gust is blowing now. */
export function gustBlowing(gust: GustSpawn, elapsed: number): boolean {
  return elapsed >= gust.offset && phase(gust, elapsed) < (gust.blow ?? GUST.blow);
}

/** Whether a gust is about to blow: the warning before each burst. */
export function gustRising(gust: GustSpawn, elapsed: number): boolean {
  return phase(gust, elapsed) >= gust.period - GUST.warn;
}

function inside(box: Box, x: number, z: number): boolean {
  return Math.abs(x - box.x) <= box.w / 2 && Math.abs(z - box.z) <= box.d / 2;
}

/** Pushes everyone and everything in a blowing lane downwind, where the ground lets it go. */
export function updateGusts(sim: Simulation, dt: number): void {
  const gusts = sim.level.gusts;
  if (!gusts || gusts.length === 0) return;
  for (const gust of gusts) {
    if (!gustBlowing(gust, sim.elapsed)) continue;
    if (!gustBlowing(gust, sim.previousElapsed)) sim.emit('gust', gust.x, gust.z);
    const length = Math.hypot(gust.dx, gust.dz) || 1;
    const ux = gust.dx / length;
    const uz = gust.dz / length;
    const shove = (x: number, z: number, strength: number): { x: number; z: number } | null => {
      const to = { x: x + ux * GUST.push * strength * dt, z: z + uz * GUST.push * strength * dt };
      return sim.nav.canMove(x, z, to.x, to.z) ? to : null;
    };
    for (const [entity, worker] of sim.workers.entries()) {
      if (worker.state === 'planted' || worker.state === 'attacking') continue;
      const at = sim.transforms.require(entity);
      if (!inside(gust, at.x, at.z)) continue;
      // In the air, the wind carries a Sproutling's whole flight with it, wherever it lands.
      if (worker.state === 'thrown') {
        const drift = { x: ux * GUST.push * dt, z: uz * GUST.push * dt };
        // Never into a wall: there the wind just batters it.
        if (!sim.nav.isWalkable(worker.throwToX + drift.x, worker.throwToZ + drift.z)) continue;
        worker.throwFromX += drift.x;
        worker.throwFromZ += drift.z;
        worker.throwToX += drift.x;
        worker.throwToZ += drift.z;
        continue;
      }
      const to = shove(at.x, at.z, worker.state === 'carrying' ? GUST.hauled : 1);
      if (to) {
        at.x = to.x;
        at.z = to.z;
      }
    }
    for (const [entity, carryable] of sim.carryables.entries()) {
      const at = sim.transforms.require(entity);
      if (!inside(gust, at.x, at.z)) continue;
      const crewed = carryable.carriers.length > 0;
      // A heavy haul barely shifts; a crew holds theirs half against the wind.
      const strength = (crewed ? GUST.hauled : 1) / Math.max(1, carryable.weight / 2);
      const to = shove(at.x, at.z, strength);
      if (to) {
        at.x = to.x;
        at.z = to.z;
      }
    }
    // The Warden, unless the Leaden Soles hold them down.
    const captain = sim.captainTransform;
    if (!sim.gear.has('leadSoles') && inside(gust, captain.x, captain.z)) {
      const to = shove(captain.x, captain.z, 0.8);
      if (to) {
        captain.x = to.x;
        captain.z = to.z;
        sim.physics.placeCaptain(captain);
      }
    }
  }
}
