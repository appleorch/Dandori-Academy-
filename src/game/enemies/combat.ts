import type { Entity } from '../core/ecs';
import type { Enemy, Transform } from '../simulation/components';
import type { Simulation } from '../simulation/Simulation';
import { BEACON } from '../core/config';
import { beastDamage, isOpen, walkersCanReach } from './beasts';
import { ENEMY_SPECS, type EnemyKind } from './enemyKinds';
import type { GateSpawn } from '../world/levelTypes';
import { SPROUTS, type SproutKind } from '../workers/sprouts';

/** The kind that truly hurts the Hollow Warden in each of its phases. */
export const WARDEN_WEAKNESS: readonly SproutKind[] = ['stone', 'ember', 'dew', 'spark'];
/** The share of damage any other kind does to it. */
export const WARDEN_GLANCING = 0.12;

export function wardenWeakness(enemy: Enemy): SproutKind {
  return WARDEN_WEAKNESS[Math.min(enemy.phase, WARDEN_WEAKNESS.length - 1)];
}

/** Distance from a point to an enemy's surface: its circle, or a gate's rectangle. */
export function enemyReach(enemy: Enemy, at: Transform, x: number, z: number): number {
  if (enemy.shape) {
    const dx = Math.max(0, Math.abs(x - enemy.shape.x) - enemy.shape.w / 2);
    const dz = Math.max(0, Math.abs(z - enemy.shape.z) - enemy.shape.d / 2);
    return Math.hypot(dx, dz);
  }
  return Math.hypot(at.x - x, at.z - z) - enemy.radius;
}

/** True while nothing can hurt it: a Lanternroot with a living root-knot, or a Snuffer in the dark. */
export function isShielded(sim: Simulation, entity: Entity, enemy: Enemy): boolean {
  if (enemy.kind === 'snuffer') {
    const at = sim.transforms.get(entity);
    return at !== undefined && !inBeaconLight(sim, at.x, at.z);
  }
  if (enemy.kind !== 'lanternroot') return false;
  for (const [, knot] of sim.enemies.entries()) {
    if (knot.parent === entity && knot.hp > 0) return true;
  }
  return false;
}

/** Fraction of damage that gets through right now: armour outside recovery, nothing while shielded. */
/**
 * Fights with a rhythm (L4). A Sproutling thrown onto a beast's back staggers it: it stands
 * open (full damage, no shaking off) for `time`, and cannot be staggered again for `cooldown`.
 * While any beast is open (staggered, winded after a charge or a slam, a beetle flipped, a grub
 * surfaced, a hedgehog curled) a thrown Sproutling lands with `impact` times the blow. Bosses
 * keep their own rules for both.
 */
export const OPEN = { time: 1.4, cooldown: 6, impact: 2, back: -0.3 } as const;

/** Beasts whose own rules decide when they are open (see beasts.ts), and bosses, never stagger. */
const OWN_OPENING: ReadonlySet<EnemyKind> = new Set([
  'shellback',
  'grub',
  'hedgehog',
  'mimic',
  'slug',
  'moth',
  'galewing',
  'sparkwasp',
]);

/**
 * Whether a beast is open to a doubled thrown blow now. Bosses are left out: their own winded
 * spells already take full damage, and their phases are paced to that.
 */
export function isOpenToThrow(enemy: Enemy): boolean {
  if (ENEMY_SPECS[enemy.kind].boss) return false;
  return enemy.state === 'recover' || isOpen(enemy);
}

/** Whether it is reeling from a stagger now, for drawing. */
export function isDazed(enemy: Enemy): boolean {
  return enemy.state === 'recover' && enemy.openCool > OPEN.cooldown - OPEN.time;
}

/** A Sproutling thrown from (x, z) landed on a beast: staggers it if it came from behind (L4). */
export function hitFromBehind(
  sim: Simulation,
  enemy: Enemy,
  at: Transform,
  x: number,
  z: number,
): void {
  const spec = ENEMY_SPECS[enemy.kind];
  if (spec.boss || spec.attack === 'none' || enemy.shape || OWN_OPENING.has(enemy.kind)) return;
  if (enemy.openCool > 0 || (enemy.state !== 'roam' && enemy.state !== 'windup')) return;
  const dx = x - at.x;
  const dz = z - at.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-3) return;
  if ((dx * Math.sin(at.facing) + dz * Math.cos(at.facing)) / length > OPEN.back) return;
  enemy.state = 'recover';
  enemy.timer = OPEN.time;
  enemy.openCool = OPEN.cooldown;
  sim.emit('stagger', at.x, at.z);
}

export function damageTaken(sim: Simulation, entity: Entity, enemy: Enemy): number {
  if (isShielded(sim, entity, enemy)) return 0;
  const own = beastDamage(enemy);
  if (own !== undefined) return own;
  return enemy.state === 'recover' ? 1 : ENEMY_SPECS[enemy.kind].armour;
}

/** True inside the glow of any lit beacon. */
export function inBeaconLight(sim: Simulation, x: number, z: number): boolean {
  return sim.beacons.some(
    (beacon) => beacon.lit && Math.hypot(beacon.x - x, beacon.z - z) <= BEACON.glow,
  );
}

/** Whether workers should bother attacking it: alive, and not fully shielded. */
export function isTargetable(sim: Simulation, entity: Entity, enemy: Enemy): boolean {
  return enemy.hp > 0 && walkersCanReach(enemy) && damageTaken(sim, entity, enemy) > 0;
}

/**
 * Deals `amount` damage from a Sproutling of `kind`. Crystal gates only really give way to
 * Stonelings; everyone else barely scratches them.
 */
export function damageEnemy(
  sim: Simulation,
  entity: Entity,
  enemy: Enemy,
  amount: number,
  kind: SproutKind = 'ember',
): void {
  const style = (enemy.shape as GateSpawn | null)?.style;
  let share =
    style === 'crystal' ? SPROUTS[kind].crystal : style === 'bramble' ? SPROUTS[kind].bramble : 1;
  // The Hollow Warden: in each phase only one kind truly hurts it.
  if (enemy.kind === 'hollowwarden' && kind !== wardenWeakness(enemy)) share *= WARDEN_GLANCING;
  enemy.hp -= amount * share * damageTaken(sim, entity, enemy);
}

/** Where a worker should stand to attack: the gate face nearest to it, or the enemy itself. */
export function approachPoint(
  sim: Simulation,
  enemy: Enemy,
  at: Transform,
  fromX: number,
  fromZ: number,
): { x: number; z: number } {
  const box = enemy.shape;
  if (!box) return { x: at.x, z: at.z };
  const x = Math.max(box.x - box.w / 2, Math.min(box.x + box.w / 2, fromX));
  const z = Math.max(box.z - box.d / 2, Math.min(box.z + box.d / 2, fromZ));
  const outX = Math.sign(fromX - x) * 0.6;
  const outZ = Math.sign(fromZ - z) * 0.6;
  return sim.nav.nearestWalkable(x + outX, z + outZ);
}
