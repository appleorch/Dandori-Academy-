import { describe, expect, it } from 'vitest';
import { ENEMY_SPECS } from '../enemies/enemyKinds';
import { canPractise, caught, PRACTICE_ARENA, stepToward, strikeAt } from './practice';

describe('telegraph practice', () => {
  it('a spit lands where the Warden stood: stepping clear in time dodges it', () => {
    const strike = strikeAt('spitter', { x: 0, z: 0 }, { x: 4, z: 0 });
    expect(strike.windup).toBe(ENEMY_SPECS.spitter.windup);
    expect(caught(strike.shape, { x: 4, z: 0 })).toBe(true);
    let at = { x: 4, z: 0 };
    for (let t = 0; t < strike.windup; t += 1 / 60) at = stepToward(at, { x: 4, z: 8 }, 1 / 60);
    expect(caught(strike.shape, at)).toBe(false);
  });

  it('a charge runs a lane through the Warden; stepping sideways clears it', () => {
    const strike = strikeAt('ramhorn', { x: -6, z: 0 }, { x: 2, z: 0 });
    expect(strike.shape.kind).toBe('lane');
    expect(caught(strike.shape, { x: 2, z: 0 })).toBe(true);
    expect(caught(strike.shape, { x: 2, z: 4 })).toBe(false);
    expect(caught(strike.shape, { x: -9, z: 0 })).toBe(false);
  });

  it('a slammer closes in and slams the ground round itself', () => {
    const strike = strikeAt('gravelmaw', { x: 0, z: 0 }, { x: 8, z: 0 });
    expect(strike.from.x).toBeGreaterThan(4);
    expect(caught(strike.shape, { x: 8, z: 0 })).toBe(true);
  });

  it('keeps the Warden in the ring, and has nothing to practise for a mound', () => {
    const at = stepToward({ x: 9, z: 0 }, { x: 30, z: 0 }, 1);
    expect(Math.hypot(at.x, at.z)).toBeLessThanOrEqual(PRACTICE_ARENA);
    expect(canPractise('mound')).toBe(false);
    expect(canPractise('mossback')).toBe(true);
  });
});
