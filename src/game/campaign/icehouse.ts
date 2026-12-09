import { cornerLedge } from '../world/course';
import type { TerrainFeature } from '../world/terrain';
import type { LevelSpec } from '../world/levelTypes';

/**
 * The Ice House grounds (C6): the Academy's winter garden, the sixth section, snowbound since the
 * Clock stopped. Like the Wilds it holds no part of the Clock, only finds, and it opens late.
 * Its own rule is the ice: frozen crossings over the canal and the ponds stand from the start of
 * every day, and bear only so much carried weight before they crack into open water. Overnight
 * they freeze again.
 *
 * - **The Lodge** (south-west): the Kiln, by the gardeners' lodge.
 * - **The Skating Pond** (west): a broad pond with an ice causeway straight across it, the quick
 *   way north, and the long way round its shore.
 * - **The Frozen Canal** (the middle): a deep canal running north and south, crossed by two ice
 *   sheets and one bridge site, and walked round at either end.
 * - **The Ice House** (north-east): the old brick ice store on its mound, its door sealed with
 *   ice a Stoneling must break.
 * - **The Curling Pond** (east): where the Icebuck keeps its ground, with a sheet of ice to lure
 *   it onto.
 * - **The Holly Walk** (north-west) and **the Snowfield** (south-east): hedges, drifts and
 *   things buried under the snow.
 */

export const ICEHOUSE_WIDTH = 240;
export const ICEHOUSE_DEPTH = 200;

/** The ice store's roof, up in the north-east corner: a Sparkling's throw. */
const ICEHOUSE_LEDGE = cornerLedge(ICEHOUSE_WIDTH, ICEHOUSE_DEPTH, 'NE');

/** The canal: a deep bed running north and south, open at both ends. */
const CANAL_X = 20;
/** The ice sheets' strength in weight-seconds: a few hauls across, then they go. */
const CANAL_ICE = 60;
const POND_ICE = 90;
const CURLING_ICE = 40;

const TERRAIN: TerrainFeature[] = [
  // The Frozen Canal, and a raised sill at each crossing so the ice (or the bridge) has a bed.
  {
    type: 'valley',
    path: [
      { x: CANAL_X, z: -70 },
      { x: CANAL_X, z: 70 },
    ],
    width: 8,
    depth: 1.5,
    edge: 2.5,
  },
  { type: 'flat', x: CANAL_X, z: -35, w: 8, d: 8, height: -0.26 },
  { type: 'flat', x: CANAL_X, z: 0, w: 8, d: 8, height: -0.26 },
  { type: 'flat', x: CANAL_X, z: 35, w: 8, d: 8, height: -0.26 },
  // The Skating Pond, with the causeway's sill straight across it east to west.
  { type: 'basin', x: -45, z: 10, radius: 24, depth: 2, edge: 9 },
  { type: 'flat', x: -45, z: 10, w: 46, d: 6, height: -0.26 },
  // The Curling Pond, smaller, with a sill across it north to south.
  { type: 'basin', x: 80, z: 45, radius: 14, depth: 1.8, edge: 6 },
  { type: 'flat', x: 80, z: 45, w: 6, d: 26, height: -0.26 },
  // The Ice House mound, and the sledging hill in the Snowfield.
  { type: 'hill', x: 70, z: -60, radius: 18, height: 1.6 },
  { type: 'hill', x: 90, z: 85, radius: 12, height: 2.2 },
];

/** The Ice House: brick walls round the store, its door on the south. */
const ICE_HOUSE = [
  { x: 70, z: -70, w: 18, d: 2 },
  { x: 61, z: -61, w: 2, d: 16 },
  { x: 79, z: -61, w: 2, d: 16 },
  { x: 64, z: -52, w: 8, d: 2 },
  { x: 76, z: -52, w: 8, d: 2 },
];

/** The Holly Walk: rows of holly with gaps staggered between them. */
const HOLLY = [
  { x: -90, z: -50, w: 30, d: 2 },
  { x: -50, z: -50, w: 30, d: 2 },
  { x: -70, z: -70, w: 40, d: 2 },
  { x: -25, z: -70, w: 30, d: 2 },
  { x: -105, z: -82, w: 2, d: 22 },
].map((wall) => ({ ...wall, look: 'hedge' as const }));

