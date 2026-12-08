import { describe, expect, it } from 'vitest';
import type { Simulation } from '../simulation/Simulation';
import { IDLE_SETTLE, IdleClock } from './idleClock';

describe('idle you can see (L2)', () => {
  it('marks a Sproutling once it has stood idle a moment, and forgets it once it moves on', () => {
    const worker = { state: 'idle' };
    const workers = new Map([[7, worker]]);
    const day = { elapsed: 0, workers };
    const sim = day as unknown as Simulation;
    const clock = new IdleClock();
    expect(clock.settled(sim)).toEqual([]);
    day.elapsed = IDLE_SETTLE / 2;
    expect(clock.settled(sim)).toEqual([]);
    day.elapsed = IDLE_SETTLE;
    expect(clock.settled(sim)).toEqual([7]);
    // Back to work, then idle again: the wait starts over.
    worker.state = 'carrying';
    expect(clock.settled(sim)).toEqual([]);
    worker.state = 'idle';
    day.elapsed = IDLE_SETTLE + 0.1;
    expect(clock.settled(sim)).toEqual([]);
    workers.delete(7);
    expect(clock.settled(sim)).toEqual([]);
  });
});
