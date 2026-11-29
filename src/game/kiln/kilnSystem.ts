import { KILN, WORKER } from '../core/config';
import type { Simulation } from '../simulation/Simulation';
import { spawnWorker } from '../world/spawn';
import { UPGRADE_EFFECT } from '../campaign/upgrades';
import { kindKilnSpot, SEED_LANDING } from './kilns';

/** Seconds a seed is in the air, from its Kiln to where it takes root. */
const SEED_FLIGHT = 0.7;

/** Turns queued deliveries into new workers, one at a time, up to the field cap. */
export function updateKiln(sim: Simulation, dt: number): void {
  const { kiln } = sim;
  // In the story each new Sproutling is shot out of its kind's Kiln as a seed and lands planted,
  // to be plucked, one after another. Past the field's limit the rest wait inside the Kiln.
  if (sim.story) {
    kiln.spawnTimer = Math.max(0, kiln.spawnTimer - dt);
    while (kiln.queue.length > 0 && sim.workers.size >= WORKER.maxOnField) {
      const kind = kiln.queue.shift();
      if (!kind) break;
      sim.kilnStore.push({ kind, growth: 0 });
      sim.emit('spawn', sim.level.kiln.x, sim.level.kiln.z);
    }
    if (kiln.queue.length === 0 || kiln.spawnTimer > 0) return;
    const kind = kiln.queue.shift();
    if (!kind) return;
    const from = kindKilnSpot(sim.level.kiln, kind);
    const angle = sim.rng.range(0, Math.PI * 2);
    const reach = sim.rng.range(SEED_LANDING.min, SEED_LANDING.max);
    const landing = sim.nav.nearestWalkable(
      from.x + Math.sin(angle) * reach,
      from.z + Math.cos(angle) * reach,
    );
    const entity = spawnWorker(sim, from.x, from.z, 'thrown', kind);
    const worker = sim.workers.require(entity);
    worker.seed = true;
    worker.throwFromX = from.x;
    worker.throwFromZ = from.z;
    worker.throwToX = landing.x;
    worker.throwToZ = landing.z;
    worker.throwTime = 0;
    worker.throwDuration = SEED_FLIGHT;
    sim.emit('spawn', from.x, from.z);
    kiln.spawnTimer =
      KILN.spawnInterval * (sim.abilities.has('kiln') ? UPGRADE_EFFECT.kilnInterval : 1);
    return;
  }
  kiln.spawnTimer = Math.max(0, kiln.spawnTimer - dt);
  if (kiln.queue.length === 0 || kiln.spawnTimer > 0 || sim.workers.size >= WORKER.maxOnField) {
    return;
  }

  const angle = sim.rng.range(0, Math.PI * 2);
  const spot = sim.nav.nearestWalkable(
    sim.hatchAt.x + Math.sin(angle) * KILN.spawnRing,
    sim.hatchAt.z + Math.cos(angle) * KILN.spawnRing,
  );
  spawnWorker(sim, spot.x, spot.z, 'idle', kiln.queue.shift());
  sim.emit('spawn', spot.x, spot.z);
  kiln.spawnTimer =
    KILN.spawnInterval * (sim.abilities.has('kiln') ? UPGRADE_EFFECT.kilnInterval : 1);
}
