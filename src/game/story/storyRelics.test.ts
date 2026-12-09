import { describe, expect, it } from 'vitest';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import { relicFor, RELIC_HOMES } from './relics';
import { groundsFor } from './groundsRelics';

describe('the story’s relics', () => {
  it('never repeat a name within a section (its caves included)', () => {
    for (const section of CAMPAIGN_SECTIONS) {
      const names = [section.level, ...(section.caves ?? [])].flatMap((level) =>
        level.treasures.map((t) => relicFor(level.id, t.id, t.variant).name),
      );
      const repeats = names.filter((name, i) => names.indexOf(name) !== i);
      expect(repeats, section.id).toEqual([]);
    }
  });

  it('never repeat a name anywhere in the story', () => {
    const names = CAMPAIGN_SECTIONS.flatMap((section) =>
      [section.level, ...(section.caves ?? [])].flatMap((level) =>
        level.treasures.map((t) => relicFor(level.id, t.id, t.variant).name),
      ),
    );
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });

  it('deal each section its own relics, before any other section’s (F2)', () => {
    const where = new Map<string, string>();
    for (const section of CAMPAIGN_SECTIONS) {
      for (const level of [section.level, ...(section.caves ?? [])]) {
        for (const t of level.treasures)
          where.set(relicFor(level.id, t.id, t.variant).id, section.id);
      }
    }
    for (const section of CAMPAIGN_SECTIONS) {
      const own = [
        ...groundsFor(section.id).map((r) => r.id),
        ...Object.keys(RELIC_HOMES).filter((id) => RELIC_HOMES[id] === section.id),
      ];
      expect(own.length, section.id).toBeGreaterThan(0);
      for (const id of own) expect(where.get(id) ?? section.id, id).toBe(section.id);
    }
    expect(where.get('grounds-coal-scuttle')).toBe('foundry');
  });
});
