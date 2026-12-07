import type { Box, Point } from '../navigation/NavGrid';
import { defineLevel } from '../world/level';
import type { LevelDefinition, LevelSpec, PropSpawn, Wall } from '../world/levelTypes';
import {
  allPartsHome,
  plannedBuildings,
  plotKeyOf,
  sectionCompletion,
  sectionOpen,
  type CampaignState,
} from '../campaign/campaign';
import { BUILDINGS, cannotBuild, levelOf, type BuildingId } from '../campaign/homeBase';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import { SPROUT_KINDS } from '../workers/sprouts';

/**
 * The home base as a place to walk round: the grounds by the lake where the expedition's ship is
 * moored, with the Great Clock's tower in the middle, the Kiln before it, and plots round about
 * for every building. Plain data and pure functions; drawn by HubWorld.tsx, played by
 * HubScreen.tsx.
 *
 *   north: the lake, the pier and the ship
 *   middle: the Warden's cottage, the Clock tower, the vault; the Kiln and the notice board
 *   west: Sprout Row (bunks, beds, gardens)       east: the Yards and the Trading Post
 *   south-west: the Hall Terrace (kind halls)    south-east: Thorn Glen (the Thornling Kiln)
 *   south: the Banner Green, a banner for each section
 *
 * Every door faces south, toward the camera, so a building's front is always in view.
 */

export const HUB_WIDTH = 140;
export const HUB_DEPTH = 110;

/** Where a building stands: its middle, its footprint, and the district it is in. */
export interface Plot extends Box {
  area: AreaId;
}

export type AreaId = 'green' | 'row' | 'yards' | 'terrace' | 'glen';

/** Districts behind a barrier until the story has come far enough. */
export interface AreaGate {
  /** What stands in the way until it opens: rubble, bramble. */
  look: 'rubble' | 'bramble';
  box: Box;
  /** Clock parts home before it is cleared. */
  parts: number;
}

export const AREA_GATES: Partial<Record<AreaId, AreaGate>> = {
  terrace: { look: 'rubble', box: { x: -41, z: 22, w: 6, d: 2 }, parts: 4 },
  glen: { look: 'bramble', box: { x: 39, z: 24, w: 6, d: 2 }, parts: 10 },
};

export const PLOTS: Record<BuildingId, Plot> = {
  bunkhouse: { x: -46, z: -26, w: 11, d: 7, area: 'row' },
  nursery: { x: -48, z: -8, w: 10, d: 7, area: 'row' },
  nectarGarden: { x: -48, z: 10, w: 10, d: 7, area: 'row' },
  restWard: { x: -28, z: -6, w: 9, d: 6, area: 'row' },
  tradingPost: { x: 18, z: 6, w: 9, d: 7, area: 'green' },
  shipHold: { x: 28, z: -37, w: 8, d: 5, area: 'green' },
  drillYard: { x: 46, z: -22, w: 11, d: 7, area: 'yards' },
  sparringRing: { x: 48, z: -4, w: 10, d: 7, area: 'yards' },
  carryYard: { x: 48, z: 14, w: 10, d: 7, area: 'yards' },
  emberHall: { x: -56, z: 30, w: 9, d: 7, area: 'terrace' },
  dewHall: { x: -28, z: 30, w: 9, d: 7, area: 'terrace' },
  stoneHall: { x: -58, z: 42, w: 9, d: 7, area: 'terrace' },
  sparkHall: { x: -42, z: 42, w: 9, d: 7, area: 'terrace' },
  thornHall: { x: -26, z: 42, w: 9, d: 7, area: 'terrace' },
  thornKiln: { x: 44, z: 38, w: 8, d: 8, area: 'glen' },
};

/** Where a building stands today: its own plot, or the one the Warden moved it to. */
export function plotFor(state: Pick<CampaignState, 'layout'>, id: BuildingId): Plot {
  return PLOTS[plotKeyOf(state, id)];
}

