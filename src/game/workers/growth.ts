import type { Point } from '../navigation/NavGrid';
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
