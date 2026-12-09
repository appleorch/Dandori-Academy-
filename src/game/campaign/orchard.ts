import { cornerLedge, terrace, terraces } from '../world/course';
import { shiftBy } from './grow';
import type { ArenaShift, LevelSpec } from '../world/levelTypes';
import type { Lake, TerrainFeature } from '../world/terrain';

/**
 * The Sunken Orchard: an old fruit orchard half drowned by a burst cistern, the story's second
 * section. Dewlings are the stars here. The Warden lands on a dry meadow in the west and learns
 * the ground in a first loop round it; from there three landmarks can be seen across the water:
 *
 * - **The Crate Yard** (north-west): a giant fallen apple crate, its slats the walls of a yard,
 *   its way in a bramble gate, with flooded drains behind it.
 * - **Watering Can Island** (the middle): a dry island in a ring of water, a sunken watering can
 *   on it, reached by a bridge to build or by Dewlings through the water.
 * - **The Root Hollow** (the east): an old tree whose roots make a cave mouth (two parts lie
 *   below, in the Root Cellar), and beyond it the Mire Lord's pond with the last part.
 *
 * The south road folds back on itself: a shortcut gate opens from the Root Hollow to the
 * landing meadow, and a hidden wall in the crate hides a secret store.
 */

/** Walls of the giant crate: a yard of slats with a gap for the bramble gate. */
const CRATE = [
  { x: -52, z: -40, w: 2, d: 28, look: 'fence' as const },
  { x: -22, z: -40, w: 2, d: 28, look: 'fence' as const },
  { x: -37, z: -54, w: 32, d: 2, look: 'fence' as const },
  { x: -46, z: -26, w: 10, d: 2, look: 'fence' as const },
  { x: -28, z: -26, w: 10, d: 2, look: 'fence' as const },
  // The crate's back room: a store behind a weak board (the hidden wall).
  { x: -37, z: -46, w: 2, d: 14, look: 'fence' as const },
];

/** The great tree's roots, round the cave mouth. */
const ROOTS = [
  { x: 62, z: -40, w: 3, d: 14, look: 'root' as const },
  { x: 82, z: -40, w: 3, d: 14, look: 'root' as const },
  { x: 72, z: -50, w: 20, d: 3, look: 'root' as const },
];

