import type { Entity } from '../core/ecs';
import type { Point } from '../navigation/NavGrid';
import { joinSquad } from './squad';
import type { Simulation } from '../simulation/Simulation';
import { drinkDewdrop, stageOf } from './sprouts';

/**
 * The story's growing: Dewdrops of nectar that a Sproutling drinks to grow a stage. It never
 * happens outside the story (`Simulation.story`), so measured paces never see it.
 */

/** How close a Sproutling must come to a Dewdrop to drink it. */
const DRINK_RANGE = 0.8;

/** A Dewdrop falls where a beast went down, a little to one side of its carcass. */
export function dropDewdrop(sim: Simulation, at: Point): void {
  if (!sim.story) return;
  const spot = sim.nav.nearestWalkable(at.x - 1.2, at.z + 0.6);
  sim.dewdrops.push({ x: spot.x, z: spot.z });
  sim.entityVersion++;
}

/** Any Sproutling on its feet that reaches a Dewdrop, and still has growing to do, drinks it. */
export function updateDewdrops(sim: Simulation): void {
  if (sim.dewdrops.length === 0) return;
  for (let i = sim.dewdrops.length - 1; i >= 0; i--) {
    const drop = sim.dewdrops[i];
    for (const [entity, worker] of sim.workers.entries()) {
      if (worker.state === 'thrown' || worker.state === 'planted') continue;
      if (stageOf(worker.growth) === 'bloom') continue;
      const at = sim.transforms.require(entity);
      if (Math.hypot(at.x - drop.x, at.z - drop.z) > DRINK_RANGE) continue;
      worker.growth = drinkDewdrop(worker.growth);
      sim.emit('nectar', at.x, at.z, worker.growth, worker.kind);
      sim.dewdrops.splice(i, 1);
      sim.entityVersion++;
      break;
    }
  }
}

/** How far from the Warden a sprout can be plucked: far enough to work through a patch in one sweep. */
export const PLUCK_RANGE = 6;
/** Seconds between plucks while the action key is held: a sweep through a patch. */
export const PLUCK_INTERVAL = 0.15;

/** Sprouts in the ground within `range` of the Warden, nearest first. */
function sproutsInReach(sim: Simulation, range: number): Entity[] {
  const { x, z } = sim.captainTransform;
  const found: { entity: Entity; dist: number }[] = [];
  for (const [entity, worker] of sim.workers.entries()) {
    if (worker.state !== 'planted') continue;
    const at = sim.transforms.require(entity);
    const dist = Math.hypot(at.x - x, at.z - z);
    if (dist <= range) found.push({ entity, dist });
  }
  return found.sort((a, b) => a.dist - b.dist).map((f) => f.entity);
}

/**
 * Plucks up to `count` sprouts nearest the Warden, within `range`; each joins the squad.
 * Returns how many were plucked.
 */
export function pluck(sim: Simulation, count = 1, range = PLUCK_RANGE): number {
  const picked = sproutsInReach(sim, range).slice(0, count);
  for (const entity of picked) {
    const worker = sim.workers.require(entity);
    joinSquad(sim, entity, worker);
    const at = sim.transforms.require(entity);
    sim.emit('pluck', at.x, at.z, 0, worker.kind);
    sim.stats.plucked++;
  }
  return picked.length;
}

/** How many sprouts are in the Warden's reach. */
export function sproutsNear(sim: Simulation, range = PLUCK_RANGE): number {
  return sproutsInReach(sim, range).length;
}