/** Buildings that can trade places with this one: both on open ground. */
export function movableWith(state: CampaignState, id: BuildingId): BuildingId[] {
  if (!areaOpen(state, plotFor(state, id).area)) return [];
  return (Object.keys(PLOTS) as BuildingId[]).filter(
    (other) => other !== id && areaOpen(state, plotFor(state, other).area),
  );
}

/** The fixed places on the grounds. */
export const LANDMARKS = {
  clock: { x: 0, z: -24, w: 9, d: 9 },
  vault: { x: 20, z: -26, w: 9, d: 7 },
  cottage: { x: -22, z: -26, w: 8, d: 7 },
  garden: { x: -32, z: -26, w: 7, d: 4 },
  kiln: { x: 0, z: -2, w: 3.4, d: 3.4 },
  board: { x: -11, z: 4, w: 3, d: 1 },
  ship: { x: 9.5, z: -49, w: 7, d: 13 },
  pier: { x: 0, z: -45.5, w: 6, d: 9 },
} as const satisfies Record<string, Box>;

/** The plaza round the Kiln: paved, with benches and planters, where everyone crosses. */
export const PLAZA = { x: 0, z: -2, r: 10 } as const;

/** The rest of the town, that nobody goes into: the townsfolk's houses, stalls, a well. */
export type TownKind = 'house' | 'stall' | 'well' | 'bench' | 'planter' | 'garden' | 'laundry';
export interface TownPiece extends Box {
  kind: TownKind;
  /** Turned to face along x instead of south. */
  turn?: number;
  colour?: string;
  solid: boolean;
}
const piece = (
  kind: TownKind,
  x: number,
  z: number,
  w: number,
  d: number,
  extra: Partial<TownPiece> = {},
): TownPiece => ({ kind, x, z, w, d, solid: kind !== 'garden' && kind !== 'laundry', ...extra });
const ROUND = [0.25, 0.75, 1.25, 1.75].map((f) => f * Math.PI);
export const TOWN: readonly TownPiece[] = [
  ...ROUND.map((a) =>
    // Drawn turned on the diagonal: solid only through the middle, so nobody snags on a corner.
    piece('bench', PLAZA.x + Math.sin(a) * 8.3, PLAZA.z + Math.cos(a) * 8.3, 1.1, 1.1, {
      turn: a,
    }),
  ),
  ...ROUND.map((a) =>
    piece('planter', PLAZA.x + Math.sin(a) * 6, PLAZA.z + Math.cos(a) * 6, 1.2, 1.2),
  ),
  piece('stall', -12, -9, 3.2, 2.2, { colour: '#3f8a46' }),
  piece('stall', 12, -9, 3.2, 2.2, { colour: '#c86a3a' }),
  piece('well', -16, 7, 1.8, 1.8),
  piece('house', -12, -33, 4.6, 4, { colour: '#e8d0b0' }),
  piece('house', 10, -32, 4.6, 4, { colour: '#d8e0c8' }),
  piece('house', 24, 18.5, 4.6, 4, { colour: '#f0d8c8' }),
  piece('house', -26, 17.6, 4.6, 4, { colour: '#dcd4e8' }),
  piece('house', -8, 26, 4.6, 4, { colour: '#f0e0b8' }),
  piece('house', 8, 26, 4.6, 4, { colour: '#e0e8f0' }),
  piece('garden', -8, 21.2, 4, 2),
  piece('garden', 8, 21.2, 4, 2),
  piece('garden', 24, 22.2, 3.4, 1.6),
  piece('laundry', -12, -28.6, 4, 0.4),
  piece('laundry', -26, 21.8, 4, 0.4),
];

/** Where the Warden appears: by the Kiln on a new visit, on the pier coming home from a day. */
export const HUB_START: Point = { x: 0, z: 8 };
export const HUB_ARRIVAL: Point = { x: 0, z: -38 };

/** Half the width kept clear down the middle of the Banner Green, where the south path runs. */
const GREEN_AISLE = 3;
/** How far apart the banners stand, and the size of a pole's footing, solid to the Warden. */
const BANNER_SPACING = 6;
const BANNER_FOOT = 0.4;

