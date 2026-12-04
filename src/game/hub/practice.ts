import { ENEMY, ENEMY_SPECS, HAZARDS, type EnemyKind } from '../enemies/enemyKinds';
import type { Point } from '../navigation/NavGrid';

/**
 * Telegraph practice in the vault's habitats (ROADMAP E3): a beast already beaten winds up its
 * own attack at the Warden, with its own telegraph and its own wind-up time, and the Warden
 * steps out of the marked ground before it lands. Nothing is lost here; it is for learning the
 * tells.
 */

/** The practice ring's radius, and the Warden's walking speed in it. */
export const PRACTICE_ARENA = 10;
export const PRACTICE_SPEED = 6;
export const PRACTICE_STRIKES = 8;

export type StrikeShape =
  | { kind: 'circle'; x: number; z: number; r: number }
  | { kind: 'lane'; x: number; z: number; dx: number; dz: number; length: number; width: number };

export interface Strike {
  shape: StrikeShape;
  /** Seconds of telegraph before it lands. */
  windup: number;
  /** Where the beast stands for it. */
  from: Point;
}

/** Whether a beast has an attack to practise against. */
export function canPractise(kind: EnemyKind): boolean {
  return ENEMY_SPECS[kind].attack !== 'none';
}

/** The next strike a beast aims at the Warden, from where it stands. */
export function strikeAt(kind: EnemyKind, beast: Point, warden: Point): Strike {
  const spec = ENEMY_SPECS[kind];
  const r = spec.radius || 1;
  const dx = warden.x - beast.x;
  const dz = warden.z - beast.z;
  const dist = Math.hypot(dx, dz) || 1;
  const ux = dx / dist;
  const uz = dz / dist;
  // Biters and slammers close in first, to just short of the Warden.
  const closeIn = (reach: number): Point => {
    const stop = Math.max(0, dist - reach);
    return { x: beast.x + ux * stop, z: beast.z + uz * stop };
  };
  const windup = spec.windup;
  switch (spec.attack) {
    case 'bite': {
      const from = closeIn(ENEMY.biteRange + r * 0.5);
      return {
        from,
        windup,
        shape: { kind: 'circle', x: warden.x, z: warden.z, r: ENEMY.biteRange + r * 0.3 },
      };
    }
    case 'slam': {
      const from = closeIn(ENEMY.slamReach);
      return {
        from,
        windup,
        shape: { kind: 'circle', x: from.x, z: from.z, r: HAZARDS.slam.radius },
      };
    }
    case 'charge':
      return {
        from: beast,
        windup,
        shape: {
          kind: 'lane',
          x: beast.x,
          z: beast.z,
          dx: ux,
          dz: uz,
          length: spec.chargeSpeed * spec.chargeTime,
          width: r * 2 + 0.6,
        },
      };
    default:
      // Spitters lob at where the Warden stands now.
      return {
        from: beast,
        windup,
        shape: { kind: 'circle', x: warden.x, z: warden.z, r: HAZARDS.glob.radius },
      };
  }
}

/** Whether a strike catches the Warden (a body's width counts). */
export function caught(shape: StrikeShape, p: Point, body = 0.4): boolean {
  if (shape.kind === 'circle') return Math.hypot(p.x - shape.x, p.z - shape.z) <= shape.r + body;
  const along = (p.x - shape.x) * shape.dx + (p.z - shape.z) * shape.dz;
  const across = Math.abs((p.x - shape.x) * -shape.dz + (p.z - shape.z) * shape.dx);
  return along >= -body && along <= shape.length + body && across <= shape.width / 2 + body;
}

/** One step of the Warden toward where the player points, kept inside the ring. */
export function stepToward(at: Point, aim: Point, dt: number): Point {
  const dx = aim.x - at.x;
  const dz = aim.z - at.z;
  const dist = Math.hypot(dx, dz);
  const move = Math.min(dist, PRACTICE_SPEED * dt);
  let x = dist > 0 ? at.x + (dx / dist) * move : at.x;
  let z = dist > 0 ? at.z + (dz / dist) * move : at.z;
  const out = Math.hypot(x, z);
  if (out > PRACTICE_ARENA - 0.5) {
    x *= (PRACTICE_ARENA - 0.5) / out;
    z *= (PRACTICE_ARENA - 0.5) / out;
  }
  return { x, z };
}
