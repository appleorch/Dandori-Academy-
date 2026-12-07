import { describe, expect, it } from 'vitest';
import {
  craneSwing,
  hammerHits,
  hammerSwing,
  HAMMER_PERIOD,
  POP_TIME,
  REVEAL_AT,
  revealPop,
  SITE_RISE,
  siteRise,
} from './buildingSite';

describe('building sites at the home base', () => {
  it('raises the scaffold from the footings, always climbing, and stops when it is up', () => {
    expect(siteRise(0)).toBeGreaterThan(0);
    expect(siteRise(0)).toBeLessThan(0.1);
    let last = 0;
    for (let t = 0; t <= SITE_RISE + 1; t += 0.05) {
      const now = siteRise(t);
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
    expect(siteRise(SITE_RISE)).toBe(1);
    expect(siteRise(60)).toBe(1);
  });

  it('swings hammers slowly up and quickly down, a knock at every stroke', () => {
    // Raised just before the strike, and down again right after it.
    expect(hammerSwing(HAMMER_PERIOD * 0.74, 0)).toBeLessThan(-1.3);
    expect(hammerSwing(HAMMER_PERIOD * 0.99, 0)).toBeGreaterThan(0);
    let knocks = 0;
    const dt = 1 / 60;
    for (let t = 0; t < 10; t += dt) if (hammerHits(t, t + dt, 0.3)) knocks++;
    expect(knocks).toBeGreaterThanOrEqual(Math.floor(10 / HAMMER_PERIOD) - 1);
    expect(knocks).toBeLessThanOrEqual(Math.ceil(10 / HAMMER_PERIOD) + 1);
  });

  it('keeps two Sproutlings out of step when their phases differ', () => {
    const t = 1.234;
    expect(hammerSwing(t, 0)).not.toBeCloseTo(hammerSwing(t, 0.5), 2);
  });

  it('turns the crane gently, within a quarter turn', () => {
    for (let t = 0; t < 30; t += 0.25) {
      const { jib, load } = craneSwing(t);
      expect(Math.abs(jib)).toBeLessThanOrEqual(Math.PI / 4);
      expect(Math.abs(load)).toBeLessThan(0.2);
    }
  });

  it('shows the site first on the tour, then pops the building up and lets it settle', () => {
    expect(revealPop(0).built).toBe(false);
    expect(revealPop(REVEAL_AT - 0.01).built).toBe(false);
    const first = revealPop(REVEAL_AT);
    expect(first.built).toBe(true);
    // Squashed at first: short and wide.
    expect(first.sy).toBeLessThan(0.6);
    expect(first.sx).toBeGreaterThan(1);
    // It overshoots on the way up.
    let tallest = 0;
    for (let t = REVEAL_AT; t < REVEAL_AT + POP_TIME; t += 0.01) {
      tallest = Math.max(tallest, revealPop(t).sy);
    }
    expect(tallest).toBeGreaterThan(1.05);
    expect(revealPop(REVEAL_AT + POP_TIME)).toEqual({ built: true, sx: 1, sy: 1 });
  });

  it('settles smoothly: no visible jump when the spring stops', () => {
    const near = revealPop(REVEAL_AT + POP_TIME - 0.001);
    expect(Math.abs(near.sy - 1)).toBeLessThan(0.02);
  });
});
