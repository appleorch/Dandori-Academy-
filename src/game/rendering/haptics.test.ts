import { describe, expect, it } from 'vitest';
import { BUZZ_GAP, Haptics } from './haptics';

describe('haptics', () => {
  it('taps lightly for a throw and firmly for a hurt, and nothing for other events', () => {
    const felt: (number | number[])[] = [];
    const haptics = new Haptics((pattern) => felt.push(pattern));
    expect(haptics.buzz('throw', 0)).toBe(true);
    expect(haptics.buzz('deliver', 1)).toBe(false);
    expect(haptics.buzz('captainHurt', 2)).toBe(true);
    expect(felt[0]).toBe(8);
    const hurt = felt[1] as number[];
    expect(hurt.reduce((a, b) => a + b, 0)).toBeGreaterThan(100);
  });

  it('drops throws that come too fast, but never a hurt', () => {
    const felt: unknown[] = [];
    const haptics = new Haptics((pattern) => felt.push(pattern));
    haptics.buzz('throw', 0);
    expect(haptics.buzz('throw', BUZZ_GAP / 2)).toBe(false);
    expect(haptics.buzz('captainHurt', BUZZ_GAP / 2 + 0.001)).toBe(true);
    expect(haptics.buzz('throw', 1)).toBe(true);
    expect(felt).toHaveLength(3);
  });

  it('is silent with the setting off', () => {
    const felt: unknown[] = [];
    const haptics = new Haptics((pattern) => felt.push(pattern));
    haptics.enabled = false;
    expect(haptics.buzz('captainHurt', 0)).toBe(false);
    expect(felt).toHaveLength(0);
  });
});