/** The Orchard as it was before it grew (0.52), in its own coordinates; moved whole below. */
const OLD = {
  id: 'campaign-orchard',
  stage: 0,
  name: 'The Sunken Orchard',
  brief: 'An old orchard half drowned by the burst cistern. Bring Dewlings.',
  theme: 'marsh',
  wallLook: 'root',
  props: [
    { kind: 'watering-can', x: 28, z: -13, scale: 0.8, turn: 0.6 },
    { kind: 'lily-pad', x: -10, z: -28, scale: 1.2 },
    { kind: 'teacup', x: 112, z: -78, scale: 1.8 },
    { kind: 'flowerpot', x: -112, z: 78, scale: 2 },
  ],
  width: 220,
  depth: 160,
  dayLength: 540,
  platinumTime: 540,
  seed: 9101,
  startingWorkers: 10,
  captain: { x: -92, z: 2 },
  kiln: { x: -96, z: 0 },
  descent: { x: 72, z: -40, to: 'campaign-orchard-roots' },
  obstacles: [
    // The secret glade's wall.
    { x: -102, z: 75, w: 2, d: 10 },
    ...CRATE,
    ...ROOTS,
    // Old fruit trees standing in rows on the meadow and the south road.
    { x: -78, z: -52, w: 4, d: 4 },
    { x: -78, z: 46, w: 4, d: 4 },
    { x: -60, z: 56, w: 4, d: 4 },
    { x: -2, z: 62, w: 4, d: 4 },
    { x: 26, z: -62, w: 4, d: 4 },
    { x: 54, z: 6, w: 4, d: 4 },
    // The hedge between the Root Hollow and the south road, its way through a shortcut gate.
    { x: 54, z: 34, w: 2, d: 30 },
    { x: 54, z: 72, w: 2, d: 16 },
  ],
  gates: [
    // The crate's bramble door.
    { x: -37, z: -26, w: 8, d: 2, hp: 180 },
    // The hidden board in the crate's back room.
    { x: -37, z: -36, w: 2, d: 6, hp: 120 },
    // The shortcut through the hedge, from the Root Hollow to the south road.
    { x: 54, z: 58, w: 2, d: 12, hp: 160 },
    // A weak stretch of wall, cracked: the way into the secret glade. Last in the
    // list, so saved stories keep every other gate's place.
    { x: -106, z: 70, w: 8, d: 2, hp: 140, style: 'hidden' },
  ],
  water: [
    // The ring of water round Watering Can Island.
    { x: 6, z: -22, w: 70, d: 10 },
    { x: 6, z: 32, w: 70, d: 10 },
    // The west and east arms, split round the two bridge sites.
    { x: -25, z: -8, w: 8, d: 18 },
    { x: -25, z: 18, w: 8, d: 18 },
    { x: 37, z: -8, w: 8, d: 18 },
    { x: 37, z: 18, w: 8, d: 18 },
    // The flooded drains behind the crate, and along the east of the south road.
    { x: -36, z: -68, w: 36, d: 6 },
    { x: 18, z: 68, w: 40, d: 6 },
    // The Mire Lord's pond.
    { x: 86, z: 42, w: 28, d: 22 },
  ],
  bridges: [
    { x: -25, z: 5, w: 8, d: 8, bank: { x: -31, z: 5 }, needs: 3 },
    { x: 37, z: 5, w: 8, d: 8, bank: { x: 43, z: 5 }, needs: 2 },
  ],
  logs: [
    { x: -70, z: 12 },
    { x: -60, z: -10 },
    { x: -46, z: 18 },
    { x: 48, z: -14 },
    { x: 66, z: -8 },
  ],
  beacons: [
    { x: -40, z: -34 },
    { x: 6, z: 12 },
    { x: 72, z: -20 },
    { x: 66, z: 22 },
  ],
  drips: [
    { x: -76, z: -48, period: 4, offset: 0 },
    { x: -74, z: 50, period: 4, offset: 2 },
    { x: 0, z: 58, period: 3, offset: 1 },
    { x: 30, z: -58, period: 4, offset: 3 },
  ],
  blooms: [
    { x: -84, z: 30, weight: 2, at: 40, lifetime: 70 },
    { x: 14, z: 14, weight: 3, at: 220, lifetime: 70 },
    { x: 90, z: -10, weight: 3, at: 330, lifetime: 70 },
  ],
  // Berry bushes: Emberberries brew Emberbrew, Stillberries Stillwater.
  berries: [
    { x: -87, z: -14, kind: 'ember' },
    { x: -1, z: 8, kind: 'still' },
    { x: 73, z: 0, kind: 'ember' },
    { x: 43, z: 52, kind: 'still' },
  ],
  dewdrops: [
    { x: -84, z: -14 },
    { x: -44, z: -46 },
    { x: -4, z: 8 },
    { x: 70, z: 0 },
    { x: 40, z: 52 },
  ],
  saps: [
    { x: -66, z: 30 },
    { x: 10, z: -6 },
    { x: 96, z: 14 },
  ],
  treasures: [
    // Buried relics, under mounds with a faint sparkle.
    { id: 'buried-1', x: -60, z: -40, weight: 2, buried: true },
    { id: 'buried-2', x: 10, z: 30, weight: 2, buried: true },
    { id: 'buried-3', x: 70, z: -30, weight: 3, buried: true },
    // The secret, in the glade behind the hidden wall.
    { id: 'secret-orchard', x: -106, z: 75, weight: 2 },
    // The Great Clock's ten parts in the Orchard.
    { id: 'part-click-spring', x: -80, z: -28, weight: 2 },
    { id: 'part-third-wheel', x: -30, z: -48, weight: 3 },
    { id: 'part-pinion', x: -36, z: -68, weight: 2 },
    { id: 'part-rack-hook', x: -25, z: -10, weight: 3 },
    { id: 'part-fly-fan', x: 14, z: 2, weight: 6 },
    { id: 'part-going-barrel', x: 10, z: 32, weight: 3 },
    { id: 'part-cannon-pinion', x: 18, z: 68, weight: 2 },
    { id: 'part-strike-train', x: 100, z: 56, weight: 4 },
    // Everything else the Orchard holds.
    { id: 'relic-1', x: -100, z: -30, weight: 1 },
    { id: 'relic-2', x: -88, z: 22, weight: 2 },
    { id: 'relic-3', x: -70, z: -2, weight: 2 },
    { id: 'relic-4', x: -104, z: 60, weight: 2 },
    { id: 'relic-5', x: -96, z: -64, weight: 1 },
    { id: 'relic-6', x: -46, z: -34, weight: 2 },
    { id: 'relic-7', x: -30, z: -34, weight: 2 },
    { id: 'relic-8', x: -42, z: -50, weight: 3 },
    { id: 'relic-9', x: -10, z: -68, weight: 2 },
    { id: 'relic-10', x: -60, z: -66, weight: 2 },
    { id: 'relic-11', x: -2, z: -4, weight: 2 },
    { id: 'relic-12', x: 22, z: 16, weight: 3 },
    { id: 'relic-13', x: -12, z: 18, weight: 2 },
    { id: 'relic-14', x: 30, z: -22, weight: 2 },
    { id: 'relic-15', x: -40, z: 44, weight: 3 },
    { id: 'relic-16', x: -20, z: 56, weight: 2 },
    { id: 'relic-17', x: 30, z: 52, weight: 3 },
    { id: 'relic-18', x: 6, z: -40, weight: 2 },
    { id: 'relic-19', x: 46, z: -40, weight: 3 },
    { id: 'relic-20', x: 72, z: -30, weight: 2 },
    { id: 'relic-21', x: 96, z: -40, weight: 2 },
    { id: 'relic-22', x: 100, z: -66, weight: 3 },
    { id: 'relic-23', x: 66, z: 12, weight: 2 },
    { id: 'relic-24', x: 76, z: 66, weight: 2 },
    { id: 'relic-25', x: 46, z: 74, weight: 2, variant: 'dewglass' },
    { id: 'relic-26', x: -60, z: 70, weight: 3 },
  ],
  pods: [
    { x: -84, z: 8, kind: 'dew' },
    { x: -78, z: -10, kind: 'dew' },
    { x: -66, z: 40, kind: 'dew' },
    { x: -70, z: -40 },
    { x: -100, z: 40 },
    { x: -34, z: -40, kind: 'stone' },
    { x: -8, z: 12, kind: 'dew' },
    { x: 18, z: -6 },
    { x: 60, z: -24, kind: 'spark' },
    { x: 90, z: 0, kind: 'stone' },
    { x: 30, z: 60, kind: 'dew' },
    { x: -40, z: 62 },
  ],
  enemies: [
    // The landing meadow: gentle.
    { x: -74, z: 24, kind: 'mossback' },
    { x: -100, z: -50, kind: 'mound', drop: 2 },
    { x: -86, z: 52, kind: 'mound', reveals: 'pod' },
    { x: -64, z: -26, kind: 'slug' },
    // The Crate Yard and its drains.
    { x: -44, z: -42, kind: 'skitter' },
    { x: -42, z: -40, kind: 'skitter' },
    { x: -46, z: -40, kind: 'skitter' },
    { x: -54, z: -68, kind: 'newt' },
    { x: -18, z: -66, kind: 'moth' },
    { x: -42, z: -50, kind: 'mound', drop: 3 },
    // Watering Can Island and its ring.
    { x: 0, z: -22, kind: 'newt' },
    { x: 18, z: 32, kind: 'newt' },
    { x: 12, z: 20, kind: 'spitter' },
    { x: -6, z: -6, kind: 'mimic' },
    { x: 24, z: -6, kind: 'mossback' },
    // The south road.
    { x: -50, z: 56, kind: 'ramhorn' },
    { x: -14, z: 46, kind: 'mossback' },
    { x: 8, z: 50, kind: 'hedgehog' },
    { x: -30, z: 70, kind: 'mound', drop: 2 },
    { x: 36, z: 64, kind: 'moth' },
    // The Root Hollow.
    { x: 48, z: -50, kind: 'spitter' },
    { x: 92, z: -56, kind: 'shellback' },
    { x: 96, z: -20, kind: 'mossback' },
    { x: 80, z: -14, kind: 'waspnest' },
    { x: 64, z: 46, kind: 'mound', reveals: 'sap' },
    // The Mire Lord's pond, and the last part beside it.
    { x: 74, z: 42, kind: 'mirelord', drop: 6, gear: 'divingBell' },
  ],
} satisfies Omit<LevelSpec, 'plateaus' | 'ramps' | 'ledges'>;

