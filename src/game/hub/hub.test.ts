import { describe, expect, it } from 'vitest';
import { newCampaign, parseCampaign, swapPlots, type CampaignState } from '../campaign/campaign';
import { BUILDING_ORDER } from '../campaign/homeBase';
import type { Box } from '../navigation/NavGrid';
import {
  AREA_GATES,
  FIELD_GATE,
  throughGate,
  areaOpen,
  bannerStates,
  HUB_ARRIVAL,
  HUB_START,
  hubSolids,
  hubTargets,
  LANDMARKS,
  movableWith,
  PLOTS,
  plotFor,
  plotLook,
  residentsHere,
  targetNear,
} from './layout';
import { lastDayLine, personRemark, residentLines, storyStage } from './talk';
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

  it('walks every tap in a smooth line, close to the shortest way round, without stalling', () => {
    const state = withParts(newCampaign(), 40);
    for (const target of hubTargets(state)) {
      const walker = new HubWalker(hubSolids(state), HUB_START);
      walker.walkTo(target.at.x, target.at.z);
      const goal = walker.goal;
      expect(goal, target.name).not.toBeNull();
      if (!goal) continue;
      let walked = 0;
      let turns = 0;
      let facing = walker.facing;
      for (let i = 0; i < 60 * 40 && walker.goal; i++) {
        const x = walker.x;
        const z = walker.z;
        walker.step(1 / 60, { x: 0, z: 0 });
        walked += Math.hypot(walker.x - x, walker.z - z);
        if (
          Math.abs(Math.atan2(Math.sin(walker.facing - facing), Math.cos(walker.facing - facing))) >
          0.6
        )
          turns++;
        facing = walker.facing;
      }
      expect(walker.goal, target.name).toBeNull();
      const straight = Math.hypot(goal.x - HUB_START.x, goal.z - HUB_START.z);
      // Round a building is longer than straight, but not much: no zigzags, no back and forth.
      expect(walked, target.name).toBeLessThan(straight * 1.6 + 6);
      expect(turns, target.name).toBeLessThan(6);
    }
  });

  it('quick travel puts the Warden on every doorstep, within reach of what is there', () => {
    const state = withParts(newCampaign(), 40);
    const targets = hubTargets(state);
    const walker = new HubWalker(hubSolids(state), HUB_START);
    for (const target of targets) {
      walker.walkTo(0, 0);
      walker.place(target.at.x, target.at.z, Math.PI);
      expect(walker.goal, target.name).toBeNull();
      expect(targetNear(targets, walker.x, walker.z), target.name).not.toBeNull();
    }
  });

  it('lets the Warden walk from the Kiln out through the gate in the south hedge (J2)', () => {
    const state = newCampaign();
    expect(hubTargets(state).some((t) => t.spot.kind === 'gate')).toBe(true);
    const walker = new HubWalker(hubSolids(state), HUB_START);
    walker.walkTo(FIELD_GATE.x, FIELD_GATE.z);
    let out = false;
    for (let i = 0; i < 60 * 60 && walker.goal && !out; i++) {
      walker.step(1 / 60, { x: 0, z: 0 });
      out = throughGate(walker.x, walker.z);
    }
    expect(out).toBe(true);
    expect(throughGate(FIELD_GATE.x + 10, FIELD_GATE.z)).toBe(false);
    expect(throughGate(FIELD_GATE.x, FIELD_GATE.z - 4)).toBe(false);
  });

  it('walks a tap past a closed gate as far as the gate, rather than not at all', () => {
    const state = newCampaign();
    const walker = new HubWalker(hubSolids(state), HUB_START);
    const target = { x: PLOTS.sparkHall.x, z: PLOTS.sparkHall.z + 5 };
    walker.walkTo(target.x, target.z);
    expect(walker.goal).not.toBeNull();
    const before = Math.hypot(walker.x - target.x, walker.z - target.z);
    for (let i = 0; i < 60 * 40 && walker.goal; i++) walker.step(1 / 60, { x: 0, z: 0 });
    expect(Math.hypot(walker.x - target.x, walker.z - target.z)).toBeLessThan(before - 5);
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

describe('moving buildings', () => {
  it('trades two plots and moves the doors with them, and trades back to the start', () => {
    const state = newCampaign();
    const moved = swapPlots(state, 'nursery', 'drillYard');
    expect(plotFor(moved, 'nursery')).toBe(PLOTS.drillYard);
    expect(plotFor(moved, 'drillYard')).toBe(PLOTS.nursery);
    const door = hubTargets(moved).find(
      (tg) => tg.spot.kind === 'building' && tg.spot.id === 'nursery',
    );
    expect(door?.at.x).toBe(PLOTS.drillYard.x);
    const back = swapPlots(moved, 'drillYard', 'nursery');
    expect(back.layout).toBeUndefined();
  });

  it('keeps every building on a plot of its own through a chain of moves', () => {
    let state = newCampaign();
    state = swapPlots(state, 'nursery', 'drillYard');
    state = swapPlots(state, 'nursery', 'bunkhouse');
    state = swapPlots(state, 'restWard', 'drillYard');
    const plots = BUILDING_ORDER.map((id) => plotFor(state, id));
    expect(new Set(plots).size).toBe(BUILDING_ORDER.length);
  });

  it('will not move a building behind a district still closed', () => {
    const state = newCampaign();
    expect(movableWith(state, 'emberHall')).toEqual([]);
    expect(movableWith(state, 'nursery')).not.toContain('emberHall');
    expect(movableWith(withParts(state, 4), 'nursery')).toContain('emberHall');
  });
});

describe('a stored layout', () => {
  it('survives saving, and a broken one is dropped', () => {
    const moved = swapPlots(newCampaign(), 'nursery', 'carryYard');
    expect(parseCampaign(JSON.parse(JSON.stringify(moved)))?.layout).toEqual(moved.layout);
    const broken = { ...moved, layout: { nursery: 'carryYard', restWard: 'carryYard' } };
    expect(parseCampaign(JSON.parse(JSON.stringify(broken)))?.layout).toBeUndefined();
  });
});

describe('residents on the day just gone', () => {
  const after = (lost: number, parts: string[], coins: number): CampaignState => ({
    ...newCampaign(),
    day: 3,
    form: [{ idle: 0.1, lost, hauls: 1 }],
    homecoming: {
      day: 3,
      parts,
      relics: [],
      sprouts: { ember: 2, dew: 0, stone: 0, spark: 0, thorn: 0 },
      coins,
    },
  });

  it('each opens with their own take on it, first thing', () => {
    const state = after(6, ['a', 'b'], 40);
    expect(residentLines(state, 'tindle')[0]).toContain('2 parts');
    expect(residentLines(state, 'ashwick')[0]).toContain('lost 6');
    expect(residentLines(state, 'sprocket')[0]).toContain('40 coins');
    expect(residentLines(after(0, [], 0), 'ashwick')[0]).toContain('Everyone home');
  });

  it('says nothing of it before the first day, or once a newer day has begun', () => {
    expect(lastDayLine(newCampaign(), 'tindle')).toBeNull();
    expect(lastDayLine({ ...after(0, [], 0), day: 4 }, 'tindle')).toBeNull();
  });

  it('notice someone brought home, the next morning and after (K8)', () => {
    const base = after(0, [], 0);
    const found: CampaignState = {
      ...base,
      rescued: ['pip'],
      homecoming: {
        ...(base.homecoming as NonNullable<CampaignState['homecoming']>),
        found: ['pip'],
      },
    };
    for (const who of ['tindle', 'ashwick', 'sprocket'] as const) {
      expect(residentLines(found, who).slice(0, 3).join(' ')).toContain('Pip');
      // Later on, a standing remark about Pip instead of the news.
      const later = residentLines({ ...found, day: 5 }, who);
      expect(later.filter((line) => line.includes('Pip'))).toHaveLength(1);
    }
  });

  it('change their remarks as the story moves on, and notice the ways built (K8)', () => {
    const fresh = newCampaign();
    expect(storyStage(fresh)).toBe('start');
    const opening = residentLines(fresh, 'tindle');
    const grown: CampaignState = {
      ...fresh,
      grounds: { spares: 3, ways: ['island'], safe: [] },
    };
    const withBridge = residentLines(grown, 'ashwick');
    expect(withBridge[withBridge.length - 1]).toContain('bridge');
    expect(opening.join(' ')).not.toContain('bridge');
    expect(personRemark(grown, 'pip')).toContain('3 spare parts');
    expect(personRemark(grown, 'wick')).toContain('should be a lift');
    expect(
      personRemark({ ...grown, grounds: { spares: 0, ways: ['hill'], safe: [] } }, 'wick'),
    ).toContain('lift runs');
  });
});

describe('Warden Quill at the base (F1)', () => {
  it('comes to stay once the Foundry, where Quill is met, is open', () => {
    const fresh = newCampaign();
    expect(residentsHere(fresh)).not.toContain('quill');
    expect(hubTargets(fresh).some((t) => t.spot.kind === 'resident' && t.spot.id === 'quill')).toBe(
      false,
    );
    const later = withParts(fresh, 40);
    expect(residentsHere(later)).toContain('quill');
    expect(hubTargets(later).some((t) => t.spot.kind === 'resident' && t.spot.id === 'quill')).toBe(
      true,
    );
  });

  it('has their own take on the day just gone, and on the story', () => {
    const state: CampaignState = {
      ...withParts(newCampaign(), 40),
      day: 3,
      form: [{ idle: 0.6, lost: 0, hauls: 1 }],
      homecoming: {
        day: 3,
        parts: [],
        relics: [],
        sprouts: { ember: 0, dew: 0, stone: 0, spark: 0, thorn: 0 },
        coins: 0,
      },
    };
    const lines = residentLines(state, 'quill');
    expect(lines[0]).toContain('stood about');
    expect(lines.join(' ')).toContain('battle boards');
  });
});
