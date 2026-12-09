import { cornerLedge, terrace, terraces } from '../world/course';
import type { TerrainFeature } from '../world/terrain';
import type { LevelSpec } from '../world/levelTypes';

/**
 * The Autumn Wilds (0.54): the old botanic grounds beyond the Academy's back wall, gone wild, the
 * story's fifth section and its only one with no part of the Clock. It is there to be explored:
 * relics, coins and beasts, and the most varied ground in the story. It opens once most of the
 * Clock is home.
 *
 * - **The Gatehouse** (south-west): the landing by the Kiln, across a stream from the rest (a
 *   bridge to build, or the ford upstream).
 * - **The Hedge Maze** (the middle): rings of hedge with their gaps on different sides, a
 *   gazebo and a beacon at its heart, and mimics among the hedges.
 * - **The Ridge** (north-west): high ground over a waterfall pool, climbed by ramps and dropped
 *   off by ledges.
 * - **The Ruined Chapel** (north-east): roofless, its door bramble-grown, pillars in rows, and the
 *   way down into the Crypt.
 * - **The Deer Park** (east): behind the ha-ha, a sunk wall a Sproutling can be thrown over but no
 *   crew can carry across; the park's relics go home the long way round, by its ends. Its keeper
 *   is the Bellwether.
 * - **The Leaf Drifts** (south): leaf piles, medlar trees and a pond.
 */

export const WILDS_WIDTH = 360;
export const WILDS_DEPTH = 300;

const WILDS_LEDGE = cornerLedge(WILDS_WIDTH, WILDS_DEPTH, 'SE');

/**
 * The Ridge, rebuilt on terrain (C4): real cliffs rather than walled boxes. Anyone may step off
 * it (a long fall costs the Warden a heart, so there is a step down at its south-west); only a
 * path on each climbs it, and the Grapple Vine climbs any face. The waterfall pours off its
 * south face into the pool at its foot, and behind the falling water there is a dry alcove.
 */
const RIDGE_TERRAIN: TerrainFeature[] = [
  // The waterfall pool, hard under the cliff, and the alcove cut into the rock behind the falls.
  {
    type: 'valley',
    path: [
      { x: -130, z: -83 },
      { x: -110, z: -83 },
    ],
    width: 14,
    depth: 2,
    edge: 5,
  },
  // The high ridge, a sheer block, and the path up its east face.
  { type: 'mesa', x: -135, z: -110, w: 70, d: 40, height: 4 },
  { type: 'slope', x: -96, z: -116, w: 8, d: 8, from: 0, to: 4, dx: -1, dz: 0 },
  // A step half-way down its south-west corner: two safe drops instead of one long one.
  { type: 'flat', x: -156, z: -87, w: 8, d: 6, height: 2.2 },
  // The alcove behind the falls: a notch in the cliff at the pool's level.
  { type: 'flat', x: -120, z: -92.5, w: 6, d: 5, height: -0.5 },
  // The lower ridge, and its path up from the south.
  { type: 'mesa', x: -75, z: -125, w: 30, d: 30, height: 3 },
  { type: 'slope', x: -76, z: -106, w: 8, d: 8, from: 0, to: 3, dx: 0, dz: -1 },
];

/**
 * The ha-ha (C4), as the old gardeners built it: a ditch along the Deer Park with a sheer wall on
 * the garden's side and a grassy slope on the park's. From the garden you drop in and walk up into
 * the park; from the park there is no climbing out, so the park's finds go home the long way
 * round, by its ends (or a Sproutling is thrown across). The Grapple Vine climbs the wall.
 */
const HA_HA: TerrainFeature[] = [
  { type: 'flat', x: 96, z: 50, w: 6, d: 180, height: -2 },
  { type: 'slope', x: 102, z: 50, w: 6, d: 180, from: -2, to: 0, dx: 1, dz: 0 },
];

/** Crow's Rock on the Leaf Drifts: a sheer stone a Sparkling can be thrown onto, or the Vine climb. */
const CROWS_ROCK: TerrainFeature = { type: 'mesa', x: -100, z: 20, w: 10, d: 10, height: 4 };