/** Old finds moved out to the new grounds, where they lie now (new coordinates). */
const MOVED: Record<string, { x: number; z: number; weight: number; variant?: 'dewglass' }> = {
  // To the Cider Press.
  'relic-9': { x: -170, z: -120, weight: 2 },
  'relic-10': { x: -120, z: -122, weight: 2 },
  // To the Kitchen Garden.
  'relic-18': { x: 110, z: -104, weight: 2 },
  'relic-21': { x: 120, z: -70, weight: 2 },
  'relic-22': { x: 10, z: -110, weight: 3 },
  // To the Willow Marsh (three of them in its ponds, for Dewlings).
  'relic-19': { x: 80, z: 10, weight: 3 },
  'relic-24': { x: 110, z: 60, weight: 2 },
  'relic-25': { x: 70, z: 96, weight: 2, variant: 'dewglass' },
  'relic-17': { x: 160, z: -20, weight: 3 },
  'relic-14': { x: 130, z: 30, weight: 2 },
};

/** Old beasts moved out to the new grounds, by their place in the old list. */
const MOVED_BEASTS: Record<number, { x: number; z: number }> = {
  8: { x: -160, z: -90 },
  19: { x: 120, z: 80 },
  21: { x: 150, z: 10 },
};

/** How far the old Orchard moved when it grew: east to west, to its south-west corner. */
export const ORCHARD_SHIFT = { x: -70, z: 50 } as const;
const moved = shiftBy(ORCHARD_SHIFT.x, ORCHARD_SHIFT.z);
const was = moved(OLD);

export const ORCHARD_WIDTH = 360;
export const ORCHARD_DEPTH = 260;

