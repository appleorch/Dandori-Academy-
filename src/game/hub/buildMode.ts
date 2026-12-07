import type { CampaignState } from '../campaign/campaign';
import type { BuildingId } from '../campaign/homeBase';
import { NavGrid, type Box, type Point } from '../navigation/NavGrid';
import {
  AREA_GATES,
  areaOpen,
  DISTRICT_GROUND,
  fixedSolids,
  HUB_DEPTH,
  HUB_START,
  HUB_WIDTH,
  hubTargets,
  LANDMARKS,
  PLAZA,
  PLOTS,
  plotFor,
  plotLook,
  type AreaId,
} from './layout';
import {
  doorSpot,
  footprint,
  placeProblem,
  type Ground,
  type PlaceProblem,
  type Placement,
} from './placement';

/**
 * Build mode at the home base (I2, I2a): which buildings can be picked up, the ground they can
 * be set down on, and whether everything can still be walked to once one is.
 */

/** Each building's picture on its card: one glance, no words. */
export const BUILDING_ICON: Record<BuildingId, string> = {
  bunkhouse: '🛏️',
  nursery: '🌱',
  restWard: '🕯️',
  nectarGarden: '🌼',
  drillYard: '🎯',
  sparringRing: '🥊',
  carryYard: '📦',
  emberHall: '🔥',
  dewHall: '💧',
  stoneHall: '🪨',
  sparkHall: '⚡',
  thornHall: '🌿',
  thornKiln: '🏺',
  tradingPost: '🛒',
  shipHold: '⚓',
};

export type CardKind = 'ruin' | 'blueprint' | 'site' | 'built';

/** A blueprint: not built yet, and could be, so setting it down builds it. */
export function buildable(state: CampaignState, id: BuildingId): boolean {
  return plotLook(state, id).stage === 'lot';
}

/** The buildings on open ground, for build mode's tray, built ones first. */
export function trayBuildings(state: CampaignState): { id: BuildingId; kind: CardKind }[] {
  const order: Record<CardKind, number> = { built: 0, site: 1, blueprint: 2, ruin: 3 };
  return (Object.keys(PLOTS) as BuildingId[])
    .filter((id) => areaOpen(state, plotFor(state, id).area))
    .map((id) => {
      const stage = plotLook(state, id).stage;
      const kind: CardKind = stage === 'lot' ? 'blueprint' : stage;
      return { id, kind };
    })
    .sort((a, b) => order[a.kind] - order[b.kind]);
}

/** Ground nothing may be built on: closed districts, the plaza and the pier. */
export function keptClear(state: CampaignState): Box[] {
  const closed = (Object.keys(AREA_GATES) as AreaId[])
    .filter((area) => !areaOpen(state, area))
    .flatMap((area) => {
      const box = DISTRICT_GROUND[area];
      return box ? [box] : [];
    });
  const plaza = { x: PLAZA.x, z: PLAZA.z, w: PLAZA.r * 2, d: PLAZA.r * 2 };
  return [...closed, plaza, LANDMARKS.pier];
}

/** The ground as it is for setting one building down: everything else where it stands. */
export function groundFor(state: CampaignState, id: BuildingId): Ground {
  return {
    solids: fixedSolids(),
    buildings: (Object.keys(PLOTS) as BuildingId[])
      .filter((other) => other !== id)
      .map((other) => plotFor(state, other)),
    closed: keptClear(state),
  };
}

/** Every cell reachable on foot from a point (a flood over the walking grid). */
export function reachable(nav: NavGrid, from: Point): Uint8Array {
  const seen = new Uint8Array(nav.cols * nav.rows);
  const start = nav.nearestWalkable(from.x, from.z);
  const first = nav.cellIndexAt(start.x, start.z);
  const queue = [first];
  seen[first] = 1;
  const steps = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (queue.length > 0) {
    const cell = queue.pop() as number;
    const cx = cell % nav.cols;
    const cz = Math.floor(cell / nav.cols);
    for (const [dx, dz] of steps) {
      if (!nav.canStep(cx, cz, dx, dz)) continue;
      const next = (cz + dz) * nav.cols + cx + dx;
      if (seen[next]) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  return seen;
}

/**
 * Whether, with this building set down here, every door on the grounds can still be walked to
 * from the plaza: a building must never wall anything off.
 */
export function keepsEverythingReachable(
  state: CampaignState,
  id: BuildingId,
  at: Placement,
): boolean {
  const ground = groundFor(state, id);
  const box = footprint(PLOTS[id], at);
  const closedGates = (Object.keys(AREA_GATES) as AreaId[])
    .filter((area) => !areaOpen(state, area))
    .flatMap((area) => {
      const gate = AREA_GATES[area];
      return gate ? [gate.box] : [];
    });
  const nav = new NavGrid(
    HUB_WIDTH,
    HUB_DEPTH,
    [...ground.solids, ...ground.buildings, box, ...closedGates],
    0.45,
  );
  const seen = reachable(nav, HUB_START);
  const doors: Point[] = [
    doorSpot(box, at.turn),
    ...hubTargets(state)
      .filter((target) => !(target.spot.kind === 'building' && target.spot.id === id))
      .filter((target) => target.spot.kind !== 'resident')
      .map((target) => target.at),
  ];
  return doors.every((door) => {
    const spot = nav.nearestWalkable(door.x, door.z);
    if (Math.hypot(spot.x - door.x, spot.z - door.z) > 1.6) return false;
    return seen[nav.cellIndexAt(spot.x, spot.z)] === 1;
  });
}

/** Why a building cannot go here, or null: it fits, and nothing is walled off. */
export type SetDownProblem = PlaceProblem | 'walls';

export function setDownProblem(
  state: CampaignState,
  id: BuildingId,
  at: Placement,
): SetDownProblem | null {
  const problem = placeProblem(PLOTS[id], at, groundFor(state, id));
  if (problem) return problem;
  return keepsEverythingReachable(state, id, at) ? null : 'walls';
}