/**
 * The Banner Green: one banner for each section, raised when it is finished. They stand in a row
 * either side of the south path, in the sections' order from west to east, so none is planted in
 * the path itself (a pole there stopped the Warden dead on what looked like open path).
 */
export const BANNERS: readonly Point[] = CAMPAIGN_SECTIONS.map((_, i, all) => {
  const west = Math.ceil(all.length / 2);
  const x =
    i < west
      ? -GREEN_AISLE - (west - 1 - i) * BANNER_SPACING
      : GREEN_AISLE + (i - west) * BANNER_SPACING;
  return { x, z: 32 };
});

/** The people who live at the base, and where they stand. */
export type ResidentId = 'tindle' | 'ashwick' | 'sprocket';
export const RESIDENTS: Record<ResidentId, Point & { colour: string }> = {
  tindle: { x: 7, z: -16, colour: '#c98a3a' },
  ashwick: { x: -6, z: -38, colour: '#6a7a8a' },
  sprocket: { x: 34, z: 4, colour: '#d0b040' },
};

const WATER: Box[] = [
  // The lake along the north, but for the pier.
  { x: -36.5, z: -48.5, w: 67, d: 13 },
  { x: 36.5, z: -48.5, w: 67, d: 13 },
  { x: 0, z: -52.5, w: 6, d: 5 },
];
const POND: Box = { x: 0, z: 46, w: 12, d: 6 };

const hedge = (
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  look: Wall['look'] = 'hedge',
): Wall => ({
  x: (x0 + x1) / 2,
  z: (z0 + z1) / 2,
  w: Math.abs(x1 - x0),
  d: Math.abs(z1 - z0),
  look,
});

const WALLS: Wall[] = [
  // The grounds' own hedges round the edge.
  hedge(-70, -42, -68, 55),
  hedge(68, -42, 70, 55),
  hedge(-70, 53, 70, 55),
  // The Hall Terrace's old wall, with its gateway.
  hedge(-68, 21, -44, 23, 'ruin'),
  hedge(-38, 21, -16, 23, 'ruin'),
  hedge(-17, 21, -15, 53, 'ruin'),
  // Thorn Glen's bramble hedge, with its gap.
  hedge(16, 23, 36, 25),
  hedge(42, 23, 68, 25),
  hedge(15, 23, 17, 53),
];

const PROPS: PropSpawn[] = [
  { kind: 'watering-can', x: -36, z: 12, scale: 0.3, turn: 0.6 },
  { kind: 'flowerpot', x: -58, z: -14, scale: 0.4 },
  { kind: 'flowerpot', x: -60, z: 2, scale: 0.3 },
  { kind: 'spool', x: 36, z: -30, scale: 0.4, turn: 1 },
  { kind: 'trowel', x: 58, z: 6, scale: 0.4, turn: -0.4 },
  { kind: 'teacup', x: 26, z: 30, scale: 0.3 },
  { kind: 'book-stack', x: -14, z: -14, scale: 0.4, turn: 0.3 },
  { kind: 'candle', x: -6, z: -30, scale: 0.3 },
  { kind: 'candle', x: 6, z: -30, scale: 0.3 },
  { kind: 'croquet-hoop', x: -20, z: 16, scale: 0.4 },
  { kind: 'acorn-cap', x: 24, z: 40, scale: 0.4 },
  { kind: 'conker', x: 58, z: 46, scale: 0.4 },
  { kind: 'lily-pad', x: -3, z: 46, scale: 0.3 },
  { kind: 'lily-pad', x: 3, z: 45, scale: 0.2 },
  { kind: 'pocket-watch', x: 12, z: -14, scale: 0.2, turn: 0.4 },
  { kind: 'thimble', x: -30, z: 38, scale: 0.4 },
  { kind: 'button', x: 30, z: 18, scale: 0.4 },
];

