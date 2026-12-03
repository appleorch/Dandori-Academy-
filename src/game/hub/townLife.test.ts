import { describe, expect, it } from 'vitest';
import { newCampaign, type CampaignState } from '../campaign/campaign';
import { BUILDING_ORDER, BUILDINGS, type BuildingId } from '../campaign/homeBase';
import { NavGrid } from '../navigation/NavGrid';
import { HUB_DEPTH, HUB_WIDTH, hubSolids } from './layout';
import { townRounds, whereabouts, TOWN_PACE } from './townLife';

function builtUp(): CampaignState {
  const state = newCampaign();
  const buildings = Object.fromEntries(
    BUILDING_ORDER.map((id) => [id, BUILDINGS[id].levels.length]),
  ) as Record<BuildingId, number>;
  return { ...state, buildings, stock: { ember: 40, dew: 20, stone: 12, spark: 8, thorn: 4 } };
}

describe('Sproutlings about the grounds', () => {
  const state = builtUp();
  const rounds = townRounds(state);

  it('sends a few of every kind out, each on a round of its own', () => {
    expect(rounds.length).toBe(10 + 9 + 6 + 5 + 4);
    const end = (r: (typeof rounds)[number], i: number) => {
      const p = r.legs[i].path.at(-1);
      return `${p?.x.toFixed(1)},${p?.z.toFixed(1)}`;
    };
    const starts = new Set(rounds.map((r) => `${end(r, 0)}|${end(r, 1)}`));
    expect(starts.size).toBeGreaterThan(rounds.length / 3);
  });

  it('walks only on open ground, and goes indoors at doors', () => {
    const nav = new NavGrid(HUB_WIDTH, HUB_DEPTH, hubSolids(state), 0.5);
    for (const round of rounds) {
      expect(round.legs.some((l) => l.indoors)).toBe(true);
      expect(round.legs.some((l) => !l.indoors)).toBe(true);
      for (const leg of round.legs)
        for (const p of leg.path) expect(nav.isWalkable(p.x, p.z)).toBe(true);
    }
  });

  it('never jumps: a moment apart it is a step apart', () => {
    for (const round of rounds.slice(0, 6)) {
      let last = whereabouts(round, 0);
      for (let t = 0.1; t < round.period * 2; t += 0.1) {
        const now = whereabouts(round, t);
        expect(Math.hypot(now.x - last.x, now.z - last.z)).toBeLessThan(TOWN_PACE * 0.1 + 0.05);
        last = now;
      }
    }
  });

  it('is out of sight while indoors', () => {
    const round = rounds[0];
    const leg = round.legs.find((l) => l.indoors);
    expect(leg).toBeDefined();
    if (!leg) return;
    const mid = (leg.arrive + leg.leave) / 2 - round.offset;
    expect(whereabouts(round, mid).shown).toBe(0);
  });
});

describe('a new base', () => {
  it('plans rounds without anything built, and none without Sproutlings', () => {
    const fresh = newCampaign();
    expect(() => townRounds(fresh)).not.toThrow();
    for (const round of townRounds(fresh)) expect(round.period).toBeGreaterThan(0);
    const empty = { ...fresh, stock: { ember: 0, dew: 0, stone: 0, spark: 0, thorn: 0 } };
    expect(townRounds(empty)).toEqual([]);
  });
});
