import type { Simulation } from '../simulation/Simulation';

/**
 * Idle you can see (L2): a Sproutling left idle this long sits down, with a "?" over it. Long
 * enough that one between jobs (a throw landing, a haul set down) does not flicker.
 */
export const IDLE_SETTLE = 1.5;

/** When each idle Sproutling went idle, by the day's clock, for the sit and the "?". */
export class IdleClock {
  private since = new Map<number, number>();

  /** Updates from the day, and returns those idle for at least `IDLE_SETTLE`. */
  settled(sim: Simulation): number[] {
    const out: number[] = [];
    for (const [entity, worker] of sim.workers.entries()) {
      if (worker.state !== 'idle') {
        this.since.delete(entity);
        continue;
      }
      const began = this.since.get(entity);
      if (began === undefined) this.since.set(entity, sim.elapsed);
      else if (sim.elapsed - began >= IDLE_SETTLE) out.push(entity);
    }
    for (const entity of this.since.keys()) if (!sim.workers.has(entity)) this.since.delete(entity);
    return out;
  }
}