/** The high corner ledge, now in the new south-east corner, past the Willow Marsh. */
const ORCHARD_LEDGE = cornerLedge(ORCHARD_WIDTH, ORCHARD_DEPTH, 'SE');

/** The Walled Kitchen Garden's two raised beds, each up a ramp from the south. */
const BEDS = terraces(
  terrace([16, -112, 46, -92], 3, [{ side: 's', from: 26, to: 34, kind: 'ramp' }]),
  terrace([94, -112, 124, -92], 3, [{ side: 's', from: 104, to: 112, kind: 'ramp' }]),
);

/**
 * The Orchard's ground (0.64, ROADMAP C1): the land itself, which the rules read. Absolute
 * coordinates.
 *
 * - The landing meadow, with a knoll by the Kiln to look out over the water from.
 * - Watering Can Island: raised in the middle of its ring, a real channel deep enough that only
 *   Dewlings cross it until the bridges are built.
 * - The drains in the Crate Yard and along the south road: narrow deep slots.
 * - The Cistern in the Cider Press yard: the burst cistern that sank the orchard, a deep basin
 *   held back by a sluice on its west side. Break the sluice and the water really falls, into the
 *   millrace, uncovering the old orchard floor (the signature moment).
 * - The Mire Lord's pond: shallows round a deep middle, with a sluice to the south. Break it
 *   before the fight and the pond falls to a small deep pool, so the Mire Lord can only reach
 *   whoever comes close to it.
 * - The millrace: a real race from the north edge down to the orchard wall.
 * - The overflow channel through the marsh hedge: shallow enough to wade, slowly.
 * - The Willow Marsh: ponds with shallow margins and deep middles.
 */
const ORCHARD_TERRAIN: TerrainFeature[] = [
  // The Kiln's knoll and a rise on the south road.
  { type: 'hill', x: -146, z: 84, radius: 11, height: 2.2 },
  { type: 'hill', x: -150, z: 0, radius: 10, height: 1.4 },
  // Watering Can Island, and the ring of water round it.
  { type: 'hill', x: -64, z: 55, radius: 20, height: 1.4, edge: 14 },
  {
    type: 'valley',
    path: [
      { x: -95, z: 28 },
      { x: -33, z: 28 },
      { x: -33, z: 82 },
      { x: -95, z: 82 },
      { x: -95, z: 28 },
    ],
    width: 10,
    depth: 2.2,
    edge: 3.5,
  },
  // Under the island's bridge sites: level with the water, so a built bridge stands on dry ground.
  { type: 'flat', x: -95, z: 55, w: 10, d: 8, height: -0.26 },
  { type: 'flat', x: -33, z: 55, w: 10, d: 8, height: -0.26 },
  // The drains.
  {
    type: 'valley',
    path: [
      { x: -122, z: -18 },
      { x: -90, z: -18 },
    ],
    width: 6,
    depth: 1.8,
    edge: 1.5,
  },
  {
    type: 'valley',
    path: [
      { x: -70, z: 118 },
      { x: -34, z: 118 },
    ],
    width: 6,
    depth: 1.8,
    edge: 1.5,
  },
  // The millrace, its bridge site, and the Cistern with its channel down to the race.
  {
    type: 'valley',
    path: [
      { x: -95, z: -132 },
      { x: -95, z: -34 },
    ],
    width: 8,
    depth: 2,
    edge: 2.5,
  },
  { type: 'flat', x: -95, z: -90, w: 10, d: 8, height: -0.26 },
  { type: 'basin', x: -66, z: -100, radius: 14, depth: 2.4, edge: 7 },
  {
    type: 'valley',
    path: [
      { x: -83, z: -100 },
      { x: -95, z: -100 },
    ],
    width: 5,
    depth: 1.1,
    edge: 2,
  },
  // The Mire Lord's pond, a hummock on its west shore to stand on, and its sluice's channel.
  { type: 'basin', x: 16, z: 92, radius: 15, depth: 2.4, edge: 8 },
  { type: 'hill', x: -6, z: 84, radius: 6, height: 1.2 },
  {
    type: 'valley',
    path: [
      { x: 16, z: 109 },
      { x: 16, z: 132 },
    ],
    width: 5,
    depth: 1.1,
    edge: 2,
  },
  // The Kitchen Garden's well: narrow and deep.
  { type: 'basin', x: 70, z: -86, radius: 5, depth: 2, edge: 3 },
  // The overflow channel through the hedge, and its bridge site.
  {
    type: 'valley',
    path: [
      { x: 42, z: -3 },
      { x: 42, z: 17 },
    ],
    width: 10,
    depth: 0.7,
    edge: 2.5,
  },
  { type: 'flat', x: 42, z: 7, w: 10, d: 8, height: -0.26 },
  // The Willow Marsh's ponds.
  {
    type: 'valley',
    path: [
      { x: 74, z: 10 },
      { x: 86, z: 10 },
    ],
    width: 20,
    depth: 1.8,
    edge: 6,
  },
  {
    type: 'valley',
    path: [
      { x: 135, z: -12 },
      { x: 145, z: -12 },
    ],
    width: 14,
    depth: 1.6,
    edge: 5,
  },
  {
    type: 'valley',
    path: [
      { x: 98, z: 56 },
      { x: 122, z: 56 },
    ],
    width: 24,
    depth: 2,
    edge: 7,
  },
  {
    type: 'valley',
    path: [
      { x: 64, z: 96 },
      { x: 76, z: 96 },
    ],
    width: 18,
    depth: 1.8,
    edge: 6,
  },
  {
    type: 'valley',
    path: [
      { x: 124, z: 100 },
      { x: 136, z: 100 },
    ],
    width: 16,
    depth: 1.6,
    edge: 5,
  },
  // The willows' islands, dry ground in the ponds.
  { type: 'hill', x: 110, z: 24, radius: 4, height: 0.4 },
];