const SPEC: LevelSpec = {
  id: 'home-base',
  stage: 0,
  name: 'The Home Base',
  theme: 'meadow',
  brief: 'The expedition’s home: the grounds by the lake where the ship is moored.',
  width: HUB_WIDTH,
  depth: HUB_DEPTH,
  dayLength: 0,
  platinumTime: 0,
  seed: 77,
  startingWorkers: 0,
  captain: HUB_START,
  kiln: { x: LANDMARKS.kiln.x, z: LANDMARKS.kiln.z },
  obstacles: WALLS,
  water: [...WATER, POND],
  treasures: [],
  pods: [],
  enemies: [],
  props: PROPS,
  wallLook: 'hedge',
};

/** The grounds as a level: the ground, hedges, water and props. Buildings are drawn on top. */
export const HUB_LEVEL: LevelDefinition = defineLevel(SPEC);

/** Whether a district is open yet. */
export function areaOpen(state: CampaignState, area: AreaId): boolean {
  const gate = AREA_GATES[area];
  return !gate || allPartsHome(state) >= gate.parts;
}

/**
 * Everything solid on the grounds today: hedges, water, buildings and landmarks, the ship, and
 * the barriers of districts not yet open. The pier stays open.
 */
export function hubSolids(state: CampaignState): Box[] {
  const closed = (Object.entries(AREA_GATES) as [AreaId, AreaGate][])
    .filter(([area]) => !areaOpen(state, area))
    .map(([, gate]) => gate.box);
  return [...staticSolids(), ...closed];
}

/** Everything solid on the grounds that never changes. */
export function staticSolids(): Box[] {
  const { kiln, clock, vault, cottage, board, ship, garden } = LANDMARKS;
  return [
    garden,
    ...WALLS,
    ...WATER,
    POND,
    ship,
    kiln,
    clock,
    vault,
    cottage,
    board,
    ...Object.values(PLOTS),
    ...BANNERS.map((b) => ({ x: b.x, z: b.z, w: BANNER_FOOT, d: BANNER_FOOT })),
    ...TOWN.filter((p) => p.solid),
    ...Object.values(RESIDENTS).map((r) => ({ x: r.x, z: r.z, w: 1, d: 1 })),
  ];
}

/** The grounds' paths, as straight runs from point to point: what the decoration keeps clear of. */
export const PATHS: readonly (readonly [Point, Point])[] = [
  [HUB_START, { x: 0, z: -2 }],
  [
    { x: 0, z: -2 },
    { x: 0, z: -41 },
  ],
  [
    { x: -60, z: 14 },
    { x: 60, z: 14 },
  ],
  [
    { x: -50, z: -16 },
    { x: 50, z: -16 },
  ],
  [
    { x: -36, z: -16 },
    { x: -36, z: 14 },
  ],
  [
    { x: 36, z: -16 },
    { x: 36, z: 14 },
  ],
  [
    { x: 0, z: 14 },
    { x: 0, z: 38 },
  ],
  [
    { x: -41, z: 14 },
    { x: -41, z: 50 },
  ],
  [
    { x: 39, z: 14 },
    { x: 39, z: 48 },
  ],
  [
    { x: -60, z: 36 },
    { x: -20, z: 36 },
  ],
  [
    { x: -60, z: 48 },
    { x: -20, z: 48 },
  ],
];

/** How a building's plot looks today. */
export type PlotStage =
  /** Not built and not to be had yet: run-down, overgrown. */
  | 'ruin'
  /** Not built, and could be (or only wants coins): a cleared lot with stakes and a sign. */
  | 'lot'
  /** Paid for and being built while the Warden is out: scaffolding. */
  | 'site'
  /** Standing. */
  | 'built';

export interface PlotLook {
  stage: PlotStage;
  /** The level standing now (0 for a ruin, lot or first build). */
  level: number;
  /** For a site: the level it will be. */
  next?: number;
}

