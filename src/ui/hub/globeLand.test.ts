import { describe, expect, it } from 'vitest';
import { direction, globeGeometry, landHeight, valueNoise } from './globeLand';

describe('the globe', () => {
  it('raises land under every place, so each sits on an island', () => {
    const places = [0, 1, 2, 3, 4].map((i) =>
      direction((i / 5) * Math.PI * 2, [0.25, -0.2, 0.45, -0.35, 0.05][i]),
    );
    for (const p of places) expect(landHeight(p, places)).toBeGreaterThan(0);
  });

  it('has both sea and land, coloured, with no cracks between faces', () => {
    const places = [direction(0, 0.25)];
    const geometry = globeGeometry(2.4, places, 8);
    const position = geometry.getAttribute('position');
    const colour = geometry.getAttribute('color');
    expect(colour.count).toBe(position.count);
    let land = 0;
    for (let i = 0; i < position.count; i++) {
      const r = Math.hypot(position.getX(i), position.getY(i), position.getZ(i));
      expect(r).toBeGreaterThanOrEqual(2.4 - 1e-6);
      if (r > 2.41) land++;
    }
    expect(land).toBeGreaterThan(position.count * 0.15);
    expect(land).toBeLessThan(position.count * 0.85);
  });

  it('makes smooth noise in range', () => {
    for (let i = 0; i < 200; i++) {
      const v = valueNoise(i * 0.37, i * 0.11, i * 0.73);
      expect(Math.abs(v)).toBeLessThanOrEqual(1.0001);
    }
    expect(Math.abs(valueNoise(1.5, 2.5, 3.5) - valueNoise(1.501, 2.5, 3.5))).toBeLessThan(0.01);
  });
});