/** The Orchard's water, by index (the sluices name theirs). */
const ORCHARD_LAKES: Lake[] = [
  // 0: the island's ring.
  { x: -64, z: 55, w: 78, d: 70, surface: -0.2 },
  // 1, 2: the drains.
  { x: -106, z: -18, w: 40, d: 8, surface: -0.3 },
  { x: -52, z: 118, w: 44, d: 8, surface: -0.3 },
  // 3: the millrace.
  { x: -95, z: -84, w: 12, d: 100, surface: -0.2 },
  // 4: the Cistern.
  { x: -66, z: -100, w: 32, d: 30, surface: -0.15 },
  // 5: the Mire Lord's pond.
  { x: 16, z: 92, w: 32, d: 32, surface: -0.15 },
  // 6: the well.
  { x: 70, z: -86, w: 12, d: 12, surface: -0.3 },
  // 7: the overflow channel.
  { x: 42, z: 7, w: 12, d: 22, surface: -0.15 },
  // 8-12: the marsh's ponds.
  { x: 80, z: 10, w: 36, d: 24, surface: -0.2 },
  { x: 140, z: -12, w: 28, d: 18, surface: -0.2 },
  { x: 110, z: 56, w: 50, d: 30, surface: -0.2 },
  { x: 70, z: 96, w: 32, d: 22, surface: -0.2 },
  { x: 130, z: 100, w: 30, d: 20, surface: -0.2 },
];

/** Which lake each sluice lets down, and to where. */
export const CISTERN_LAKE = 4;
export const MIRE_LAKE = 5;

/**
 * The Mire Lord's arena (C7): hurt, it calls the marsh in, and its pond rises round it at each
 * phase, the shallows going deep and the dry shore going under. Drained by the sluice first, the
 * pond starts low and the rising never reaches the shore.
 */
export const MIRE_ARENA: readonly ArenaShift[] = [
  { phase: 1, lakes: [{ lake: MIRE_LAKE, by: 0.25 }] },
  { phase: 2, lakes: [{ lake: MIRE_LAKE, by: 0.25 }] },
];

/**
 * The Sunken Orchard, grown (0.53). The old Orchard is whole in the south-west; beyond it:
 *
 * - **The Cider Press** (north-west, behind the orchard's north wall): the press house with the
 *   press inside, a millrace cutting the yard in two (bridge it, or wade it), and the mill pond.
 * - **The Walled Kitchen Garden** (north-east): brick walls with a bramble door on the west and an
 *   open gate on the south, raised beds up ramps, a well only Dewlings reach the bottom of,
 *   espaliered walls to walk round, and the bee skeps.
 * - **The Willow Marsh** (east, behind a hedge): ponds and willow islands, Dewling country. The
 *   way in is the overflow channel through the hedge (wade it, or bridge it), or the long way
 *   round by the dry gap in the south.
 */
