import { describe, expect, it } from 'vitest';
import { parseSettings } from '../core/settings';
import { tunedLevel } from './QualityTuner';
import { nextDpr } from './perf';

const frames = (ms: number) => Array.from({ length: 180 }, (_, i) => ms + (i % 3) - 1);

describe('the first-day graphics tuner', () => {
  it('keeps the level on a device that keeps up', () => {
    expect(tunedLevel('high', frames(16))).toBe('high');
    expect(tunedLevel('medium', frames(30))).toBe('medium');
  });

  it('lowers one level when slow and two when very slow, never below low', () => {
    expect(tunedLevel('high', frames(45))).toBe('medium');
    expect(tunedLevel('high', frames(80))).toBe('low');
    expect(tunedLevel('low', frames(80))).toBe('low');
  });

  it('is never fooled by a few long frames', () => {
    const spiky = frames(16).map((ms, i) => (i % 10 === 0 ? 200 : ms));
    expect(tunedLevel('high', spiky)).toBe('high');
  });

  it('remembers once the level is settled, and treats older settings as not yet tuned', () => {
    expect(parseSettings({ graphics: 'medium', graphicsTuned: true }).graphicsTuned).toBe(true);
    expect(parseSettings({ graphics: 'medium' }).graphicsTuned).toBe(false);
  });
});

describe('dynamic resolution', () => {
  it('steps down when frames are slow, never below its floor', () => {
    expect(nextDpr(1.25, 40, 0, 0.85, 1.25).dpr).toBe(1.1);
    expect(nextDpr(0.9, 40, 0, 0.85, 1.25).dpr).toBe(0.85);
    expect(nextDpr(0.85, 40, 0, 0.85, 1.25).dpr).toBe(0.85);
  });

  it('steps back up only after several fast windows, never above its ceiling', () => {
    let state = { dpr: 1, fastStreak: 0 };
    for (let i = 0; i < 3; i++) state = nextDpr(state.dpr, 12, state.fastStreak, 0.85, 1.25);
    expect(state.dpr).toBe(1);
    state = nextDpr(state.dpr, 12, state.fastStreak, 0.85, 1.25);
    expect(state.dpr).toBe(1.1);
    expect(nextDpr(1.25, 12, 9, 0.85, 1.25).dpr).toBe(1.25);
  });

  it('holds steady between the two thresholds', () => {
    expect(nextDpr(1.1, 19, 3, 0.85, 1.25)).toEqual({ dpr: 1.1, fastStreak: 0 });
  });
});
