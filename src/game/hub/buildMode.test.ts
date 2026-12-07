import { describe, expect, it } from 'vitest';
import {
  buildAtBase,
  newCampaign,
  parseCampaign,
  placeBuilding,
  type CampaignState,
} from '../campaign/campaign';
import { BUILDING_ORDER } from '../campaign/homeBase';
import { keepsEverythingReachable, reachable, setDownProblem, trayBuildings } from './buildMode';
import {
  areaAt,
  hubSolids,
  hubTargets,
  HUB_START,
  LANDMARKS,
  PLAZA,
  PLOTS,
  placementOf,
  plotFor,
} from './layout';
import { NavGrid } from '../navigation/NavGrid';

const rich = (state: CampaignState): CampaignState => ({ ...state, money: 100_000 });

describe('build mode at the home base', () => {
  it('lets every building on open ground stay just where it stands', () => {
    const state = newCampaign();
    for (const { id } of trayBuildings(state)) {
      expect(setDownProblem(state, id, placementOf(state, id)), id).toBeNull();
    }
  });

  it('offers built ones to move, lots as blueprints, and never ruins or closed districts', () => {
    const state = buildAtBase(rich(newCampaign()), 'bunkhouse');
    const cards = trayBuildings(state);
    expect(cards.find((c) => c.id === 'bunkhouse')?.kind).toBe('site');
    expect(cards.find((c) => c.id === 'nursery')?.kind).toBe('blueprint');
    // The Hall Terrace is behind its rubble on a new story.
    expect(cards.some((c) => c.id === 'emberHall')).toBe(false);
  });

  it('will not set a building on a landmark, the plaza, a closed district or the lake', () => {
    const state = newCampaign();
    const { clock } = LANDMARKS;
    expect(setDownProblem(state, 'nursery', { x: clock.x, z: clock.z, turn: 0 })).toBe('blocked');
    expect(setDownProblem(state, 'nursery', { x: PLAZA.x, z: PLAZA.z + 6, turn: 0 })).toBe(
      'closed',
    );
    expect(setDownProblem(state, 'nursery', { x: -42, z: 38, turn: 0 })).toBe('closed');
    expect(setDownProblem(state, 'nursery', { x: -40, z: -48, turn: 0 })).not.toBeNull();
  });

  it('sets a building down turned on open ground, with its door and solids moving with it', () => {
    const at = { x: -28, z: 4, turn: 1 as const };
    let state = newCampaign();
    expect(areaAt(at.x, at.z)).toBe('row');
    expect(setDownProblem(state, 'nursery', at)).toBeNull();
    state = placeBuilding(state, 'nursery', at);
    const box = plotFor(state, 'nursery');
    // Turned a quarter: its width now runs north to south.
    expect(box.w).toBe(PLOTS.nursery.d);
    expect(box.d).toBe(PLOTS.nursery.w);
    // The door faces west, so the Warden stands to its west to go in.
    const door = hubTargets(state).find(
      (tg) => tg.spot.kind === 'building' && tg.spot.id === 'nursery',
    );
    expect(door?.at.x).toBeLessThan(box.x - box.w / 2);
    expect(hubSolids(state)).toContainEqual(box);
    // Stored and read back.
    const back = parseCampaign(JSON.parse(JSON.stringify(state)));
    expect(back?.placed?.nursery).toEqual(at);
  });

  it('never walls anything off: every door can still be walked to', () => {
    const state = newCampaign();
    const nav = new NavGrid(140, 110, hubSolids(state), 0.45);
    const seen = reachable(nav, HUB_START);
    for (const target of hubTargets(state)) {
      if (target.spot.kind === 'resident') continue;
      const spot = nav.nearestWalkable(target.at.x, target.at.z);
      expect(seen[nav.cellIndexAt(spot.x, spot.z)], target.name).toBe(1);
    }
    expect(keepsEverythingReachable(state, 'nursery', placementOf(state, 'nursery'))).toBe(true);
  });

  it('finds ground shut in by walls', () => {
    // A yard with a walled pen in it: the pen's inside cannot be reached from outside.
    const pen = [
      { x: 0, z: -3, w: 7, d: 1 },
      { x: 0, z: 3, w: 7, d: 1 },
      { x: -3, z: 0, w: 1, d: 7 },
      { x: 3, z: 0, w: 1, d: 7 },
    ];
    const nav = new NavGrid(20, 20, pen, 0.3);
    const seen = reachable(nav, { x: -8, z: -8 });
    expect(seen[nav.cellIndexAt(8, 8)]).toBe(1);
    expect(seen[nav.cellIndexAt(0, 0)]).toBe(0);
  });

  it('keeps every building where the save says through a reload', () => {
    let state = newCampaign();
    for (const id of BUILDING_ORDER.slice(0, 2))
      state = placeBuilding(state, id, placementOf(state, id));
    expect(parseCampaign(JSON.parse(JSON.stringify(state)))?.placed).toEqual(state.placed);
  });
});