export const SUNKEN_ORCHARD: LevelSpec = {
  ...was,
  width: ORCHARD_WIDTH,
  depth: ORCHARD_DEPTH,
  obstacles: [
    ...ORCHARD_LEDGE.walls,
    ...was.obstacles,
    ...BEDS.walls,
    // The orchard's north wall: a gap in the west, a bramble gate (below) at x -60, and open
    // at its east end into the Kitchen Garden's grounds.
    { x: -168, z: -32, w: 24, d: 2, look: 'brick' as const },
    { x: -106, z: -32, w: 80, d: 2, look: 'brick' as const },
    { x: -15, z: -32, w: 78, d: 2, look: 'brick' as const },
    // The hedge between the orchard and the Willow Marsh: the overflow channel at z 7, and a
    // dry gap at z 103.
    { x: 42, z: -16, w: 2, d: 28 },
    { x: 42, z: 56, w: 2, d: 80 },
    { x: 42, z: 120, w: 2, d: 20 },
    // The wall between the Kitchen Garden's grounds and the marsh, with two gaps.
    { x: 68.5, z: -32, w: 53, d: 2, look: 'brick' as const },
    { x: 130, z: -32, w: 50, d: 2, look: 'brick' as const },
    { x: 172.5, z: -32, w: 15, d: 2, look: 'brick' as const },
    // The press house: its door on the south, and the press inside.
    { x: -130, z: -112, w: 40, d: 2, look: 'fence' as const },
    { x: -150, z: -97, w: 2, d: 32, look: 'fence' as const },
    { x: -110, z: -97, w: 2, d: 32, look: 'fence' as const },
    { x: -142, z: -81, w: 16, d: 2, look: 'fence' as const },
    { x: -118, z: -81, w: 16, d: 2, look: 'fence' as const },
    { x: -136, z: -100, w: 6, d: 6 },
    // The Walled Kitchen Garden: a bramble door on the west (below), an open gate on the south.
    { x: 70, z: -120, w: 140, d: 2, look: 'brick' as const },
    { x: 0, z: -108, w: 2, d: 24, look: 'brick' as const },
    { x: 0, z: -64, w: 2, d: 24, look: 'brick' as const },
    { x: 32, z: -52, w: 64, d: 2, look: 'brick' as const },
    { x: 110, z: -52, w: 60, d: 2, look: 'brick' as const },
    { x: 140, z: -86, w: 2, d: 68, look: 'brick' as const },
    // Its espaliered walls.
    { x: 56, z: -108, w: 2, d: 24, look: 'fence' as const },
    { x: 84, z: -64, w: 2, d: 24, look: 'fence' as const },
    // Old trees outside its east wall.
    { x: 156, z: -120, w: 4, d: 4 },
    { x: 170, z: -100, w: 4, d: 4 },
    { x: 156, z: -80, w: 4, d: 4 },
    { x: 170, z: -60, w: 4, d: 4 },
    // Willows on the marsh's islands.
    { x: 60, z: -14, w: 4, d: 4 },
    { x: 110, z: 24, w: 4, d: 4 },
    { x: 160, z: 40, w: 4, d: 4 },
    { x: 90, z: 80, w: 4, d: 4 },
    { x: 150, z: 70, w: 4, d: 4 },
  ],
  plateaus: [...ORCHARD_LEDGE.plateaus, ...BEDS.plateaus],
  ramps: [...ORCHARD_LEDGE.ramps, ...BEDS.ramps],
  ledges: [...ORCHARD_LEDGE.ledges, ...BEDS.ledges],
  gates: [
    ...was.gates,
    // New (0.53): the north wall's bramble gate into the Cider Press yard.
    { x: -60, z: -32, w: 12, d: 2, hp: 260 },
    // The Kitchen Garden's west door.
    { x: 0, z: -86, w: 2, d: 20, hp: 220 },
    // New (0.64): the Cistern's sluice, and the Mire Lord's pond's.
    {
      x: -81.5,
      z: -100,
      w: 2,
      d: 8,
      hp: 200,
      style: 'sluice',
      drains: { lake: CISTERN_LAKE, to: -2.1 },
    },
    {
      x: 16,
      z: 108.5,
      w: 8,
      d: 2,
      hp: 180,
      style: 'sluice',
      drains: { lake: MIRE_LAKE, to: -1.3 },
    },
  ],
  // The flat water of old is now the ground's own (0.64): see ORCHARD_TERRAIN.
  water: [],
  terrain: ORCHARD_TERRAIN,
  lakes: ORCHARD_LAKES,
  bridges: [
    ...was.bridges,
    { x: -95, z: -90, w: 8, d: 8, bank: { x: -103, z: -90 }, needs: 2 },
    { x: 42, z: 7, w: 10, d: 8, bank: { x: 34, z: 7 }, needs: 3 },
  ],
  logs: [
    ...was.logs,
    { x: -160, z: -50 },
    { x: -130, z: -52 },
    { x: 24, z: -20 },
    { x: 30, z: 40 },
  ],
  beacons: [
    ...was.beacons,
    { x: -130, z: -70 },
    { x: 40, z: -70 },
    { x: 100, z: -22 },
    { x: 150, z: 86 },
  ],
  // Every drip over a find, a reason to time the walk in (0.64).
  drips: [
    { x: -168, z: 17, period: 4, offset: 0 },
    { x: -108, z: 97, period: 3, offset: 1 },
    { x: -88, z: 103, period: 4, offset: 2 },
    { x: 3, z: 17, period: 3, offset: 0 },
    { x: 12, z: -107, period: 4, offset: 1 },
    { x: 118, z: -72, period: 3, offset: 2 },
    { x: 128, z: 27, period: 4, offset: 0 },
  ],
  blooms: [
    ...was.blooms,
    { x: -160, z: -120, weight: 2, at: 90, lifetime: 80 },
    { x: -70, z: -70, weight: 3, at: 280, lifetime: 80 },
    { x: 150, z: 40, weight: 2, at: 180, lifetime: 80 },
  ],
  berries: [...was.berries, { x: -170, z: -60, kind: 'ember' }, { x: 150, z: -100, kind: 'still' }],
  dewdrops: [...was.dewdrops, { x: -125, z: -60 }, { x: 60, z: -100 }, { x: 120, z: 90 }],
  saps: [...was.saps, { x: 130, z: -42 }],
  treasures: [
    // Up on the corner ledge past the marsh: a Sparkling's throw away.
    { id: 'ledge-orchard', x: ORCHARD_LEDGE.top.x, z: ORCHARD_LEDGE.top.z, weight: 3 },
    // The old Orchard's finds, less a few moved out to the new grounds (below).
    ...was.treasures
      .filter((t) => !(t.id in MOVED))
      .map((t) => (t.id === 'part-pinion' ? { ...t, x: -122, z: -104 } : t)),
    ...Object.entries(MOVED).map(([id, spot]) => ({ id, ...spot })),
    // New finds (0.53).
    { id: 'relic-32', x: -48, z: -62, weight: 2 },
    { id: 'relic-33', x: 160, z: -110, weight: 3 },
    { id: 'relic-34', x: -20, z: -110, weight: 2 },
    { id: 'relic-35', x: 60, z: 120, weight: 2 },
    { id: 'relic-36', x: 172, z: 20, weight: 3 },
    { id: 'relic-37', x: 100, z: 120, weight: 2 },
    { id: 'relic-38', x: -66, z: -100, weight: 2 },
    { id: 'relic-39', x: 70, z: -86, weight: 2 },
    // New (0.64): on the old orchard floor under the Cistern: a Dewling's dive, or anyone's walk
    // once the sluice is broken.
    { id: 'relic-40', x: -62, z: -97, weight: 3 },
  ],
  pods: [
    ...was.pods,
    { x: -140, z: -60, kind: 'dew' },
    { x: 60, z: 40, kind: 'dew' },
    { x: 100, z: -100, kind: 'stone' },
    { x: 150, z: -60, kind: 'spark' },
  ],
  enemies: [
    // The old Orchard's beasts in their old order; two moths and the shellback moved out.
    ...was.enemies
      .map((enemy, i) => (MOVED_BEASTS[i] ? { ...enemy, ...MOVED_BEASTS[i] } : enemy))
      .map((enemy) => (enemy.kind === 'mirelord' ? { ...enemy, arena: MIRE_ARENA } : enemy)),
    // New (0.53).
    { x: -120, z: -60, kind: 'ramhorn' },
    { x: -70, z: -80, kind: 'slug' },
    { x: -60, z: -120, kind: 'mound', drop: 2 },
    { x: 120, z: -80, kind: 'spitter' },
    { x: 130, z: -62, kind: 'waspnest' },
    { x: 160, z: -70, kind: 'mossback' },
    { x: -20, z: -60, kind: 'mound', reveals: 'pod' },
    { x: 110, z: 50, kind: 'newt' },
    { x: 100, z: 112, kind: 'skitter' },
    { x: 103, z: 114, kind: 'skitter' },
    { x: 98, z: 115, kind: 'skitter' },
    { x: 60, z: 60, kind: 'slug' },
    { x: 140, z: 20, kind: 'hedgehog' },
    // New (0.71): Snatchwhiskers, one in the Cider Press yard and one on the marsh.
    { x: -40, z: -76, kind: 'snatcher' },
    { x: 96, z: 30, kind: 'snatcher' },
    // New (0.73): Glowbumbles by two of the Glowcap spots.
    { x: -64, z: -64, kind: 'bumble' },
    { x: 144, z: 46, kind: 'bumble' },
  ],
};

