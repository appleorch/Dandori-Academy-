import { describe, expect, it, vi } from 'vitest';
import { audio } from '../audio/audioManager';
import type { Simulation } from '../simulation/Simulation';
import { SoundCues } from './soundCues';

/** Just enough of a day for the cues to read: one haul and one Sproutling. */
function fakeDay() {
  const haul = { moving: false, carriers: [] as number[] };
  const worker = { state: 'carrying', peril: null as string | null };
  const day = {
    elapsed: 0,
    carryables: new Map([[1, haul]]),
    workers: new Map([[2, worker]]),
    transforms: new Map([
      [1, { x: 0, z: 0 }],
      [2, { x: 1, z: 1 }],
    ]),
  };
  return { haul, worker, day, sim: day as unknown as Simulation };
}

describe('sound as information (K2)', () => {
  it('cues a crew lifting its haul, one left idle after a job, and one in peril', () => {
    const play = vi.spyOn(audio, 'play').mockImplementation(() => {});
    const { haul, worker, day, sim } = fakeDay();
    const cues = new SoundCues();
    cues.update(sim);
    expect(play).not.toHaveBeenCalled();

    haul.moving = true;
    haul.carriers = [2];
    cues.update(sim);
    expect(play).toHaveBeenLastCalledWith('staffed', { at: { x: 0, z: 0 } });

    worker.state = 'idle';
    cues.update(sim);
    day.elapsed = 1;
    cues.update(sim);
    expect(play).toHaveBeenCalledTimes(1);
    day.elapsed = 2.5;
    cues.update(sim);
    expect(play).toHaveBeenLastCalledWith('idled', { at: { x: 1, z: 1 } });

    worker.peril = 'fire';
    cues.update(sim);
    expect(play).toHaveBeenLastCalledWith('peril', { at: { x: 1, z: 1 } });
    expect(play).toHaveBeenCalledTimes(3);
    play.mockRestore();
  });
});
