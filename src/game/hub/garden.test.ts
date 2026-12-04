import { describe, expect, it } from 'vitest';
import { newCampaign, parseCampaign } from '../campaign/campaign';
import { GARDEN_BEDS, GARDEN_DAYS, gardenSize, pickBed, plantBed, ripeness } from './garden';

describe('the pod garden', () => {
  it('grows a planted cutting into a new Sproutling after a couple of days', () => {
    const start = { ...newCampaign(), day: 4 };
    const planted = plantBed(start, 0, 'ember');
    const bed = planted.garden[0];
    expect(bed).toEqual({ kind: 'ember', planted: 4 });
    // Not ripe yet: picking does nothing.
    expect(pickBed(planted, 0)).toBe(planted);
    const later = { ...planted, day: 4 + GARDEN_DAYS };
    expect(bed && ripeness(later, bed)).toBe(1);
    const picked = pickBed(later, 0);
    expect(picked.stock.ember).toBe(start.stock.ember + 1);
    expect(picked.growth.ember.length).toBe(picked.stock.ember);
    expect(picked.garden[0]).toBeNull();
  });

  it('plants only kinds in the Kiln, only in beds it has, and keeps the beds in the save', () => {
    const state = newCampaign();
    const missing = (['ember', 'dew', 'stone', 'spark', 'thorn'] as const).find(
      (k) => state.stock[k] === 0,
    );
    if (missing) expect(plantBed(state, 0, missing)).toBe(state);
    expect(gardenSize(state)).toBe(GARDEN_BEDS);
    expect(plantBed(state, GARDEN_BEDS, 'ember')).toBe(state);
    const planted = plantBed(state, 1, 'ember');
    const back = parseCampaign(JSON.parse(JSON.stringify(planted)));
    expect(back?.garden[1]).toEqual(planted.garden[1]);
  });
});

describe('the town as the story goes', () => {
  it('puts something up for each milestone, and nothing on the first day', async () => {
    const { townGrowth } = await import('./townGrowth');
    const { CAMPAIGN_SECTIONS } = await import('../campaign/sections');
    expect(townGrowth(newCampaign())).toEqual([]);
    const parts = Object.fromEntries(CAMPAIGN_SECTIONS[0].parts.map((id) => [id, 1]));
    const later = { ...newCampaign(), day: 12, earned: 900, parts, finished: 9 };
    const ids = townGrowth(later).map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['bunting', 'flowerCart', 'awning', 'picnic']));
    expect(ids).toContain(`statue-${CAMPAIGN_SECTIONS[0].id}`);
  });
});