/** The hedge maze: an outer ring, an inner ring and a core, their gaps on different sides. */
const MAZE = [
  // The outer ring: in by the west, the south or the east.
  { x: 0, z: -50, w: 100, d: 2 },
  { x: -15, z: 50, w: 70, d: 2 },
  { x: 40, z: 50, w: 20, d: 2 },
  { x: -50, z: -27, w: 2, d: 46 },
  { x: -50, z: 27, w: 2, d: 46 },
  { x: 50, z: -43, w: 2, d: 14 },
  { x: 50, z: 13, w: 2, d: 74 },
  // The inner ring: in by the north or the east.
  { x: -17.5, z: -30, w: 25, d: 2 },
  { x: 17.5, z: -30, w: 25, d: 2 },
  { x: 0, z: 30, w: 60, d: 2 },
  { x: -30, z: 0, w: 2, d: 60 },
  { x: 30, z: -15, w: 2, d: 30 },
  { x: 30, z: 22.5, w: 2, d: 15 },
  // The core: in by the south.
  { x: 0, z: -12, w: 24, d: 2 },
  { x: -8, z: 12, w: 8, d: 2 },
  { x: 8, z: 12, w: 8, d: 2 },
  { x: -12, z: 0, w: 2, d: 24 },
  { x: 12, z: 0, w: 2, d: 24 },
  // Dead ends between the rings.
  { x: -40, z: 10, w: 20, d: 2 },
  { x: 40, z: 30, w: 20, d: 2 },
].map((wall) => ({ ...wall, look: 'hedge' as const }));

