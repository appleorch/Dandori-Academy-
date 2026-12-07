import { describe, expect, it } from 'vitest';
import {
  GATHER_RADIUS,
  gatherSpot,
  roomShow,
  showProgress,
  SHOW_SECONDS,
  startShow,
  type Show,
} from './roomShow';
import { roomFor } from './rooms';
import { newCampaign } from '../campaign/campaign';
import type { BuildingId } from '../campaign/homeBase';

const SHOW: Show = {
  motion: 'gather',
  burst: 'petals',
  colour: '#fff',
  sound: 'bloom',
  tx: 2,
  tz: -1,
};

describe('a building’s show (I2)', () => {
  it('runs for its length, then stops', () => {
    startShow(SHOW, 100);
    expect(showProgress(100)).toBe(0);
    expect(showProgress(100 + SHOW_SECONDS / 2)).toBeCloseTo(0.5);
    expect(showProgress(100 + SHOW_SECONDS + 0.1)).toBeNull();
    roomShow.show = null;
    expect(showProgress(100)).toBeNull();
  });

  it('stands everyone round the work, apart from each other', () => {
    const spots = [0, 1, 2, 3].map((i) => gatherSpot(i, 4, SHOW));
    for (const spot of spots) {
      expect(Math.hypot(spot.x - SHOW.tx, spot.z - SHOW.tz)).toBeCloseTo(GATHER_RADIUS);
    }
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++)
        expect(Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z)).toBeGreaterThan(1);
  });

  it('gives every building but the trading post and the ship its own thing to do', () => {
    const state = newCampaign();
    const ids: BuildingId[] = [
      'bunkhouse',
      'nursery',
      'restWard',
      'nectarGarden',
      'sparringRing',
      'carryYard',
      'emberHall',
      'dewHall',
      'stoneHall',
      'sparkHall',
      'thornHall',
      'thornKiln',
    ];
    for (const id of ids) {
      const room = roomFor(
        { kind: 'building', id },
        { ...state, buildings: { ...state.buildings, [id]: 1 } },
      );
      const shows = room.stations.filter((station) => station.act.kind === 'show');
      expect(shows.length, id).toBe(1);
    }
  });
});
