import { describe, expect, it } from 'vitest';
import { newCampaign, type CampaignState } from '../campaign/campaign';
import { BUILDING_ORDER, BUILDINGS, type BuildingId } from '../campaign/homeBase';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import { FlowField } from '../pathfinding/flowField';
import type { HubSpot } from './layout';
import { galleries, specimens } from './museum';
import { roomFor, roomSolids, ROOM_REACH } from './rooms';
import { HubWalker } from './walk';

/** A story with everything built as high as it goes. */
function builtUp(): CampaignState {
  const state = newCampaign();
  const buildings = Object.fromEntries(
    BUILDING_ORDER.map((id) => [id, BUILDINGS[id].levels.length]),
  ) as Record<BuildingId, number>;
  return { ...state, buildings, stock: { ember: 20, dew: 12, stone: 9, spark: 6, thorn: 4 } };
}

/** Whether every station in a room can be walked up to from the door. */
function unreachable(spot: HubSpot, state: CampaignState): string[] {
  const room = roomFor(spot, state);
  const walker = new HubWalker(roomSolids(room), room.entry, Math.PI, {
    w: room.w + 2,
    d: room.d + 2,
  });
  const field = new FlowField(walker.nav);
  field.compute(walker.nav.cellIndexAt(walker.x, walker.z));
  return room.stations
    .filter((station) => {
      // Some walkable cell within reach of it must join up with the door.
      for (let dx = -2; dx <= 2; dx += 0.5)
        for (let dz = -2; dz <= 2; dz += 0.5) {
          const x = station.x + dx;
          const z = station.z + dz;
          if (Math.hypot(dx, dz) > ROOM_REACH - 0.1 || !walker.nav.isWalkable(x, z)) continue;
          if (field.dist[walker.nav.cellIndexAt(x, z)] < Infinity) return false;
        }
      return true;
    })
    .map((station) => station.name);
}

describe('rooms', () => {
  const state = builtUp();
  it.each([...BUILDING_ORDER])('can walk up to everything in the %s', (id) => {
    expect(unreachable({ kind: 'building', id }, state)).toEqual([]);
  });

  it('can walk up to everything in the cottage', () => {
    expect(unreachable({ kind: 'cottage' }, state)).toEqual([]);
  });

  it('every building has its own page to open, and something to look at', () => {
    for (const id of BUILDING_ORDER) {
      const room = roomFor({ kind: 'building', id }, state);
      expect(room.stations.some((s) => s.act.kind === 'panel')).toBe(true);
      expect(room.stations.some((s) => s.act.kind === 'look')).toBe(true);
    }
  });
});

describe('the museum', () => {
  const state = builtUp();
  it('has a plinth for every relic in the story, and none twice', () => {
    const halls = galleries(state);
    const ids = halls.flatMap((g) => g.exhibits.map((e) => e.relic.id));
    expect(new Set(ids).size).toBe(ids.length);
    const room = roomFor({ kind: 'vault' }, state);
    expect(room.props.filter((p) => p.kind === 'plinth').length).toBe(ids.length);
    expect(halls.length).toBe(CAMPAIGN_SECTIONS.filter((s) => s.level.treasures.length > 0).length);
  });

  it('every plinth and pedestal can be walked up to', () => {
    expect(unreachable({ kind: 'vault' }, state)).toEqual([]);
  });

  it('counts the beasts beaten', () => {
    const quad = CAMPAIGN_SECTIONS[0];
    const index = quad.level.enemies.findIndex((e) => e.kind === 'mossback');
    const beaten = { ...state, done: [`enemy:${index}`] };
    const mossback = specimens(beaten).find((s) => s.kind === 'mossback');
    expect(mossback?.beaten).toBe(1);
    expect(mossback?.places).toEqual([quad.name]);
  });
});