export const AUTUMN_WILDS: LevelSpec = {
  id: 'campaign-wilds',
  stage: 0,
  name: 'The Autumn Wilds',
  brief: 'The old botanic grounds beyond the back wall, gone wild. No Clock here: only finds.',
  theme: 'autumn',
  wallLook: 'ruin',
  props: [
    { kind: 'flowerpot', x: -170, z: 60, scale: 2, turn: 0.3 },
    { kind: 'teacup', x: 60, z: 130, scale: 1.8 },
    { kind: 'gear', x: 170, z: -140, scale: 2, turn: 0.7 },
  ],
  width: WILDS_WIDTH,
  depth: WILDS_DEPTH,
  dayLength: 540,
  platinumTime: 540,
  seed: 9401,
  startingWorkers: 10,
  captain: { x: -146, z: 122 },
  kiln: { x: -150, z: 120 },
  descent: { x: 115, z: -112, to: 'campaign-wilds-crypt' },
  obstacles: [
    ...WILDS_LEDGE.walls,
    ...MAZE,
    // The secret glade's wall, in the north-west corner.
    { x: -168, z: -145, w: 2, d: 10 },
    // The gatehouse's two towers.
    { x: -160, z: 90, w: 8, d: 8 },
    { x: -124, z: 90, w: 8, d: 8 },
    // The Ruined Chapel: a door on the south (bramble-grown, below), pillars inside.
    { x: 115, z: -130, w: 70, d: 2 },
    { x: 80, z: -105, w: 2, d: 50 },
    { x: 150, z: -105, w: 2, d: 50 },
    { x: 95, z: -80, w: 30, d: 2 },
    { x: 138, z: -80, w: 24, d: 2 },
    ...[95, 135].flatMap((x) => [
      { x, z: -120, w: 3, d: 3 },
      { x, z: -95, w: 3, d: 3 },
    ]),
    // Medlar trees on the Leaf Drifts, and oaks in the Deer Park.
    ...[-20, 20, 60].flatMap((x) => [
      { x, z: 70, w: 4, d: 4 },
      { x: x + 10, z: 140, w: 4, d: 4 },
    ]),
    { x: 130, z: 20, w: 5, d: 5 },
    { x: 160, z: 60, w: 5, d: 5 },
    { x: 120, z: 120, w: 5, d: 5 },
    // Ferns on the Ridge's foot.
    { x: -150, z: -60, w: 4, d: 4 },
    { x: -80, z: -80, w: 4, d: 4 },
  ],
  plateaus: [...WILDS_LEDGE.plateaus],
  ramps: [...WILDS_LEDGE.ramps],
  ledges: [...WILDS_LEDGE.ledges],
  gates: [
    // The chapel's door, bramble-grown.
    { x: 118, z: -80, w: 16, d: 2, hp: 300 },
    // A crystal case on the Ridge.
    { x: -136, z: -100, w: 2, d: 10, hp: 220, style: 'crystal' },
    // A weak stretch of wall, cracked: the way into the secret glade.
    { x: -174, z: -138, w: 12, d: 2, hp: 140, style: 'hidden' },
  ],
  // The water on the ground's own terms (0.66): the stream past the gatehouse in a real bed,
  // deep but for its ford at the north end and its bridge site; the waterfall pool under the
  // Ridge and the pond on the Leaf Drifts, shallow at the margins and deep in the middle.
  water: [],
  terrain: [
    {
      type: 'valley',
      path: [
        { x: -60, z: 60 },
        { x: -60, z: 152 },
      ],
      width: 8,
      depth: 1.5,
      edge: 2.5,
    },
    { type: 'flat', x: -60, z: 66, w: 10, d: 8, height: -0.5, edge: 2 },
    { type: 'flat', x: -60, z: 104, w: 8, d: 8, height: -0.26 },
    ...RIDGE_TERRAIN,
    ...HA_HA,
    CROWS_ROCK,
    // The hedge maze's heart, a low mound with the gazebo on it: a look over the hedges.
    { type: 'hill', x: 0, z: 0, radius: 9, height: 1.2 },
    {
      type: 'valley',
      path: [
        { x: 10, z: 110 },
        { x: 30, z: 110 },
      ],
      width: 18,
      depth: 1.6,
      edge: 5,
    },
  ],
  lakes: [
    { x: -60, z: 106, w: 12, d: 96, surface: -0.2 },
    { x: -120, z: -80, w: 34, d: 26, surface: -0.2 },
    { x: 20, z: 110, w: 44, d: 24, surface: -0.2 },
  ],
  bridges: [{ x: -60, z: 104, w: 6, d: 8, bank: { x: -66, z: 104 }, needs: 3 }],
  logs: [
    { x: -120, z: 70 },
    { x: -100, z: 130 },
    { x: -140, z: 40 },
  ],
  beacons: [
    { x: 0, z: 6 },
    { x: 120, z: -60 },
    { x: 150, z: 110 },
    { x: 20, z: 80 },
    { x: -100, z: -40 },
  ],
  // Spray off the waterfall over the pool's find, and a dripping branch on the Ridge (0.66).
  drips: [
    { x: -116, z: -86, period: 4, offset: 0 },
    { x: -147, z: -97, period: 3, offset: 2 },
  ],
  coils: [{ a: { x: 100, z: -110 }, b: { x: 110, z: -110 }, period: 4, offset: 1 }],
  vents: [{ x: -34, z: 118, period: 5, offset: 2 }],
  blooms: [
    { x: -90, z: 110, weight: 2, at: 60, lifetime: 80 },
    { x: 40, z: 90, weight: 3, at: 200, lifetime: 80 },
    { x: 140, z: 40, weight: 3, at: 330, lifetime: 80 },
    { x: -20, z: -100, weight: 2, at: 150, lifetime: 80 },
  ],
  berries: [
    { x: -130, z: 130, kind: 'ember' },
    { x: 0, z: -70, kind: 'still' },
    { x: 160, z: 0, kind: 'ember' },
  ],
  dewdrops: [
    { x: -128, z: 134 },
    { x: 4, z: -70 },
    { x: 60, z: 100 },
    { x: 160, z: 100 },
  ],
  saps: [
    { x: -110, z: 110 },
    { x: 60, z: -20 },
    { x: 150, z: -30 },
  ],
  treasures: [
    // Up on the corner ledge in the Deer Park: a Sparkling's throw away.
    { id: 'ledge-wilds', x: WILDS_LEDGE.top.x, z: WILDS_LEDGE.top.z, weight: 3 },
    // The secret, in the glade behind the hidden wall.
    { id: 'secret-wilds', x: -174, z: -145, weight: 2 },
    // Buried, under mounds.
    { id: 'buried-1', x: -100, z: 60, weight: 2, buried: true },
    { id: 'buried-2', x: 60, z: 0, weight: 3, buried: true },
    { id: 'buried-3', x: 140, z: 140, weight: 2, buried: true },
    // The Gatehouse and the stream.
    { id: 'relic-1', x: -170, z: 140, weight: 1 },
    { id: 'relic-2', x: -110, z: 80, weight: 2 },
    { id: 'relic-3', x: -76, z: 140, weight: 2 },
    // The Leaf Drifts and the pond.
    { id: 'relic-4', x: 20, z: 110, weight: 3 },
    { id: 'relic-5', x: -30, z: 120, weight: 2 },
    { id: 'relic-6', x: 70, z: 120, weight: 2, variant: 'dewglass' },
    { id: 'relic-7', x: 0, z: 90, weight: 3 },
    // The Hedge Maze: the heart, and the dead ends.
    { id: 'relic-8', x: 0, z: -6, weight: 4 },
    { id: 'relic-9', x: -40, z: 30, weight: 2 },
    { id: 'relic-10', x: 40, z: 40, weight: 2 },
    { id: 'relic-11', x: 20, z: -40, weight: 3 },
    { id: 'relic-12', x: -20, z: 20, weight: 2 },
    // The Ridge, and its pool.
    { id: 'relic-13', x: -140, z: -120, weight: 3 },
    { id: 'relic-14', x: -75, z: -130, weight: 2 },
    { id: 'relic-15', x: -118, z: -84, weight: 2 },
    { id: 'relic-16', x: -150, z: -100, weight: 3, variant: 'lodestone' },
    { id: 'relic-17', x: -60, z: -60, weight: 2 },
    // The Ruined Chapel.
    { id: 'relic-18', x: 95, z: -108, weight: 2 },
    { id: 'relic-19', x: 135, z: -108, weight: 3 },
    { id: 'relic-20', x: 115, z: -124, weight: 4 },
    { id: 'relic-21', x: 60, z: -130, weight: 2 },
    // The Deer Park, some of it only a throw across the ha-ha.
    { id: 'relic-22', x: 104, z: 40, weight: 2 },
    { id: 'relic-23', x: 104, z: 100, weight: 3 },
    { id: 'relic-24', x: 150, z: 80, weight: 5, variant: 'lodestone' },
    { id: 'relic-25', x: 170, z: 20, weight: 2 },
    { id: 'relic-26', x: 140, z: -20, weight: 3 },
    // Along the north.
    { id: 'relic-27', x: -20, z: -130, weight: 2 },
    { id: 'relic-28', x: 30, z: -110, weight: 3 },
    // New (C4): behind the waterfall, and up on Crow's Rock.
    { id: 'relic-29', x: -120, z: -93, weight: 2 },
    { id: 'relic-30', x: -100, z: 20, weight: 3 },
  ],
  // The waterfall off the Ridge's south face into its pool (drawn, C4).
  falls: [{ x: -120, z: -90, w: 6, dx: 0, dz: 1 }],
  pods: [
    { x: -140, z: 100 },
    { x: -120, z: 140 },
    { x: -100, z: 100, kind: 'dew' },
    { x: -150, z: 70, kind: 'spark' },
    { x: -40, z: 70, kind: 'stone' },
    { x: 40, z: 130, kind: 'dew' },
    { x: -70, z: 0, kind: 'thorn' },
    { x: 70, z: -60 },
    { x: -130, z: -40, kind: 'spark' },
    { x: 160, z: -60, kind: 'stone' },
  ],
  enemies: [
    // The Gatehouse: gentle.
    { x: -110, z: 120, kind: 'mossback' },
    { x: -150, z: 40, kind: 'mound', reveals: 'pod' },
    // The Leaf Drifts.
    { x: 0, z: 120, kind: 'newt' },
    { x: 40, z: 80, kind: 'ramhorn' },
    { x: -20, z: 90, kind: 'moth' },
    { x: 80, z: 140, kind: 'mound', drop: 2 },
    // The Hedge Maze.
    { x: -20, z: -40, kind: 'mimic' },
    { x: 40, z: -10, kind: 'skitter' },
    { x: 42, z: -8, kind: 'skitter' },
    { x: 38, z: -7, kind: 'skitter' },
    { x: -40, z: -20, kind: 'hedgehog' },
    // The Ridge.
    { x: -130, z: -110, kind: 'spitter' },
    { x: -100, z: -60, kind: 'slug' },
    { x: -70, z: -125, kind: 'shellback' },
    // The chapel.
    { x: 115, z: -100, kind: 'gravelmaw', drop: 4 },
    { x: 70, z: -100, kind: 'waspnest' },
    // The Deer Park, and its keeper.
    { x: 130, z: 60, kind: 'bellwether', drop: 6, gear: 'grappleVine' },
    { x: 160, z: 120, kind: 'ramhorn' },
    { x: 120, z: 0, kind: 'grub' },
    { x: 170, z: -100, kind: 'moth' },
    // New (0.72): Mossgrazers by the Gatehouse, and one in the Deer Park.
    { x: -118, z: 96, kind: 'grazer' },
    { x: -116, z: 146, kind: 'grazer' },
    { x: 150, z: 96, kind: 'grazer' },
    // New (0.74): a Lugbeetle by the Hedge Maze's Stillberries.
    { x: 6, z: -64, kind: 'lugbeetle' },
    // New (0.75): a Duskprowler stalking the Deer Park's grazer.
    { x: 160, z: 84, kind: 'prowler' },
  ],
};

