import { PLACE_GAME } from './placeGames';
import { describe, expect, it } from 'vitest';
import { newCampaign, parseCampaign, type CampaignState } from '../campaign/campaign';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import { NavGrid } from '../navigation/NavGrid';
import { HubWalker } from './walk';
import {
  buildWay,
  cannotBuildWay,
  dockCrates,
  EXPANSIONS,
  EXPANSION_IDS,
  groundsOf,
  makeSafe,
  parseGrounds,
  placeSafe,
  relicsHome,
  sparesFor,
  wayBuilt,
} from './expansions';
import { HUB_DEPTH, HUB_WIDTH, hubSolids, hubTargets } from './layout';
import { placeFor, roomSolids, stationNear } from './rooms';

const quad = CAMPAIGN_SECTIONS[0];
const relicIds = quad.level.treasures.filter((t) => !quad.parts.includes(t.id)).map((t) => t.id);

/** A story with so many relics home in the Quad, and so many of its parts. */
function story(relics: number, parts = 0): CampaignState {
  const base = newCampaign();
  return {
    ...base,
    day: 3,
    done: [
      ...relicIds.slice(0, relics).map((id) => `treasure:${id}`),
      ...quad.parts.slice(0, parts).map((id) => `treasure:${id}`),
    ],
    parts: Object.fromEntries(quad.parts.slice(0, parts).map((id) => [id, 1])),
  };
}

describe('the home grows (I3)', () => {
  it('starts with nothing on the dock and no ways built', () => {
    const state = newCampaign();
    expect(groundsOf(state)).toEqual({ spares: 0, ways: [], safe: [] });
    for (const id of EXPANSION_IDS) expect(wayBuilt(state, id)).toBe(false);
  });

  it('counts the relics already home on an old story, and lands their spare parts', () => {
    const old = story(9, 2);
    expect(relicsHome(old)).toBe(9);
    const loaded = parseCampaign(JSON.parse(JSON.stringify(old)));
    expect(loaded && groundsOf(loaded).spares).toBe(9);
  });

  it('keeps a stored growth as it was', () => {
    const state = { ...story(9), grounds: { spares: 3, ways: ['island' as const], safe: [] } };
    const loaded = parseCampaign(JSON.parse(JSON.stringify(state)));
    expect(loaded?.grounds).toEqual({ spares: 3, ways: ['island'], safe: [] });
    expect(parseGrounds({ spares: -4, ways: ['moon', 'hill'], safe: ['hill', 'tower'] })).toEqual({
      spares: 0,
      ways: ['hill'],
      safe: ['hill'],
    });
  });

  it('builds a way for its spare parts, once whoever knows how is found', () => {
    const poor = { ...story(0), grounds: { spares: 11, ways: [], safe: [] } };
    expect(cannotBuildWay(poor, 'island')).toEqual({ need: 'spares', short: 1 });
    expect(buildWay(poor, 'island')).toBe(poor);
    const rich = { ...story(0), grounds: { spares: 30, ways: [], safe: [] } };
    expect(cannotBuildWay(rich, 'hill')).toEqual({ need: 'person', who: 'wick' });
    expect(cannotBuildWay(rich, 'tower')).toEqual({ need: 'person', who: 'hob' });
    expect(cannotBuildWay({ ...rich, rescued: ['wick'] }, 'hill')).toBeNull();
    const built = buildWay(rich, 'island');
    expect(wayBuilt(built, 'island')).toBe(true);
    expect(groundsOf(built).spares).toBe(30 - EXPANSIONS.island.spares);
    expect(buildWay(built, 'island')).toBe(built);
  });

  it('can be grown in any order', () => {
    const rich: CampaignState = {
      ...story(0, 12),
      grounds: { spares: 36, ways: [], safe: [] },
      rescued: ['wick', 'hob'],
    };
    for (const first of EXPANSION_IDS) expect(cannotBuildWay(rich, first)).toBeNull();
    let state = rich;
    for (const id of [...EXPANSION_IDS].reverse()) state = buildWay(state, id);
    expect(groundsOf(state).ways).toEqual(['tower', 'hill', 'island']);
    expect(groundsOf(state).spares).toBe(0);
  });

  it('makes a place safe only once its way is built', () => {
    const state: CampaignState = { ...story(0), grounds: { spares: 12, ways: [], safe: [] } };
    expect(makeSafe(state, 'island')).toBe(state);
    const safe = makeSafe(buildWay(state, 'island'), 'island');
    expect(placeSafe(safe, 'island')).toBe(true);
  });

  it('lands a spare part for each relic, and half again once Pip sorts the dock', () => {
    expect(sparesFor(newCampaign(), 5)).toBe(5);
    expect(sparesFor({ rescued: ['pip'] }, 5)).toBe(7);
  });

  it('heaps the dock with a crate for every two spare parts, up to a heap', () => {
    expect(dockCrates(0)).toBe(0);
    expect(dockCrates(3)).toBe(2);
    expect(dockCrates(100)).toBe(16);
  });

  it('puts every way on open ground, reachable from the Kiln', () => {
    const state = newCampaign();
    const nav = new NavGrid(HUB_WIDTH, HUB_DEPTH, hubSolids(state), 0.5);
    const walker = new HubWalker(hubSolids(state), { x: 0, z: 8 });
    const targets = hubTargets(state).filter((t) => t.spot.kind === 'way');
    expect(targets).toHaveLength(3);
    for (const target of targets) expect(nav.isWalkable(target.at.x, target.at.z)).toBe(true);
    expect(
      walker.routesInto(
        { x: 0, z: 8 },
        targets.map((t) => t.at),
      ),
    ).not.toContain(null);
  });

  it('has one event to do in each place until it is safe, then things of its own', () => {
    for (const id of EXPANSION_IDS) {
      const built: CampaignState = {
        ...story(0, 12),
        grounds: { spares: 0, ways: [id], safe: [] },
      };
      const wild = placeFor(id, built);
      expect(wild.outdoor).toBeDefined();
      const events = wild.stations.filter((s) => s.act.kind === 'clear');
      expect(events).toHaveLength(1);
      // The event is in reach of the way in.
      const size = { w: wild.w + 2, d: wild.d + 2 };
      const event = events[0];
      const wildWalk = new HubWalker(roomSolids(wild), wild.entry, 0, size);
      expect(wildWalk.routesInto(wild.entry, [event])).not.toContain(null);
      expect(stationNear(wild, event.x, event.z)).toBe(event);

      const tame = placeFor(id, makeSafe(built, id));
      expect(tame.stations.some((s) => s.act.kind === 'clear')).toBe(false);
      // Its own little game (placeGames.ts), and the thing in reach where it stands.
      const game = tame.stations.find((s) => s.act.kind === 'game');
      expect(game?.act).toEqual({ kind: 'game', game: PLACE_GAME[id] });
      expect(game && stationNear(tame, game.x, game.z)).toBe(game);
      const tameWalk = new HubWalker(roomSolids(tame), tame.entry, 0, size);
      expect(tameWalk.routesInto(tame.entry, tame.stations)).not.toContain(null);
    }
  });
});
