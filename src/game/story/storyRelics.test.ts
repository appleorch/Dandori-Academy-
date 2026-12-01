import { describe, expect, it } from 'vitest';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import { relicFor } from './relics';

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
});