/**
 * The Root Cellar's shelf (C5): the Kiln stands on a raised shelf of packed earth at the west end.
 * The way down is a drop in its middle, like a shaft; the way back up is a ramp at its south end,
 * so whatever comes home goes round the cellar to it.
 */
const ROOT_SHELF = terraces(
  terrace([-35, -23, -20, 23], 2, [
    { side: 'e', from: -4, to: 4, kind: 'ledge' },
    { side: 'e', from: 13, to: 19, kind: 'ramp' },
  ]),
);

/**
 * The cellar of roots under the great tree, rebuilt as a puzzle (C5): the Kiln on a shelf above
 * the cellar floor, a wading pool among the roots that slows whoever carries through it, and the
 * Pallet Fork in a root-walled pocket behind a tangle that has to be broken.
 */
export const ORCHARD_ROOTS: LevelSpec = {
  id: 'campaign-orchard-roots',
  stage: 0,
  side: true,
  name: 'The Root Cellar',
  theme: 'cave',
  brief:
    'A cellar of roots under the great tree: the Kiln on a shelf above, a wading pool below, and a pocket walled in by roots.',
  wallLook: 'root',
  width: 70,
  depth: 46,
  dayLength: 540,
  platinumTime: 540,
  seed: 9102,
  startingWorkers: 0,
  captain: { x: -28, z: 0 },
  kiln: { x: -31, z: 0 },
  // A second way down, to the Sunken Cistern under the cellar.
  descent: { x: 28, z: -4, to: 'campaign-orchard-deep' },
  obstacles: [
    ...ROOT_SHELF.walls,
    { x: -6, z: -10, w: 3, d: 22 },
    // The pocket's root wall, west of the Pallet Fork; the old pillar closes its east side.
    { x: 12, z: -14.5, w: 2, d: 17 },
    { x: 24, z: -14, w: 3, d: 18 },
  ],
  plateaus: ROOT_SHELF.plateaus,
  ramps: ROOT_SHELF.ramps,
  ledges: ROOT_SHELF.ledges,
  terrain: [{ type: 'basin', x: 0, z: 15, radius: 7, depth: 0.6, edge: 3 }],
  lakes: [{ x: 0, z: 15, w: 18, d: 14, surface: -0.1 }],
  gates: [
    // The tangle of roots across the pocket's mouth.
    { x: 18, z: -6, w: 10, d: 2, hp: 120 },
  ],
  drips: [
    { x: -12, z: 16, period: 4, offset: 0 },
    { x: 17, z: -12, period: 3, offset: 1 },
  ],
  beacons: [{ x: 4, z: -4 }],
  treasures: [
    { id: 'part-pallet-fork', x: 18, z: -16, weight: 3 },
    { id: 'relic-27', x: -10, z: 18, weight: 2 },
    { id: 'relic-28', x: 0, z: 15, weight: 2 },
    { id: 'relic-29', x: 0, z: -16, weight: 2 },
  ],
  pods: [],
  enemies: [
    { x: 4, z: 8, kind: 'skitter' },
    { x: 6, z: 10, kind: 'skitter' },
    { x: 22, z: 12, kind: 'slug' },
  ],
};

