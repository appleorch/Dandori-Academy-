import { appendFileSync } from 'node:fs';
import { beforeAll, describe, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { playChallengeDay } from './diveBot';
import { CHALLENGE_LEVELS, LEVELS, type LevelDefinition } from './level';
import { PACE_STYLES, playGreedy } from './testBot';

/**
 * Not a test: a measurement (C8). `npm run paces:expert` plays every lesson and every timed
 * challenge field with each of the test player's styles, greedy and expert, and writes the fastest
 * clear of each, with the style that made it, one JSON line a field, to `VITE_EXPERT_OUT`.
 * Those set the lessons' Platinum times, the timed challenges' paces and PACE_STYLE.
 */
const out = import.meta.env.VITE_EXPERT_OUT as string | undefined;

beforeAll(async () => {
  await initPhysics();
});

/** The time and losses of a clear by one style, or null if it did not clear. */
function clear(level: LevelDefinition, style: number): { time: number; lost: number } | null {
  const mode = level.challenge?.mode;
  if (mode) {
    const day = playChallengeDay(level, mode, PACE_STYLES[style]);
    const sim = day.surface;
    const result =
      sim.ended === 'allCollected' ? { time: sim.elapsed, lost: sim.stats.workersLost } : null;
    day.dispose();
    return result;
  }
  const sim = new Simulation(level);
  playGreedy(sim, undefined, PACE_STYLES[style]);
  const result =
    sim.ended === 'allCollected' ? { time: sim.elapsed, lost: sim.stats.workersLost } : null;
  sim.dispose();
  return result;
}

describe.skipIf(!out)('expert paces', () => {
  it('measures every lesson and timed challenge', () => {
    const only = (import.meta.env.VITE_PACES_ONLY as string | undefined) ?? '';
    const timed = CHALLENGE_LEVELS.filter((level) => {
      const mode = level.challenge?.mode;
      return mode !== 'growing' && mode !== 'expedition' && mode !== 'trial';
    });
    for (const level of [...LEVELS, ...timed]) {
      if (only && !only.split(',').some((prefix) => level.id.startsWith(prefix))) continue;
      const runs = PACE_STYLES.map((_, style) => clear(level, style));
      let best = -1;
      runs.forEach((run, style) => {
        if (run && (best < 0 || run.time < (runs[best]?.time ?? Infinity))) best = style;
      });
      appendFileSync(
        out ?? '',
        `${JSON.stringify({
          id: level.id,
          challenge: level.challenge?.mode ?? null,
          best,
          time: best >= 0 ? runs[best]?.time : null,
          runs: runs.map((run) => (run ? `${run.time.toFixed(1)}/${run.lost}` : '-')),
        })}\n`,
      );
    }
  }, 7_200_000);
});
