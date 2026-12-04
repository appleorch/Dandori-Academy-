import { NO_ENTITY, type Entity } from '../core/ecs';
import { isDormant } from '../enemies/beasts';
import { ENEMY_SPECS, type EnemyKind } from '../enemies/enemyKinds';
import type { Simulation } from '../simulation/Simulation';
import type { PhotoGoal } from './photoGoals';

export { PHOTO_GOALS, mergePhotos, type PhotoGoal } from './photoGoals';

/** The field camera (E4). */
export const PHOTO = {
  /** How far off a beast can be and still fill a photo. */
  range: 12,
  /** Nearer than this, a photo is a close-up. */
  close: 4.5,
  /** Seconds between two photos. */
  wind: 1,
} as const;

/** Things in the field that are not beasts to photograph. */
const NOT_BEASTS: ReadonlySet<EnemyKind> = new Set(['gate', 'mound', 'rootknot', 'sparkwasp']);

/** Whether a kind of enemy is a beast the camera can photograph. */
export function photographable(kind: EnemyKind): boolean {
  return !NOT_BEASTS.has(kind) && ENEMY_SPECS[kind] !== undefined;
}

/** The beast the camera would photograph now: the nearest in range of the Warden, or none. */
export function photoTarget(sim: Simulation): Entity {
  const warden = sim.captainTransform;
  let best: Entity = NO_ENTITY;
  let bestDist: number = PHOTO.range;
  for (const [entity, enemy] of sim.enemies.entries()) {
    if (enemy.hp <= 0 || !photographable(enemy.kind) || isDormant(enemy)) continue;
    const at = sim.transforms.require(entity);
    const dist = Math.hypot(at.x - warden.x, at.z - warden.z);
    if (dist < bestDist) {
      best = entity;
      bestDist = dist;
    }
  }
  return best;
}

/** What a photo of a beast, taken now, shows: always a portrait, perhaps a close-up or action. */
export function photoGoals(sim: Simulation, entity: Entity): PhotoGoal[] {
  const enemy = sim.enemies.require(entity);
  const at = sim.transforms.require(entity);
  const warden = sim.captainTransform;
  const goals: PhotoGoal[] = ['portrait'];
  if (Math.hypot(at.x - warden.x, at.z - warden.z) <= PHOTO.close) goals.push('close');
  const busy =
    enemy.state === 'windup' ||
    enemy.state === 'charge' ||
    (enemy.alert && enemy.state === 'roam') ||
    enemy.latched.length > 0;
  if (busy) goals.push('action');
  return goals;
}

/**
 * Takes a photo of the nearest beast, if any is in range and the camera has wound on. The goals
 * it meets are noted in the day's photos (by kind). Returns the beast's kind and the goals newly
 * met today, or null when there was nothing to photograph.
 */
export function takePhoto(sim: Simulation): { kind: EnemyKind; goals: PhotoGoal[] } | null {
  if (sim.elapsed < sim.photoReadyAt) return null;
  const target = photoTarget(sim);
  if (target === NO_ENTITY) return null;
  sim.photoReadyAt = sim.elapsed + PHOTO.wind;
  const kind = sim.enemies.require(target).kind;
  const had = sim.photos[kind] ?? [];
  const goals = photoGoals(sim, target).filter((goal) => !had.includes(goal));
  sim.photos[kind] = [...had, ...goals];
  const at = sim.transforms.require(target);
  sim.emit('select', at.x, at.z, 2);
  return { kind, goals };
}