export const ICEHOUSE_GROUNDS: LevelSpec = {
  id: 'campaign-icehouse',
  stage: 0,
  name: 'The Ice House Grounds',
  brief: 'The winter garden, snowbound. No Clock here: finds, and ice that will not hold for long.',
  theme: 'winter',
  wallLook: 'ruin',
  props: [
    { kind: 'teacup', x: -110, z: 40, scale: 1.6, turn: 0.4 },
    { kind: 'flowerpot', x: 105, z: -90, scale: 1.8 },
  ],
  width: ICEHOUSE_WIDTH,
  depth: ICEHOUSE_DEPTH,
  dayLength: 540,
  platinumTime: 540,
  seed: 9601,
  startingWorkers: 10,
  captain: { x: -91, z: 77 },
  kiln: { x: -95, z: 75 },
  obstacles: [
    ...ICEHOUSE_LEDGE.walls,
    // The secret glade's wall, in the south-east corner.
    { x: 108, z: 95, w: 2, d: 10 },
    ...ICE_HOUSE,
    ...HOLLY,
    // The gardeners' lodge, by the Kiln.
    { x: -108, z: 58, w: 10, d: 8 },
    // Snow-laden yews in the Snowfield, and along the canal.
    { x: 50, z: 70, w: 4, d: 4 },
    { x: 60, z: 90, w: 4, d: 4 },
    { x: 110, z: 60, w: 4, d: 4 },
    { x: 40, z: -20, w: 4, d: 4 },
    { x: 0, z: -30, w: 4, d: 4 },
    // The skating hut on the pond's north shore.
    { x: -45, z: -24, w: 8, d: 5 },
  ],
  plateaus: [...ICEHOUSE_LEDGE.plateaus],
  ramps: [...ICEHOUSE_LEDGE.ramps],
  ledges: [...ICEHOUSE_LEDGE.ledges],
  gates: [
    // A snowed-in stretch of wall, cracked: the way into the secret glade.
    { x: 114, z: 89, w: 12, d: 2, hp: 140, style: 'hidden' },
    // The Ice House door, sealed with ice: a Stoneling's work.
    { x: 70, z: -52, w: 4, d: 2, hp: 200, style: 'crystal' },
    // A drift of brambles across the Holly Walk's way in.
    { x: -70, z: -50, w: 10, d: 2, hp: 160 },
  ],
  water: [],
  terrain: TERRAIN,
  lakes: [
    { x: CANAL_X, z: 0, w: 14, d: 152, surface: -0.2 },
    { x: -45, z: 10, w: 50, d: 50, surface: -0.2 },
    { x: 80, z: 45, w: 30, d: 30, surface: -0.2 },
  ],
  bridges: [
    { x: CANAL_X, z: -35, w: 6, d: 8, bank: { x: CANAL_X - 6, z: -35 }, needs: 3, ice: CANAL_ICE },
    { x: CANAL_X, z: 0, w: 6, d: 8, bank: { x: CANAL_X - 6, z: 0 }, needs: 3 },
    { x: CANAL_X, z: 35, w: 6, d: 8, bank: { x: CANAL_X - 6, z: 35 }, needs: 3, ice: CANAL_ICE },
    { x: -45, z: 10, w: 40, d: 6, bank: { x: -70, z: 10 }, needs: 4, ice: POND_ICE },
    { x: 80, z: 45, w: 6, d: 22, bank: { x: 80, z: 60 }, needs: 3, ice: CURLING_ICE },
  ],
  logs: [
    { x: -20, z: 60 },
    { x: -10, z: 30 },
    { x: -8, z: -10 },
  ],
  beacons: [
    { x: -40, z: -40 },
    { x: 50, z: 0 },
    { x: 100, z: -30 },
    { x: 60, z: 80 },
  ],
  blooms: [
    { x: -70, z: 60, weight: 2, at: 60, lifetime: 80 },
    { x: 60, z: 20, weight: 3, at: 200, lifetime: 80 },
    { x: -20, z: -85, weight: 2, at: 320, lifetime: 80 },
  ],
  berries: [
    { x: -80, z: 90, kind: 'ember' },
    { x: 100, z: 10, kind: 'still' },
  ],
  dewdrops: [
    { x: -76, z: 30 },
    { x: 40, z: 60 },
    { x: 100, z: -70 },
  ],
  saps: [
    { x: -60, z: 85 },
    { x: 45, z: -40 },
  ],
  treasures: [
    // Up on the corner ledge: a Sparkling's throw away.
    { id: 'ledge-icehouse', x: ICEHOUSE_LEDGE.top.x, z: ICEHOUSE_LEDGE.top.z, weight: 3 },
    // The secret, in the glade behind the cracked wall.
    { id: 'secret-icehouse', x: 114, z: 95, weight: 2 },
    // The Lodge.
    { id: 'relic-1', x: -110, z: 85, weight: 1 },
    { id: 'relic-2', x: -75, z: 50, weight: 2 },
    { id: 'relic-3', x: -100, z: 30, weight: 2 },
    // The Skating Pond: one out on the causeway, the rest round the shore.
    { id: 'relic-4', x: -45, z: 10, weight: 3 },
    { id: 'relic-5', x: -15, z: 0, weight: 2 },
    { id: 'relic-6', x: -45, z: 42, weight: 2, variant: 'dewglass' },
    { id: 'relic-7', x: -78, z: 0, weight: 3 },
    { id: 'relic-8', x: -45, z: -18, weight: 2 },
    // The Holly Walk, and what lies buried there.
    { id: 'relic-9', x: -90, z: -60, weight: 2 },
    { id: 'relic-10', x: -50, z: -60, weight: 3 },
    { id: 'relic-11', x: -110, z: -90, weight: 2 },
    { id: 'buried-1', x: -70, z: -85, weight: 3, buried: true },
    { id: 'relic-12', x: -20, z: -88, weight: 2 },
    // Over the Frozen Canal.
    { id: 'relic-13', x: 32, z: -50, weight: 2 },
    { id: 'relic-14', x: 34, z: 10, weight: 3 },
    { id: 'relic-15', x: 30, z: 55, weight: 2 },
    { id: 'relic-16', x: 5, z: 80, weight: 2 },
    { id: 'relic-17', x: 5, z: -80, weight: 3 },
    // The Ice House: inside the store, and on its mound.
    { id: 'relic-18', x: 66, z: -64, weight: 3 },
    { id: 'relic-19', x: 74, z: -64, weight: 4, variant: 'lodestone' },
    { id: 'relic-20', x: 70, z: -58, weight: 2 },
    { id: 'relic-21', x: 90, z: -55, weight: 2 },
    { id: 'relic-22', x: 50, z: -80, weight: 2 },
    // The Curling Pond and the Icebuck's ground.
    { id: 'relic-23', x: 80, z: 34, weight: 3 },
    { id: 'relic-24', x: 105, z: 40, weight: 2 },
    { id: 'relic-25', x: 60, z: 40, weight: 2 },
    { id: 'buried-2', x: 105, z: 20, weight: 2, buried: true },
    // The Snowfield and the sledging hill.
    { id: 'relic-26', x: 90, z: 85, weight: 3 },
    { id: 'relic-27', x: 40, z: 88, weight: 2 },
    { id: 'relic-28', x: 100, z: 96, weight: 2 },
    { id: 'buried-3', x: 70, z: 70, weight: 3, buried: true },
    // The far north-east, past the Ice House.
    { id: 'relic-29', x: 92, z: -90, weight: 2 },
    { id: 'relic-30', x: 105, z: -10, weight: 3 },
  ],
  pods: [
    { x: -100, z: 65 },
    { x: -85, z: 92 },
    { x: -70, z: 75, kind: 'dew' },
    { x: -110, z: 10, kind: 'stone' },
    { x: -80, z: -30, kind: 'spark' },
    { x: -10, z: 50 },
    { x: 40, z: -5, kind: 'stone' },
    { x: 55, z: 60, kind: 'dew' },
    { x: 95, z: -40, kind: 'spark' },
    { x: 100, z: 70 },
    { x: -30, z: -80, kind: 'thorn' },
  ],
  enemies: [
    // The Lodge: gentle.
    { x: -80, z: 40, kind: 'grazer' },
    { x: -110, z: 45, kind: 'mound', reveals: 'pod' },
    // The Skating Pond's shore.
    { x: -20, z: 25, kind: 'hedgehog' },
    { x: -75, z: -12, kind: 'shellback' },
    { x: -15, z: -20, kind: 'snatcher' },
    // The Holly Walk.
    { x: -90, z: -65, kind: 'mimic' },
    { x: -40, z: -85, kind: 'skitter' },
    { x: -37, z: -83, kind: 'skitter' },
    { x: -42, z: -82, kind: 'skitter' },
    { x: -70, z: -88, kind: 'mound', drop: 2 },
    // Along the canal.
    { x: 35, z: -30, kind: 'mossback' },
    { x: 35, z: 30, kind: 'ramhorn' },
    { x: 5, z: 65, kind: 'hedgehog' },
    // The Ice House.
    { x: 70, z: -40, kind: 'spitter' },
    { x: 95, z: -75, kind: 'shellback' },
    // The Curling Pond, and its keeper.
    { x: 95, z: 40, kind: 'icebuck', drop: 6, gear: 'hobnails' },
    { x: 60, z: 25, kind: 'grazer' },
    // The Snowfield.
    { x: 80, z: 90, kind: 'prowler' },
    { x: 105, z: 80, kind: 'grazer' },
    { x: 30, z: 75, kind: 'lugbeetle' },
    { x: 105, z: 0, kind: 'moth' },
  ],
};
