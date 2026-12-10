import { describe, expect, it } from 'vitest';
import pkg from '../../../package.json';
import { CHANGELOG, ERAS, GAME_VERSION, eras, headline, mainPoint } from './changelog';

function parts(version: string): number[] {
  return version.split('.').map(Number);
}

describe('changelog', () => {
  it('starts with the version in package.json', () => {
    expect(GAME_VERSION).toBe(pkg.version);
  });

  it('lists releases newest first with real dates and notes', () => {
    for (let i = 0; i < CHANGELOG.length; i++) {
      const release = CHANGELOG[i];
      expect(release.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(Number.isNaN(Date.parse(release.date))).toBe(false);
      expect(release.changes.length).toBeGreaterThan(0);
      if (i > 0) {
        const [newer, older] = [parts(CHANGELOG[i - 1].version), parts(release.version)];
        const cmp = newer[0] - older[0] || newer[1] - older[1] || newer[2] - older[2];
        expect(cmp).toBeGreaterThan(0);
        expect(CHANGELOG[i - 1].date >= release.date).toBe(true);
      }
    }
  });

  it('gives each change’s main point for the pop-up: its first sentence, untagged (J1)', () => {
    expect(mainPoint('Each place has a game (I3), with medals. Then more.')).toBe(
      'Each place has a game, with medals.',
    );
    expect(mainPoint('Changed your mind? The other can go up instead. And so on.')).toBe(
      'Changed your mind? The other can go up instead.',
    );
  });

  it('gives every release a short headline for the history (J1)', () => {
    for (const r of CHANGELOG) {
      const line = headline(r);
      expect(line.length).toBeGreaterThan(10);
      expect(line.length).toBeLessThanOrEqual(111);
    }
    const long = {
      version: '9.1.0',
      date: '2026-01-01',
      changes: ['Rare sights: '.padEnd(150, 'x')],
    };
    expect(headline(long)).toBe('Rare sights.');
  });

  it('groups the history by major version, newest first, minors only (J1)', () => {
    const all = eras();
    expect(all.map((e) => e.major)).toEqual(Object.keys(ERAS).map(Number).reverse());
    expect(all.reduce((n, e) => n + e.count, 0)).toBe(CHANGELOG.length);
    for (const era of all) {
      expect(era.from <= era.to).toBe(true);
      for (const r of era.releases)
        expect(r.version).toMatch(new RegExp(`^${era.major}\\.\\d+\\.0$`));
    }
  });
});