/** The Crypt's bell loft (C5): up a ramp from the nave, with a drop off its east end. */
const BELL_LOFT = terraces(
  terrace([4, -23, 26, -8], 3, [
    { side: 's', from: 6, to: 12, kind: 'ramp' },
    { side: 'e', from: -20, to: -14, kind: 'ledge' },
  ]),
);

/** The Crypt's sump, by index into its lakes. */
const CRYPT_SUMP = 0;

/**
 * The crypt under the ruined chapel, rebuilt as a puzzle (C5): a bell loft up a ramp, with only a
 * drop off its far end; a flooded sump in the south-east only a Dewling can reach the bottom of,
 * until its sluice is broken; and the Snuffer between them, putting the lights out.
 */
export const WILDS_CRYPT: LevelSpec = {
  id: 'campaign-wilds-crypt',
  stage: 0,
  side: true,
  name: 'The Crypt',
  theme: 'cave',
  brief:
    'The crypt under the ruined chapel: a bell loft of cracked bells, and a flooded sump below.',
  wallLook: 'ruin',
  width: 72,
  depth: 46,
  dayLength: 540,
  platinumTime: 540,
  seed: 9411,
  startingWorkers: 0,
  captain: { x: -30, z: 0 },
  kiln: { x: -33, z: 0 },
  obstacles: [...BELL_LOFT.walls, { x: -12, z: -10, w: 3, d: 22 }, { x: 6, z: 14, w: 3, d: 18 }],
  plateaus: BELL_LOFT.plateaus,
  ramps: BELL_LOFT.ramps,
  ledges: BELL_LOFT.ledges,
  terrain: [{ type: 'basin', x: 28, z: 14, radius: 6, depth: 2, edge: 3 }],
  lakes: [{ x: 28, z: 14, w: 16, d: 16, surface: -0.2 }],
  gates: [
    { x: 19, z: 14, w: 2, d: 6, hp: 140, style: 'sluice', drains: { lake: CRYPT_SUMP, to: -2.2 } },
  ],
  drips: [{ x: -17, z: 15, period: 4, offset: 0 }],
  beacons: [{ x: 16, z: 2 }],
  treasures: [
    { id: 'crypt-1', x: -20, z: 16, weight: 2 },
    { id: 'crypt-2', x: 16, z: -16, weight: 3 },
    { id: 'crypt-3', x: 28, z: 14, weight: 3 },
  ],
  pods: [],
  enemies: [
    { x: -2, z: 14, kind: 'skitter' },
    { x: 0, z: 16, kind: 'skitter' },
    { x: 30, z: 0, kind: 'snuffer' },
  ],
};
