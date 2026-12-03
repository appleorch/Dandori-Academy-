import { describe, expect, it } from 'vitest';
import { WORKER } from '../core/config';
import { SPROUT_KINDS } from '../workers/sprouts';
import {
  buildAtBase,
  buyCosmetic,
  buySupply,
  dayField,
  finishBuilding,
  packable,
  setOff,
  buySpray,
  equipCosmetic,
  newCampaign,
  OLD_STORY_GRANT,
  overnight,
  parseCampaign,
  type CampaignState,
} from './campaign';
import {
  boostFor,
  BUILDINGS,
  cannotBuild,
  fieldLimitFor,
  HALLS,
  LANTERN_SECONDS,
  SEED_POUCH,
  SUPPLIES,
  THORN_KILN_GIFT,
  TRAINING,
} from './homeBase';
import { BUD_DAYS } from '../workers/sprouts';

const rich = (state: CampaignState, money = 100000): CampaignState => ({ ...state, money });

describe('the home base', () => {
  it('starts a story weak: a small field and Sproutlings below full strength', () => {
    const state = newCampaign();
    expect(state.money).toBe(0);
    expect(fieldLimitFor(state.buildings)).toBe(40);
    const boost = boostFor(state.buildings);
    for (const kind of SPROUT_KINDS) {
      expect(boost.speed[kind]).toBeLessThan(1);
      expect(boost.attack[kind]).toBeLessThan(1);
      expect(boost.carry[kind]).toBeLessThan(1);
    }
  });

  it('never makes any kind much stronger than full strength', () => {
    const all = Object.fromEntries(
      Object.entries(BUILDINGS).map(([id, spec]) => [id, spec.levels.length]),
    );
    const boost = boostFor(all);
    expect(fieldLimitFor(all)).toBe(WORKER.maxOnField);
    for (const kind of SPROUT_KINDS) {
      expect(boost.speed[kind]).toBeCloseTo(TRAINING[3] * HALLS[2]);
      expect(boost.speed[kind]).toBeLessThanOrEqual(1.08);
    }
  });

  it('builds only what is paid for, with the parts and the kind it needs', () => {
    const state = newCampaign();
    const standing = { money: 0, buildings: {}, partsHome: 0, kinds: new Set(['ember'] as const) };
    expect(cannotBuild(standing, 'bunkhouse')).toContain('coins');
    expect(buildAtBase(state, 'bunkhouse')).toBe(state);
    const site = buildAtBase(rich(state), 'bunkhouse');
    // Paid for now, a building site until the Warden comes home from the next day.
    expect(site.buildings.bunkhouse).toBeUndefined();
    expect(site.sites.bunkhouse).toBe(1);
    expect(buildAtBase(site, 'bunkhouse')).toBe(site);
    const built = finishBuilding(site).state;
    expect(built.buildings.bunkhouse).toBe(1);
    expect(built.sites).toEqual({});
    expect(built.money).toBe(100000 - BUILDINGS.bunkhouse.levels[0].cost);
    expect(fieldLimitFor(built.buildings)).toBe(55);
    // The second level waits for Clock parts home.
    expect(buildAtBase(built, 'bunkhouse')).toBe(built);
    // A kind's hall waits for the kind.
    expect(buildAtBase(rich(state), 'dewHall').buildings.dewHall).toBeUndefined();
  });

  it('raises Thornlings once the Thornling Kiln is built', () => {
    const state = {
      ...rich(newCampaign()),
      parts: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`p${i}`, 1])),
    };
    const site = buildAtBase(state, 'thornKiln');
    expect(site.stock.thorn).toBe(0);
    const { state: built, built: list } = finishBuilding(site);
    expect(list).toEqual([{ id: 'thornKiln', level: 1 }]);
    expect(built.stock.thorn).toBe(THORN_KILN_GIFT);
    expect(built.growth.thorn).toHaveLength(THORN_KILN_GIFT);
  });

  it('raises, rests and feeds Sproutlings overnight', () => {
    const before = { ...newCampaign().stock, ember: 10, dew: 4 };
    const after = { ...before, ember: 6 };
    const growth = Object.fromEntries(
      SPROUT_KINDS.map((kind) => [kind, Array(after[kind]).fill(1)]),
    ) as CampaignState['growth'];
    const night = overnight(
      { stock: before, buildings: { restWard: 3, nursery: 3, nectarGarden: 1 } },
      after,
      growth,
      4,
    );
    // Half of the four lost come home, all Emberlings (they were the ones lost).
    expect(night.recovered).toBe(2);
    // Four raised, always the kind there are fewest of.
    expect(night.nursed).toBe(4);
    expect(night.stock.ember + night.stock.dew).toBe(6 + 2 + 4 + 4);
    expect(night.fed).toBe(5);
  });

  it('sells sprays and cosmetics once the Trading Post is up, and wears them', () => {
    const state = rich(newCampaign());
    expect(buySpray(state, 'emberbrew')).toBe(state);
    const open = finishBuilding(buildAtBase(state, 'tradingPost')).state;
    expect(buySpray(open, 'emberbrew').items.emberbrew).toBe(1);
    const bought = buyCosmetic(open, 'sprout-red');
    expect(bought.owned).toContain('sprout-red');
    expect(buyCosmetic(bought, 'sprout-red')).toBe(bought);
    const worn = equipCosmetic(bought, 'sprout', 'sprout-red');
    expect(worn.looks.sprout).toBe('sprout-red');
    expect(equipCosmetic(worn, 'sprout', null).looks.sprout).toBeUndefined();
    expect(equipCosmetic(bought, 'kiln', 'kiln-gold')).toBe(bought);
    const kept = parseCampaign(JSON.parse(JSON.stringify(worn)));
    expect(kept?.looks).toEqual(worn.looks);
    expect(kept?.buildings).toEqual(worn.buildings);
    expect(kept?.money).toBe(worn.money);
  });

  it('sells supplies, a few at most, and packs only what the hold has room for', () => {
    const open = finishBuilding(buildAtBase(rich(newCampaign()), 'tradingPost')).state;
    let state = open;
    for (let i = 0; i < 5; i++) state = buySupply(state, 'lanternOil');
    expect(state.supplies.lanternOil).toBe(SUPPLIES.lanternOil.max);
    state = buySupply(buySupply(state, 'nectarFlask'), 'seedPouch');
    // One slot in the hold to begin with, one of each kind.
    expect(packable(state, ['lanternOil', 'lanternOil', 'nectarFlask'])).toEqual(['lanternOil']);
    const raised = { ...state, buildings: { ...state.buildings, shipHold: 2 } };
    expect(packable(raised, ['lanternOil', 'nectarFlask', 'surveyMap', 'seedPouch'])).toEqual([
      'lanternOil',
      'nectarFlask',
      'seedPouch',
    ]);
    const off = setOff(raised, raised.section, ['lanternOil', 'nectarFlask', 'seedPouch']);
    expect(off.supplies.lanternOil).toBe(SUPPLIES.lanternOil.max - 1);
    expect(off.supplies.nectarFlask).toBe(0);
    const total = (s: CampaignState) => Object.values(s.stock).reduce((a, b) => a + b, 0);
    expect(total(off)).toBe(total(raised) + SEED_POUCH);
    const field = dayField(off);
    expect(field.level.dayLength).toBe(dayField(raised).level.dayLength + LANTERN_SECONDS);
    for (const growth of Object.values(field.level.squadGrowth ?? {})) {
      for (const g of growth ?? []) expect(g).toBeGreaterThanOrEqual(BUD_DAYS);
    }
    const kept = parseCampaign(JSON.parse(JSON.stringify(off)));
    expect(kept?.packed).toEqual(off.packed);
    expect(kept?.supplies).toEqual(off.supplies);
  });

  it('marks the ground round the nearest unseen find with a Survey Map', () => {
    const open = finishBuilding(buildAtBase(rich(newCampaign()), 'tradingPost')).state;
    const state = buySupply(open, 'surveyMap');
    const off = setOff(state, state.section, ['surveyMap']);
    expect(off.seen).not.toBe(state.seen);
    expect(off.supplies.surveyMap).toBe(0);
  });

  it('gives a story saved before the home base coins for the parts it had home', () => {
    const old = JSON.parse(JSON.stringify({ ...newCampaign(), day: 9, parts: { a: 1, b: 2 } }));
    delete old.money;
    delete old.buildings;
    const parsed = parseCampaign(old);
    expect(parsed?.money).toBe(OLD_STORY_GRANT.base + OLD_STORY_GRANT.perPart * 2);
  });
});

describe('the home base’s achievements', () => {
  it('are earned by building, buying and finding, outside any day', async () => {
    const { unlockAchievements } = await import('../progression/achievements');
    const { emptySave } = await import('../save/saveManager');
    const save = emptySave();
    const campaign = finishBuilding(buildAtBase(rich(save.campaign), 'tradingPost')).state;
    const bought = buyCosmetic(campaign, 'kiln-ash');
    const { unlocked } = unlockAchievements(
      { ...save, campaign: bought, secrets: ['poker', 'squarehollow', 'lanternhollow'] },
      null,
      new Date(),
    );
    const ids = unlocked.map((a) => a.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'first-building',
        'first-cosmetic',
        'square-hollow',
        'lantern-hollow',
        'all-secrets',
      ]),
    );
  });
});