/**
 * The Sunken Cistern's brick walk (C5): a raised walkway along the east wall where the Centre
 * Arbor lies, up a ramp from its south end.
 */
const CISTERN_WALK = terraces(
  terrace([14, -20, 30, -2], 2, [{ side: 's', from: 18, to: 24, kind: 'ramp' }]),
);

/**
 * The Sunken Cistern, the second floor down, under the Root Cellar, rebuilt as a puzzle (C5): a
 * channel of black water runs down from the north wall most of the way across. Dewlings swim it;
 * everyone else goes the long way round its south end, or across a bridge built from the
 * span-logs on the near side. Beyond, the Centre Arbor lies up on the brick walk by the east wall.
 */
export const ORCHARD_DEEP: LevelSpec = {
  id: 'campaign-orchard-deep',
  stage: 0,
  side: true,
  name: 'The Sunken Cistern',
  theme: 'cave',
  brief:
    'The burst cistern itself, deep under the tree: a channel of black water, and a brick walk beyond it.',
  wallLook: 'brick',
  width: 60,
  depth: 40,
  dayLength: 540,
  platinumTime: 540,
  seed: 9103,
  startingWorkers: 0,
  captain: { x: -24, z: 0 },
  kiln: { x: -27, z: 0 },
  obstacles: [...CISTERN_WALK.walls, { x: -10, z: -12, w: 3, d: 12 }],
  plateaus: CISTERN_WALK.plateaus,
  ramps: CISTERN_WALK.ramps,
  ledges: CISTERN_WALK.ledges,
  terrain: [
    {
      type: 'valley',
      path: [
        { x: 4, z: -24 },
        { x: 4, z: 7 },
      ],
      width: 8,
      depth: 2,
      edge: 2,
    },
  ],
  lakes: [{ x: 4, z: -5, w: 14, d: 30, surface: -0.3 }],
  bridges: [{ x: 4, z: -12, w: 12, d: 6, bank: { x: -4, z: -12 }, needs: 2 }],
  logs: [
    { x: -14, z: 6 },
    { x: -20, z: -12 },
  ],
  beacons: [{ x: 20, z: 10 }],
  drips: [{ x: 19, z: -10, period: 4, offset: 1 }],
  treasures: [
    { id: 'part-centre-arbor', x: 22, z: -12, weight: 4 },
    { id: 'relic-30', x: 4, z: 0, weight: 2 },
    { id: 'relic-31', x: -14, z: 14, weight: 2 },
  ],
  pods: [],
  enemies: [
    { x: 4, z: -4, kind: 'newt' },
    { x: 18, z: 8, kind: 'slug' },
  ],
};

/** The Orchard's part ids, the cave's included, in the Clock's order. */
export const ORCHARD_PARTS = [
  'part-click-spring',
  'part-third-wheel',
  'part-pinion',
  'part-rack-hook',
  'part-fly-fan',
  'part-going-barrel',
  'part-cannon-pinion',
  'part-pallet-fork',
  'part-centre-arbor',
  'part-strike-train',
] as const;