/** How a building's plot looks, from what is built, paid for and possible. */
export function plotLook(state: CampaignState, id: BuildingId): PlotLook {
  const level = levelOf(state.buildings, id);
  const site = state.sites[id] ?? 0;
  if (site > level) return { stage: 'site', level, next: site };
  if (level > 0) return { stage: 'built', level };
  const standing = {
    money: Number.MAX_SAFE_INTEGER,
    buildings: state.buildings,
    partsHome: allPartsHome(state),
    kinds: new Set(SPROUT_KINDS.filter((kind) => state.stock[kind] > 0)),
  };
  // With coins no object, can it be had? Then it is a cleared lot waiting; else a ruin.
  return { stage: cannotBuild(standing, id) === null ? 'lot' : 'ruin', level: 0 };
}

/** Something on the grounds to walk up to and use. */
export type HubSpot =
  | { kind: 'building'; id: BuildingId }
  | { kind: 'clock' }
  | { kind: 'vault' }
  | { kind: 'cottage' }
  | { kind: 'kiln' }
  | { kind: 'board' }
  | { kind: 'garden' }
  | { kind: 'ship' }
  | { kind: 'resident'; id: ResidentId };

export interface HubTarget {
  spot: HubSpot;
  /** Where the Warden stands to use it: before the door. */
  at: Point;
  /** A name for the prompt. */
  name: string;
}

const door = (box: Box): Point => ({ x: box.x, z: box.z + box.d / 2 + 1.4 });

/** Everything that can be used today, with where to stand. */
export function hubTargets(state: CampaignState): HubTarget[] {
  const buildings = (Object.keys(PLOTS) as BuildingId[])
    .filter((id) => areaOpen(state, plotFor(state, id).area))
    .map((id) => ({
      spot: { kind: 'building', id } as const,
      at: door(plotFor(state, id)),
      name: BUILDINGS[id].name,
    }));
  const { clock, vault, cottage, kiln, board, garden } = LANDMARKS;
  return [
    { spot: { kind: 'ship' }, at: { x: 1.5, z: -46 }, name: 'The ship' },
    { spot: { kind: 'clock' }, at: door(clock), name: 'The Great Clock' },
    { spot: { kind: 'vault' }, at: door(vault), name: 'The vault' },
    { spot: { kind: 'cottage' }, at: door(cottage), name: 'Your cottage' },
    { spot: { kind: 'kiln' }, at: door(kiln), name: 'The Kiln' },
    { spot: { kind: 'board' }, at: door(board), name: 'The notice board' },
    { spot: { kind: 'garden' }, at: door(garden), name: 'The pod garden' },
    ...(Object.keys(RESIDENTS) as ResidentId[]).map((id) => ({
      spot: { kind: 'resident', id } as const,
      at: { x: RESIDENTS[id].x, z: RESIDENTS[id].z + 1.6 },
      name: id[0].toUpperCase() + id.slice(1),
    })),
    ...buildings,
  ];
}

/** How close the Warden must be to use something. */
export const REACH = 2.6;

/** The nearest thing within reach of a point, if any. */
export function targetNear(targets: readonly HubTarget[], x: number, z: number): HubTarget | null {
  let best: HubTarget | null = null;
  let bestDist = REACH;
  for (const target of targets) {
    const d = Math.hypot(target.at.x - x, target.at.z - z);
    if (d < bestDist) {
      best = target;
      bestDist = d;
    }
  }
  return best;
}

/** A banner for each section: raised when finished, furled while open, absent while locked. */
export function bannerStates(state: CampaignState): ('raised' | 'furled' | 'locked')[] {
  return CAMPAIGN_SECTIONS.map((section) =>
    !sectionOpen(state, section)
      ? 'locked'
      : sectionCompletion(state, section.id) >= 1 ||
          (section.parts.length > 0 && partsAllHome(state, section.id))
        ? 'raised'
        : 'furled',
  );
}

function partsAllHome(state: CampaignState, id: string): boolean {
  const section = CAMPAIGN_SECTIONS.find((s) => s.id === id);
  if (!section) return false;
  const parts = id === state.section ? state.parts : (state.others[id]?.parts ?? {});
  return section.parts.every((part) => parts[part] !== undefined);
}

/** Buildings once the sites paid for are finished: what will stand when the Warden is back. */
export const plannedLevel = (state: CampaignState, id: BuildingId) =>
  levelOf(plannedBuildings(state), id);
