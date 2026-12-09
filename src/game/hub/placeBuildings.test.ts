import { describe, expect, it } from 'vitest';
import { newCampaign, overnight, parseCampaign, type CampaignState } from '../campaign/campaign';
import { SPROUT_KINDS } from '../workers/sprouts';
import { groundsOf } from './expansions';
import {
  buildAtPlace,
  cannotBuildAtPlace,
  PLACE_BUILDINGS,
  PLACE_CHOICES,
  placeBonus,
  placeBuilding,
} from './placeBuildings';
import { placeFor } from './rooms';

/** A story with all three places reached and made safe, and coins and parts to spare. */
function settled(): CampaignState {
  return {
    ...newCampaign(),
    money: 1000,
    grounds: { spares: 40, ways: ['island', 'hill', 'tower'], safe: ['island', 'hill', 'tower'] },
  };
}

describe('the places’ own buildings (I3)', () => {
  it('offers two at each place, each of that place', () => {
    for (const [place, ids] of Object.entries(PLACE_CHOICES))
      for (const id of ids) expect(PLACE_BUILDINGS[id].place).toBe(place);
  });

  it('builds for spare parts alone (L11), only where it is safe', () => {
    const unsafe = { ...settled(), grounds: { ...groundsOf(settled()), safe: [] } };
    expect(cannotBuildAtPlace(unsafe, 'weir')).toBe('unsafe');
    const state = buildAtPlace(settled(), 'weir');
    expect(placeBuilding(state, 'island')).toBe('weir');
    expect(state.money).toBe(1000);
    expect(groundsOf(state).spares).toBe(40 - PLACE_BUILDINGS.weir.spares);
    expect(cannotBuildAtPlace(state, 'weir')).toBe('built');
    expect(cannotBuildAtPlace({ ...settled(), money: 0 }, 'weir')).toBeNull();
    const broke = { ...settled(), grounds: { ...groundsOf(settled()), spares: 0 } };
    expect(cannotBuildAtPlace(broke, 'weir')).toBe('spares');
  });

  it('puts the other up in its place, for its own price', () => {
    const state = buildAtPlace(buildAtPlace(settled(), 'weir'), 'boatShed');
    expect(placeBuilding(state, 'island')).toBe('boatShed');
    expect(placeBonus(state)).toMatchObject({ coins: 0, spares: 1 });
  });

  it('does its bit overnight: the herb terrace, the cradle loft and the beehive', () => {
    let state = settled();
    for (const id of ['herbTerrace', 'cradleLoft'] as const) state = buildAtPlace(state, id);
    const before = { ...state.stock, ember: 10 };
    const after = { ...before, ember: 6 };
    const growth = Object.fromEntries(
      SPROUT_KINDS.map((kind) => [kind, Array(after[kind]).fill(1)]),
    ) as CampaignState['growth'];
    const bare = overnight({ stock: before, buildings: {} }, after, growth, 4);
    const night = overnight(
      { stock: before, buildings: {}, grounds: state.grounds },
      after,
      growth,
      4,
    );
    expect(night.recovered).toBe(bare.recovered + 1);
    expect(night.nursed).toBe(bare.nursed + 1);
    const hive = buildAtPlace(settled(), 'beehive');
    const fed = overnight(
      { stock: before, buildings: {}, grounds: hive.grounds },
      after,
      growth,
      4,
    );
    expect(fed.fed).toBe(bare.fed + 2);
  });

  it('never brings back more than were lost', () => {
    const state = buildAtPlace(settled(), 'herbTerrace');
    const stock = newCampaign().stock;
    const growth = Object.fromEntries(
      SPROUT_KINDS.map((kind) => [kind, Array(stock[kind]).fill(1)]),
    ) as CampaignState['growth'];
    expect(
      overnight({ stock, buildings: {}, grounds: state.grounds }, stock, growth, 0).recovered,
    ).toBe(0);
  });

  it('stands on its plot in the place, with the plot to see to', () => {
    const state = buildAtPlace(settled(), 'workbench');
    const room = placeFor('tower', state);
    expect(room.props.find((p) => p.kind === 'placeBuilding')?.building).toBe('workbench');
    expect(room.stations.some((s) => s.act.kind === 'plot' && s.act.place === 'tower')).toBe(true);
    const wild = placeFor('tower', { ...state, grounds: { ...groundsOf(state), safe: [] } });
    expect(wild.stations.some((s) => s.act.kind === 'plot')).toBe(false);
  });

  it('saves and loads, keeping only a place’s own', () => {
    const state = buildAtPlace(settled(), 'beehive');
    const raw = JSON.parse(JSON.stringify(state));
    raw.grounds.built.island = 'beehive';
    const loaded = parseCampaign(raw);
    expect(loaded && placeBuilding(loaded, 'hill')).toBe('beehive');
    expect(loaded && placeBuilding(loaded, 'island')).toBeNull();
  });
});
