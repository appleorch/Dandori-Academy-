import { appendFileSync } from 'node:fs';
import { beforeAll, describe, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { challengeFacts } from '../modes/facts';
import { playChallengeDay } from './diveBot';
import { CHALLENGE_LEVELS, LEVELS } from './level';
import { paceStyle, playGreedy } from './testBot';

/** Not a test: re-measures every field as its levels test plays it, one JSON line each. */
const out = import.meta.env.VITE_REMEASURE_OUT as string | undefined;

beforeAll(async () => {
  await initPhysics();
});

describe.skipIf(!out)('re-measure', () => {
  it('plays every field as its test does', () => {
    const write = (row: Record<string, unknown>) =>
      appendFileSync(out ?? '', `${JSON.stringify(row)}\n`);
    for (const level of LEVELS) {
      const sim = new Simulation(level);
      playGreedy(sim, undefined, paceStyle(level.id));
      write({
        id: level.id,
        kind: 'lesson',
        ended: sim.ended,
        value: Math.ceil(sim.elapsed),
        was: level.platinumTime,
      });
      sim.dispose();
    }
    for (const level of CHALLENGE_LEVELS) {
      const mode = level.challenge?.mode;
      if (!mode) continue;
      const timed = mode !== 'growing' && mode !== 'expedition' && mode !== 'trial';
      const day = playChallengeDay(level, mode, timed ? paceStyle(level.id) : undefined);
      const sim = day.surface;
      const facts = challengeFacts(sim);
      const value = mode === 'trial' ? facts.lost : timed ? Math.ceil(sim.elapsed) : facts.alive;
      write({ id: level.id, kind: mode, ended: sim.ended, value, was: level.challenge?.pace });
      day.dispose();
    }
  }, 7_200_000);
});
