import { describe, expect, it } from 'vitest';
import { newCampaign, type CampaignState } from '../campaign/campaign';
import { BUILDING_ORDER } from '../campaign/homeBase';
import type { Box } from '../navigation/NavGrid';
import {
  AREA_GATES,
  areaOpen,
  bannerStates,
  HUB_ARRIVAL,
  HUB_START,
  hubSolids,
  hubTargets,
  LANDMARKS,
  PLOTS,
  plotLook,
  targetNear,
} from './layout';
import { HubWalker } from './walk';

const overlap = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;

const withParts = (state: CampaignState, n: number): CampaignState => ({
  ...state,
  parts: Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}`, 1])),
});

/** Walks from a point to another by taps alone; true if it gets there. */
function reach(
  state: CampaignState,
  from: { x: number; z: number },
  to: { x: number; z: number },
): boolean {
  const walker = new HubWalker(hubSolids(state), from);
  walker.walkTo(to.x, to.z);
  for (let i = 0; i < 60 * 40; i++) {
    walker.step(1 / 60, { x: 0, z: 0 });
    if (Math.hypot(walker.x - to.x, walker.z - to.z) < 1) return true;
    if (!walker.goal) return Math.hypot(walker.x - to.x, walker.z - to.z) < 1;
  }
  return false;
}

describe('the home base grounds', () => {
  it('has a plot for every building, none overlapping another or a landmark', () => {
    expect(Object.keys(PLOTS).sort()).toEqual([...BUILDING_ORDER].sort());
    const boxes = [
      ...Object.values(PLOTS),
      ...Object.values(LANDMARKS).filter((b) => b !== LANDMARKS.pier),
    ];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++)
        expect(overlap(boxes[i], boxes[j]), `${i} ${j}`).toBe(false);
    }
  });

  it('lets the Warden walk to every door, the ship and every resident once all is open', () => {
    const state = withParts(newCampaign(), 40);
    for (const target of hubTargets(state)) {
      expect(reach(state, HUB_START, target.at), target.name).toBe(true);
    }
    expect(reach(state, HUB_ARRIVAL, HUB_START)).toBe(true);
  });

  it('keeps the Hall Terrace and Thorn Glen closed until enough parts are home', () => {
    const state = newCampaign();
    expect(areaOpen(state, 'terrace')).toBe(false);
    expect(areaOpen(state, 'glen')).toBe(false);
    const names = hubTargets(state).map((t) => t.name);
    expect(names).not.toContain('Ember Hall');
    expect(names).not.toContain('Thornling Kiln');
    expect(reach(state, HUB_START, { x: PLOTS.sparkHall.x, z: PLOTS.sparkHall.z + 5 })).toBe(false);
    expect(areaOpen(withParts(state, AREA_GATES.terrace?.parts ?? 0), 'terrace')).toBe(true);
  });

  it('shows plots as ruins, lots, building sites and buildings', () => {
    const state = { ...newCampaign(), money: 5000 };
    expect(plotLook(state, 'tradingPost').stage).toBe('lot');
    expect(plotLook(state, 'thornKiln').stage).toBe('ruin');
    const site = { ...state, sites: { tradingPost: 1 } };
    expect(plotLook(site, 'tradingPost')).toEqual({ stage: 'site', level: 0, next: 1 });
    expect(plotLook({ ...state, buildings: { tradingPost: 1 } }, 'tradingPost')).toEqual({
      stage: 'built',
      level: 1,
    });
  });

  it('finds what is within reach, and raises no banner at the start', () => {
    const targets = hubTargets(newCampaign());
    const kiln = targets.find((t) => t.spot.kind === 'kiln');
    expect(kiln && targetNear(targets, kiln.at.x, kiln.at.z)?.spot.kind).toBe('kiln');
    expect(targetNear(targets, 60, 50)).toBeNull();
    expect(bannerStates(newCampaign())[0]).toBe('furled');
  });
});
