import type { CampaignState } from '../campaign/campaign';
import type { BuildingId } from '../campaign/homeBase';
import type { Point } from '../navigation/NavGrid';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import {
  areaOpen,
  BANNERS,
  hubSolids,
  LANDMARKS,
  placementOf,
  PLAZA,
  plotFor,
  TOWN,
} from './layout';
import { doorWay } from './placement';
import { HubWalker } from './walk';

/**
 * The Sproutlings' day about the grounds: each has a round of errands it walks over and over,
 * from the door of one of its haunts (where it goes in for a while) to somewhere public (the
 * Kiln, the notice board, the green, the pond) where it stands about, then on to another haunt.
 * Rounds are planned once, along real paths round the buildings; where one is at any moment is
 * then only arithmetic. Plain data; drawn by HubWorld.tsx.
 */

/** Where each kind spends its time indoors. */
export const HAUNTS: Record<SproutKind, BuildingId[]> = {
  ember: ['bunkhouse', 'emberHall', 'drillYard', 'shipHold'],
  dew: ['nectarGarden', 'dewHall', 'restWard', 'nursery'],
  stone: ['carryYard', 'stoneHall', 'sparringRing', 'shipHold'],
  spark: ['nursery', 'sparkHall', 'tradingPost', 'drillYard'],
  thorn: ['thornKiln', 'thornHall', 'nectarGarden', 'restWard'],
};

/** Walking pace about the grounds, units a second: an amble. */
export const TOWN_PACE = 2.1;

export interface Leg {
  /** The walk: from the last stop to this one, corner by corner. */
  path: Point[];
  /** Seconds into the round the walk starts, ends, and the wait at the stop ends. */
  start: number;
  arrive: number;
  leave: number;
  /** Indoors for the wait (gone in at a door), or standing about outside. */
  indoors: boolean;
}

export interface Round {
  kind: SproutKind;
  legs: Leg[];
  /** Seconds the whole round takes, before it starts again. */
  period: number;
  /** Where in its round it is when the grounds open: so they are not all in step. */
  offset: number;
}

export interface Whereabouts {
  x: number;
  z: number;
  facing: number;
  /** 0 when indoors, 1 when out; in between going through a door. */
  shown: number;
  walking: boolean;
}

/** A small, steady stream of numbers from a seed, so rounds are the same each visit. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The doorstep of a building: just before its door. */
const doorstep = (id: BuildingId, state: CampaignState): Point => {
  const plot = plotFor(state, id);
  const way = doorWay(placementOf(state, id).turn);
  return { x: plot.x + way.x * (plot.w / 2 + 1), z: plot.z + way.z * (plot.d / 2 + 1) };
};

/** The public places to stand about in, open today. */
function commons(state: CampaignState): Point[] {
  const { kiln, board, clock } = LANDMARKS;
  const out: Point[] = [
    { x: kiln.x - 3, z: kiln.z + kiln.d / 2 + 1.5 },
    { x: kiln.x + 3, z: kiln.z + kiln.d / 2 + 1.5 },
    { x: kiln.x + kiln.w / 2 + 1.5, z: kiln.z },
    { x: board.x, z: board.z + 1.6 },
    { x: clock.x + 3, z: clock.z + clock.d / 2 + 2 },
    { x: -10, z: 14 },
    { x: 10, z: 14 },
    { x: -20, z: -16 },
    { x: 20, z: -16 },
    ...BANNERS.filter((_, i) => i % 2 === 0).map((b) => ({ x: b.x, z: b.z - 2.5 })),
    { x: -5, z: 41.5 },
    { x: 5, z: 41.5 },
  ];
  // The plaza's benches and stalls, and the well: where most stop for a word.
  for (const piece of TOWN) {
    if (piece.kind === 'bench' || piece.kind === 'planter')
      out.push({ x: piece.x * 1.12, z: PLAZA.z + (piece.z - PLAZA.z) * 1.12 });
    if (piece.kind === 'stall' || piece.kind === 'well')
      out.push({ x: piece.x, z: piece.z + piece.d / 2 + 1.2 });
  }
  if (areaOpen(state, 'yards')) out.push({ x: 36, z: -4 }, { x: 36, z: 10 });
  if (areaOpen(state, 'terrace')) out.push({ x: -41, z: 36 }, { x: -30, z: 36 });
  if (areaOpen(state, 'glen')) out.push({ x: 39, z: 32 });
  return out;
}

interface Stop {
  /** Where it stands, and the place it walks to (a doorstep, or the spot it stands near). */
  at: Point;
  base: Point;
  indoors: boolean;
  wait: number;
}

/** Routes about the grounds as they stand, kept between visits: the walker and its paths. */
const ROUTES = new Map<string, { walker: HubWalker; routes: Map<string, Point[] | null> }>();

/** How many of each kind are out and about: a few for every kind in the Kiln. */
export function townCount(state: CampaignState, kind: SproutKind): number {
  return state.stock[kind] > 0 ? Math.min(10, 2 + Math.ceil(state.stock[kind] / 3)) : 0;
}

/**
 * Every Sproutling's round for today. Each walks: a haunt's door (in for a while), somewhere
 * public (a stand and a chat), another haunt, somewhere else public; and round again.
 */
