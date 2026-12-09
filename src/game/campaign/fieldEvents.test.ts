import { describe, expect, it } from 'vitest';
import {
  fieldEventFor,
  GLOW_BY,
  supplyPrice,
  traderVisits,
  TRADER_SHARE,
  withFieldEvent,
} from './fieldEvents';
import { weatherFor } from './weather';
import { CAMPAIGN_SECTIONS } from './sections';
import { SUPPLIES } from './homeBase';
import {
  buySupply,
  dayEvent,
  dayField,
  goneKey,
  newCampaign,
  REGROW_DAYS,
  returns,
  type CampaignState,
} from './campaign';

const DAYS = Array.from({ length: 300 }, (_, i) => i + 1);
const SOME = { revisit: true, beastsAway: true };

describe('field events on revisits (L7)', () => {
  it('never come on a first visit or in the first days', () => {
    for (const { id } of CAMPAIGN_SECTIONS) {
      for (const day of DAYS) {
        expect(fieldEventFor(id, day, { revisit: false, beastsAway: true })).toBeNull();
      }
      expect(fieldEventFor(id, 1, SOME)).toBeNull();
      expect(fieldEventFor(id, 2, SOME)).toBeNull();
    }
  });

  it('come about one revisited day in three, and every kind turns up', () => {
    const seen = new Set<string>();
    for (const { id } of CAMPAIGN_SECTIONS) {
      const events = DAYS.map((day) => fieldEventFor(id, day, SOME));
      const share = events.filter(Boolean).length / DAYS.length;
      expect(share).toBeGreaterThan(0.2);
      expect(share).toBeLessThan(0.45);
      for (const event of events) if (event) seen.add(event);
    }
    expect([...seen].sort()).toEqual(['glowFog', 'migration', 'nectarShower']);
  });

  it('a glowing fog only on a misty day, and a migration only with beasts away', () => {
    for (const { id } of CAMPAIGN_SECTIONS) {
      for (const day of DAYS) {
        const event = fieldEventFor(id, day, SOME);
        if (event === 'glowFog') expect(weatherFor(id, day)).toBe('mist');
        if (weatherFor(id, day) === 'mist' && event) expect(event).toBe('glowFog');
        expect(fieldEventFor(id, day, { revisit: true, beastsAway: false })).not.toBe('migration');
      }
    }
  });

  it('the trader calls now and then, not in the first days, at half price', () => {
    for (let day = 1; day < 4; day++) expect(traderVisits(day)).toBe(false);
    const visits = DAYS.filter(traderVisits).length / DAYS.length;
    expect(visits).toBeGreaterThan(0.1);
    expect(visits).toBeLessThan(0.3);
    const day = DAYS.find(traderVisits) ?? 0;
    expect(supplyPrice(60, day)).toBe(60 * TRADER_SHARE);
    expect(supplyPrice(60, day + 1)).toBe(traderVisits(day + 1) ? 30 : 60);
  });

  it('a nectar shower puts dew on every plant; a glowing fog brings the Glowcaps early', () => {
    const level = CAMPAIGN_SECTIONS[0].level;
    const shower = withFieldEvent(level, 'nectarShower', level.pods);
    expect(shower.dewdrops?.length).toBe((level.dewdrops?.length ?? 0) + level.pods.length);
    const blooms = [{ x: 0, z: 0, weight: 1, at: 90, lifetime: 40 }];
    const fog = withFieldEvent({ ...level, blooms }, 'glowFog', level.pods);
    expect(fog.blooms?.[0]).toMatchObject({ at: GLOW_BY, lifetime: 80 });
    expect(withFieldEvent(level, null, level.pods)).toBe(level);
  });
});

describe('the story day under an event', () => {
  /** A Quad revisit with one small beast beaten the day before. */
  function revisit(day: number): { state: CampaignState; index: number } {
    const base = newCampaign();
    const section = CAMPAIGN_SECTIONS.find((s) => s.id === base.section);
    const index = (section?.level.enemies ?? []).findIndex(returns);
    const state: CampaignState = {
      ...base,
      tutorial: 'done',
      day,
      done: [`enemy:${index}`],
      wear: { [goneKey(`enemy:${index}`)]: day },
    };
    return { state, index };
  }

  it('a migration brings the beaten beasts back without their wait', () => {
    const day = DAYS.find(
      (d) => fieldEventFor(revisit(d).state.section, d + 1, SOME) === 'migration',
    );
    expect(day).toBeDefined();
    const { state, index } = revisit(day ?? 0);
    expect(REGROW_DAYS.enemy).toBeGreaterThan(1);
    expect(dayEvent(state)).toBe('migration');
    expect(dayField(state).origin.enemies).toContain(index);
    // On a day with no migration it waits as before.
    const quiet = DAYS.find((d) => fieldEventFor(state.section, d + 1, SOME) === null) ?? 0;
    expect(dayField(revisit(quiet).state).origin.enemies).not.toContain(index);
  });

  it('a first visit has no event', () => {
    expect(dayEvent({ ...newCampaign(), day: 40 })).toBeNull();
  });
});

describe('the visiting trader', () => {
  it('sells at half price even before the Trading Post stands', () => {
    const night = DAYS.find(traderVisits) ?? 0;
    const quiet = DAYS.find((d) => d > 4 && !traderVisits(d)) ?? 0;
    const state = { ...newCampaign(), money: 1000 };
    const price = SUPPLIES.lanternOil.price;
    const bought = buySupply({ ...state, day: night - 1 }, 'lanternOil');
    expect(bought.supplies.lanternOil).toBe(1);
    expect(bought.money).toBe(1000 - Math.ceil(price * TRADER_SHARE));
    // Any other night there is nobody to buy from until the Trading Post is built.
    expect(buySupply({ ...state, day: quiet - 1 }, 'lanternOil')).toMatchObject({ money: 1000 });
  });
});
