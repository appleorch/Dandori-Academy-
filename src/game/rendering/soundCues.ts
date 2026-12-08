import { audio } from '../audio/audioManager';
import type { Entity } from '../core/ecs';
import type { WorkerState } from '../simulation/components';
import type { Simulation } from '../simulation/Simulation';

/** Seconds a Sproutling stands idle after a job before its cue sounds. */
const IDLE_CUE_SECONDS = 2;
/** At most one idle cue in this many seconds: a nudge, not a nag. */
const IDLE_CUE_GAP = 4;
/** States a Sproutling leaves for idle when its job is done, rather than by being set down. */
const BUSY: ReadonlySet<WorkerState> = new Set(['toCarry', 'carrying', 'toAttack', 'attacking']);

/**
 * Sound as information (K2), heard from where it happens: a haul's crew lifting it, a
 * Sproutling left idle after its job with nothing else to do, and one falling into peril (on
 * fire, or out of its depth). Read from the simulation each frame, which it never changes.
 */
export class SoundCues {
  private sim: Simulation | null = null;
  private moving = new Map<Entity, boolean>();
  private state = new Map<Entity, WorkerState>();
  /** When each Sproutling idle after a job went idle; dropped once cued or busy again. */
  private idleAt = new Map<Entity, number>();
  private peril = new Map<Entity, string | null>();
  private lastIdleCue = -Infinity;

  update(sim: Simulation): void {
    if (sim !== this.sim) {
      this.sim = sim;
      this.moving.clear();
      this.state.clear();
      this.idleAt.clear();
      this.peril.clear();
    }
    const now = sim.elapsed;
    for (const [entity, carryable] of sim.carryables.entries()) {
      const moving = carryable.moving && carryable.carriers.length > 0;
      const was = this.moving.get(entity);
      if (moving && was === false) {
        const at = sim.transforms.get(entity);
        if (at) audio.play('staffed', { at: { x: at.x, z: at.z } });
      }
      this.moving.set(entity, moving);
    }
    for (const [entity, worker] of sim.workers.entries()) {
      const at = sim.transforms.get(entity);
      if (!at) continue;
      const before = this.state.get(entity);
      if (worker.state === 'idle' && before !== undefined && BUSY.has(before)) {
        this.idleAt.set(entity, now);
      } else if (worker.state !== 'idle') {
        this.idleAt.delete(entity);
      }
      const since = this.idleAt.get(entity);
      if (since !== undefined && now - since >= IDLE_CUE_SECONDS) {
        this.idleAt.delete(entity);
        if (now - this.lastIdleCue >= IDLE_CUE_GAP && worker.peril === null) {
          this.lastIdleCue = now;
          audio.play('idled', { at: { x: at.x, z: at.z } });
        }
      }
      this.state.set(entity, worker.state);
      const peril = worker.peril;
      if (peril !== null && this.peril.get(entity) === null) {
        audio.play('peril', { at: { x: at.x, z: at.z } });
      }
      this.peril.set(entity, peril);
    }
  }
}