export function townRounds(state: CampaignState): Round[] {
  const solids = hubSolids(state);
  const ground = JSON.stringify(solids);
  let known = ROUTES.get(ground);
  if (!known) {
    known = { walker: new HubWalker(solids, { x: 0, z: 8 }), routes: new Map() };
    ROUTES.clear();
    ROUTES.set(ground, known);
  }
  const { walker, routes } = known;
  const nav = walker.nav;
  const open = commons(state).filter((p) => nav.isWalkable(p.x, p.z));
  // Each Sproutling's stops, before the paths between them are found.
  const plans: { kind: SproutKind; stops: Stop[] }[] = [];
  let n = 0;
  for (const kind of SPROUT_KINDS) {
    const haunts = HAUNTS[kind].filter(
      (id) => (state.buildings[id] ?? 0) > 0 && areaOpen(state, plotFor(state, id).area),
    );
    for (let i = 0; i < townCount(state, kind); i++) {
      const rng = seeded(n * 7919 + 13);
      n++;
      const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];
      const stops: Stop[] = [];
      const doors = haunts.length > 0 ? haunts : [];
      for (let s = 0; s < 4; s++) {
        if ((s % 2 === 0 && doors.length > 0) || open.length === 0) {
          if (doors.length === 0) break;
          // In turn through its haunts, starting somewhere of its own.
          const id = doors[(i + Math.floor(s / 2)) % doors.length];
          const door = doorstep(id, state);
          stops.push({ at: door, base: door, indoors: true, wait: 7 + rng() * 10 });
        } else {
          const spot = pick(open);
          // Not all on one spot: a little apart, as people stand.
          const a = rng() * Math.PI * 2;
          const r = 0.6 + rng() * 1.2;
          const near = nav.nearestWalkable(spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r);
          // The last step is walked straight: only to a place in plain sight of the spot.
          const at = nav.lineOfSight(spot.x, spot.z, near.x, near.z) ? near : spot;
          stops.push({ at, base: spot, indoors: false, wait: 3 + rng() * 8 });
        }
      }
      // With nowhere to go (nothing built, no open ground), it stays in the Kiln.
      if (stops.length > 0) plans.push({ kind, stops });
    }
  }
  // Paths into each place, one field per place (shared by everyone stopping there, and kept
  // between visits while the grounds are the same); the last step to where each stands is
  // short and in the open.
  const key = (p: Point) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`;
  const into = new Map<string, { goal: Point; from: Point[] }>();
  for (const plan of plans) {
    plan.stops.forEach((stop, s) => {
      const from = plan.stops[(s + plan.stops.length - 1) % plan.stops.length].at;
      if (routes.has(`${key(from)}>${key(stop.base)}`)) return;
      const entry = into.get(key(stop.base)) ?? { goal: stop.base, from: [] };
      entry.from.push(from);
      into.set(key(stop.base), entry);
    });
  }
  for (const [goalKey, { goal, from }] of into) {
    const found = walker.routesInto(goal, from);
    from.forEach((start, i) => routes.set(`${key(start)}>${goalKey}`, found[i]));
  }
  return plans.map((plan, p) => {
    const legs: Leg[] = [];
    let clock = 0;
    plan.stops.forEach((stop, s) => {
      const from = plan.stops[(s + plan.stops.length - 1) % plan.stops.length].at;
      const route = routes.get(`${key(from)}>${key(stop.base)}`) ?? [from, stop.base];
      const end = route[route.length - 1];
      const path =
        Math.hypot(end.x - stop.at.x, end.z - stop.at.z) > 0.05 ? [...route, stop.at] : route;
      const length = path.reduce(
        (sum, pt, i) =>
          i === 0 ? 0 : sum + Math.hypot(pt.x - path[i - 1].x, pt.z - path[i - 1].z),
        0,
      );
      const arrive = clock + length / TOWN_PACE;
      legs.push({ path, start: clock, arrive, leave: arrive + stop.wait, indoors: stop.indoors });
      clock = arrive + stop.wait;
    });
    return { kind: plan.kind, legs, period: clock, offset: (p * 5.3) % Math.max(1, clock) };
  });
}

/** How long going in or coming out of a door takes, seconds. */
const DOORWAY = 0.5;

/** Where a Sproutling is on its round, `time` seconds after the grounds opened. */
export function whereabouts(round: Round, time: number): Whereabouts {
  const t = (((time + round.offset) % round.period) + round.period) % round.period;
  const leg = round.legs.find((l) => t < l.leave) ?? round.legs[round.legs.length - 1];
  const { path } = leg;
  if (t < leg.arrive) {
    // Walking: along the path, corner to corner.
    let left = (t - leg.start) * TOWN_PACE;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (left <= len || i === path.length - 1) {
        const f = len > 0 ? Math.min(1, left / len) : 1;
        // Out of the last door it went into, fading in.
        const prev =
          round.legs[(round.legs.indexOf(leg) + round.legs.length - 1) % round.legs.length];
        const shown = prev.indoors ? Math.min(1, (t - leg.start) / DOORWAY) : 1;
        return {
          x: a.x + (b.x - a.x) * f,
          z: a.z + (b.z - a.z) * f,
          facing: Math.atan2(b.x - a.x, b.z - a.z),
          shown,
          walking: true,
        };
      }
      left -= len;
    }
  }
  const end = path[path.length - 1];
  const before = path[path.length - 2] ?? end;
  return {
    x: end.x,
    z: end.z,
    facing: leg.indoors ? Math.PI : Math.atan2(end.x - before.x, end.z - before.z),
    shown: leg.indoors ? Math.max(0, 1 - (t - leg.arrive) / DOORWAY) : 1,
    walking: false,
  };
}
