import { describe, expect, it } from 'vitest';
import { SUNSET_STOP, THEMES } from './theme';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe('one art direction (L15)', () => {
  const outdoor = Object.entries(THEMES).filter(([name]) => name !== 'cave');

  it('every outdoor sky turns golden as the story’s sunset begins', () => {
    for (const [name, look] of outdoor) {
      const golden = look.sky.find((stop) => stop.at === SUNSET_STOP);
      expect(golden, name).toBeDefined();
      const [r, g, b] = rgb(golden?.sun ?? '#000000');
      // A warm sun: red over green over blue, well apart.
      expect(r, name).toBeGreaterThan(g);
      expect(g, name).toBeGreaterThan(b);
      expect(r - b, name).toBeGreaterThan(80);
    }
  });

  it('every sky runs from dawn to nightfall in order, dimmer at the end than at golden hour', () => {
    for (const [name, look] of Object.entries(THEMES)) {
      const ats = look.sky.map((stop) => stop.at);
      expect(ats[0], name).toBe(0);
      expect(ats.at(-1), name).toBe(1);
      expect(
        [...ats].sort((a, b) => a - b),
        name,
      ).toEqual(ats);
    }
    for (const [name, look] of outdoor) {
      const golden = look.sky.find((stop) => stop.at === SUNSET_STOP);
      const night = look.sky.at(-1);
      expect(night?.sunPower ?? 0, name).toBeLessThan(golden?.sunPower ?? 0);
    }
  });
});
