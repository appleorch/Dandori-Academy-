import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { MODES } from '../modes/modes';
import { AFTER_RELICS } from '../story/afterRelics';
import { allRelics, relicFor } from '../story/relics';
import { AFTER_PER_SECTION, afterTreasures, harderWeather, remixBeasts } from './afterClock';
import {
  clockWhole,
  dayField,
  newCampaign,
  returns,
  settleDay,
  switchSection,
  type CampaignState,
} from './campaign';
import { CAMPAIGN_SECTIONS } from './sections';
import { weatherFor } from './weather';

beforeAll(async () => {
  await initPhysics();
});

/** A story with every Clock part home, exploring `section`. */
function whole(sectionId = CAMPAIGN_SECTIONS[0].id): CampaignState {
  const parts = Object.fromEntries(
    CAMPAIGN_SECTIONS.flatMap((section) => section.parts.map((id) => [id, 1] as const)),
  );
  const state: CampaignState = { ...newCampaign(), tutorial: 'done', day: 30, parts };
  const moved = switchSection(state, sectionId);
  // Each section's own record holds its parts: mark them all done everywhere.
  return { ...moved, parts, done: moved.done };
}

describe('after the Clock (L9)', () => {
  it('starts only once every part is home', () => {
    expect(clockWhole(newCampaign())).toBe(false);
    expect(clockWhole(whole())).toBe(true);
  });

  it('puts two last relics out in each section, each with its own name', () => {
    const ids = CAMPAIGN_SECTIONS.flatMap((section) => afterTreasures(section).map((t) => t.id));
    expect(ids).toHaveLength(CAMPAIGN_SECTIONS.length * AFTER_PER_SECTION);
    expect(new Set(ids).size).toBe(ids.length);
    for (const section of CAMPAIGN_SECTIONS) {
      for (const treasure of afterTreasures(section)) {
        expect(relicFor(`campaign-${section.id}`, treasure.id)).toBe(AFTER_RELICS[treasure.id]);
      }
    }
    const all = new Set(allRelics().map((relic) => relic.id));
    for (const id of Object.keys(AFTER_RELICS)) expect(all.has(id)).toBe(true);
  });

  it('moves the wandering beasts among themselves, keeping each kind in its place', () => {
    for (const section of CAMPAIGN_SECTIONS) {
      const before = section.level.enemies;
      const after = remixBeasts(before, section.id, returns);
      expect(after.map((e) => e.kind)).toEqual(before.map((e) => e.kind));
      // The same set of spots, only swapped; bosses and the still stay put.
      const spots = (list: typeof before) =>
        list
          .filter(returns)
          .map((e) => `${e.x},${e.z}`)
          .sort();
      expect(spots(after)).toEqual(spots(before));
      before.forEach((enemy, i) => {
        if (!returns(enemy)) expect(after[i]).toEqual(enemy);
      });
      const moved = before.filter((e, i) => e.x !== after[i].x || e.z !== after[i].z);
      if (before.filter(returns).length > 3) expect(moved.length).toBeGreaterThan(0);
    }
  });

  it('turns a clear or misty sky rough', () => {
    expect(harderWeather('clear', ['clear', 'rain', 'mist'], 3)).toBe('rain');
    expect(harderWeather('wind', ['clear', 'wind'], 3)).toBe('wind');
    expect(harderWeather('clear', ['clear', 'mist'], 3)).toBe('clear');
    for (let day = 2; day < 40; day++) {
      expect(['clear', 'mist']).not.toContain(weatherFor('foundry', day, true));
    }
  });

  it('the second round’s field holds the last relics, and they come home as relics', () => {
    const state = whole();
    const section = CAMPAIGN_SECTIONS[0];
    const field = dayField(state);
    const ids = afterTreasures(section).map((t) => t.id);
    for (const id of ids) expect(field.level.treasures.map((t) => t.id)).toContain(id);
    expect(dayField(newCampaign()).level.treasures.map((t) => t.id)).not.toContain(ids[0]);
    const sim = new Simulation(field.level, {
      endsWhen: MODES.campaign.endsWhen,
      growth: MODES.campaign.growth,
    });
    sim.stats.treasuresCollected.push(ids[0]);
    sim.ended = 'timeUp';
    const { state: next } = settleDay(state, field, sim);
    expect(next.done).toContain(`treasure:${ids[0]}`);
    expect(next.homecoming?.relics).toEqual(
      expect.arrayContaining([{ level: section.level.id, id: ids[0] }]),
    );
    expect(dayField(next).level.treasures.map((t) => t.id)).not.toContain(ids[0]);
    sim.dispose();
  });
});
