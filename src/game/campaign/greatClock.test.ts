import { describe, expect, it } from 'vitest';
import { relicFor } from '../story/relics';
import { CLOCK_SLOTS, storyPartIds } from './greatClock';
import { CAMPAIGN_SECTIONS } from './sections';

describe('the Great Clock', () => {
  it('has a place for every part in the story, and no part twice', () => {
    const ids = storyPartIds();
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(CLOCK_SLOTS[id], id).toBeDefined();
    expect(Object.keys(CLOCK_SLOTS).sort()).toEqual([...ids].sort());
  });

  it('gives no two parts the same place', () => {
    const places = Object.values(CLOCK_SLOTS).map((s) => `${s.shape}@${s.x},${s.y},${s.z}`);
    expect(new Set(places).size).toBe(places.length);
  });

  it('names every part differently', () => {
    const names = CAMPAIGN_SECTIONS.flatMap((s) =>
      s.parts.map((id) => relicFor(s.level.id, id).name),
    );
    expect(new Set(names).size).toBe(names.length);
  });
});
