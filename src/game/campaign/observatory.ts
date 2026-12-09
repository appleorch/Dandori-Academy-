import { cornerLedge, terrace, terraces } from '../world/course';
import type { LevelSpec } from '../world/levelTypes';
import { shiftBy } from './grow';

/**
 * The Frostglass Observatory: the glasshouse dome on the Academy's hill where the Great Clock's
 * time was set by the stars, the story's fourth and last section. Sparklings' ground: the old
 * star machines arc with sparks. The great telescope in the middle hall shows, once looked
 * through, relics no one could see before. Heavy Lodestones crawl the galleries, the hardest
 * beasts guard them, and under the dome the Hollow Warden keeps the Clock's last parts.
 */

const GALLERIES = terraces(
  // The east gallery: the dome's floor, raised; a ramp up from the hall, a ledge back down.
  terrace([60, -60, 112, 60], 4, [
    { side: 'w', from: -6, to: 6, kind: 'ramp' },
    { side: 'w', from: 40, to: 48, kind: 'ledge' },
  ]),
);

/** The Observatory as it was before it grew (0.52), in its own coordinates; moved whole below. */
const OLD = {
  id: 'campaign-observatory',
  stage: 0,
  name: 'The Frostglass Observatory',
  brief: 'The glasshouse dome where the Clock’s time was set by the stars. Bring Sparklings.',
  theme: 'terrarium',
  wallLook: 'glass',
  props: [
    { kind: 'plant-label', x: -126, z: -86, scale: 1.8, turn: 0.4 },
    { kind: 'pocket-watch', x: 126, z: 86, scale: 1.8 },
    { kind: 'gear', x: -126, z: 86, scale: 2.2, turn: 0.8 },
    { kind: 'thimble', x: 126, z: -86, scale: 1.8 },
  ],
  width: 240,
  depth: 160,
  dayLength: 540,
  platinumTime: 540,
  seed: 9301,
  startingWorkers: 10,
  captain: { x: -106, z: 2 },
  kiln: { x: -110, z: 0 },
  telescope: {
    x: -10,
    z: 0,
    reveals: ['relic-24', 'relic-25', 'relic-26'],
  },
  obstacles: [
    // Drops in the west halls, each crossed by a glass floor between two pits.
    { x: -96, z: -61, w: 8, d: 12, look: 'pit' },
    { x: -80, z: -61, w: 8, d: 12, look: 'pit' },
    { x: -82, z: 52, w: 8, d: 12, look: 'pit' },
    { x: -66, z: 52, w: 8, d: 12, look: 'pit' },
    // The secret glade's wall.
    { x: 112, z: -76, w: 2, d: 8 },
    ...GALLERIES.walls,
    // The glass halls: the west hall, the middle hall (with the telescope), and their walls.
    { x: -60, z: -46, w: 2, d: 52 },
    { x: -60, z: 46, w: 2, d: 52 },
    { x: 20, z: -46, w: 2, d: 52 },
    { x: 20, z: 46, w: 2, d: 52 },
    // Star machines, each a block of brass and glass.
    { x: -90, z: -50, w: 6, d: 6 },
    { x: -90, z: 50, w: 6, d: 6 },
    { x: -30, z: -50, w: 8, d: 8 },
    { x: -30, z: 50, w: 8, d: 8 },
    { x: 40, z: -66, w: 6, d: 6 },
    { x: 40, z: 66, w: 6, d: 6 },
  ],
  plateaus: GALLERIES.plateaus,
  ramps: GALLERIES.ramps,
  ledges: GALLERIES.ledges,
  gates: [
    // The doors between the halls: crystal to the middle hall, bramble to the dome.
    { x: -60, z: 0, w: 2, d: 40, hp: 240, style: 'crystal' },
    { x: 20, z: -12, w: 2, d: 16, hp: 200 },
    // The north and south stores of the west hall.
    { x: -100, z: -70, w: 18, d: 2, hp: 160 },
    { x: -100, z: 70, w: 18, d: 2, hp: 160, style: 'crystal' },
    // A weak stretch of wall, cracked: the way into the secret glade. Last in the
    // list, so saved stories keep every other gate's place.
    { x: 116, z: -72, w: 8, d: 2, hp: 140, style: 'hidden' },
  ],
  glassFloors: [
    { x: -88, z: -61, w: 8, d: 12 },
    { x: -74, z: 52, w: 8, d: 12 },
  ],
  coils: [
    { a: { x: -50, z: -24 }, b: { x: -50, z: -12 }, period: 4, offset: 0 },
    { a: { x: -50, z: 12 }, b: { x: -50, z: 24 }, period: 4, offset: 2 },
    { a: { x: -20, z: -30 }, b: { x: -8, z: -30 }, period: 5, offset: 1 },
    { a: { x: -20, z: 30 }, b: { x: -8, z: 30 }, period: 5, offset: 3 },
    { a: { x: 30, z: -24 }, b: { x: 30, z: -12 }, period: 4, offset: 1 },
    { a: { x: 70, z: -40 }, b: { x: 82, z: -40 }, period: 3, offset: 0 },
    { a: { x: 70, z: 40 }, b: { x: 82, z: 40 }, period: 3, offset: 2 },
  ],
  drips: [
    { x: -80, z: -20, period: 4, offset: 0 },
    { x: 0, z: -60, period: 4, offset: 2 },
    { x: 0, z: 60, period: 3, offset: 1 },
  ],
  beacons: [
    { x: -80, z: 0 },
    { x: -20, z: -10 },
    { x: 40, z: 0 },
    { x: 86, z: 0 },
  ],
  blooms: [
    { x: -90, z: 30, weight: 2, at: 50, lifetime: 70 },
    { x: -10, z: 40, weight: 3, at: 230, lifetime: 70 },
    { x: 96, z: -30, weight: 3, at: 340, lifetime: 70 },
  ],
  // Berry bushes: Emberberries brew Emberbrew, Stillberries Stillwater.
  berries: [
    { x: -99, z: -20, kind: 'ember' },
    { x: -37, z: 0, kind: 'still' },
    { x: 43, z: 30, kind: 'ember' },
    { x: 93, z: 20, kind: 'still' },
  ],
  dewdrops: [
    { x: -96, z: -20 },
    { x: -40, z: 0 },
    { x: 40, z: 30 },
    { x: 90, z: 20 },
  ],
  saps: [
    { x: -80, z: 40 },
    { x: 0, z: -40 },
    { x: 100, z: 50 },
  ],
  treasures: [
    // Buried relics, under mounds with a faint sparkle.
    { id: 'buried-1', x: -100, z: 20, weight: 2, buried: true },
    { id: 'buried-2', x: -10, z: 24, weight: 2, buried: true },
    { id: 'buried-3', x: 70, z: 0, weight: 3, buried: true },
    // The secret, in the glade behind the hidden wall.
    { id: 'secret-observatory', x: 116, z: -76, weight: 2 },
    // The Great Clock's ten parts in the Observatory: its heart and its hands.
    { id: 'part-star-wheel', x: -90, z: -30, weight: 2 },
    { id: 'part-regulator', x: -100, z: -78, weight: 3 },
    { id: 'part-cock-bridge', x: -100, z: 78, weight: 3 },
    { id: 'part-suspension-spring', x: -36, z: -24, weight: 3 },
    { id: 'part-moon-wheel', x: -10, z: -70, weight: 5, variant: 'lodestone' },
    { id: 'part-hour-wheel', x: 4, z: 70, weight: 4 },
    { id: 'part-equation-cam', x: 40, z: -40, weight: 4 },
    { id: 'part-sun-hand', x: 96, z: -50, weight: 4 },
    { id: 'part-star-hand', x: 96, z: 50, weight: 4 },
    { id: 'part-heart-of-the-clock', x: 104, z: 0, weight: 6 },
    // Everything else the Observatory holds.
    { id: 'relic-1', x: -116, z: -40, weight: 1 },
    { id: 'relic-2', x: -80, z: 20, weight: 2 },
    { id: 'relic-3', x: -110, z: 40, weight: 2 },
    { id: 'relic-4', x: -70, z: -66, weight: 2 },
    { id: 'relic-5', x: -76, z: 66, weight: 3, variant: 'lodestone' },
    { id: 'relic-6', x: -40, z: -70, weight: 2 },
    { id: 'relic-7', x: -46, z: 66, weight: 2 },
    { id: 'relic-8', x: -20, z: 16, weight: 2, variant: 'dewglass' },
    { id: 'relic-9', x: 0, z: -20, weight: 3 },
    { id: 'relic-10', x: 8, z: 30, weight: 2 },
    { id: 'relic-11', x: -4, z: 50, weight: 4, variant: 'lodestone' },
    { id: 'relic-12', x: 30, z: 20, weight: 2 },
    { id: 'relic-13', x: 40, z: -14, weight: 3 },
    { id: 'relic-14', x: 50, z: 70, weight: 2 },
    { id: 'relic-15', x: 30, z: -76, weight: 3 },
    { id: 'relic-16', x: 70, z: -20, weight: 2 },
    { id: 'relic-17', x: 76, z: 20, weight: 2 },
    { id: 'relic-18', x: 104, z: -30, weight: 3 },
    { id: 'relic-19', x: 104, z: 30, weight: 3 },
    { id: 'relic-20', x: 90, z: -70, weight: 2 },
    { id: 'relic-21', x: 90, z: 72, weight: 2 },
    { id: 'relic-22', x: -114, z: 70, weight: 2 },
    { id: 'relic-23', x: 50, z: -50, weight: 2 },
    // Shown only by the telescope.
    { id: 'relic-24', x: -116, z: -70, weight: 3 },
    { id: 'relic-25', x: 10, z: -74, weight: 3 },
    { id: 'relic-26', x: 60, z: 74, weight: 3 },
  ],
  pods: [
    { x: -100, z: -10, kind: 'spark' },
    { x: -96, z: 14, kind: 'spark' },
    { x: -86, z: -10 },
    { x: -76, z: 34, kind: 'stone' },
    { x: -70, z: -30, kind: 'stone' },
    { x: -40, z: 30, kind: 'spark' },
    { x: -14, z: -40 },
    { x: 0, z: 40, kind: 'dew' },
    { x: 30, z: 40 },
    { x: 46, z: -30, kind: 'spark' },
    { x: 80, z: -10, kind: 'stone' },
    { x: 90, z: 10 },
  ],
  enemies: [
    // The west hall.
    { x: -84, z: 30, kind: 'mossback' },
    { x: -80, z: -36, kind: 'slug' },
    { x: -110, z: -56, kind: 'mound', drop: 2 },
    { x: -96, z: 60, kind: 'shellback' },
    // The middle hall.
    { x: -36, z: -10, kind: 'hedgehog' },
    { x: -36, z: 36, kind: 'spitter' },
    { x: 0, z: -50, kind: 'shellback' },
    { x: 6, z: 50, kind: 'ramhorn' },
    { x: -14, z: -60, kind: 'skitter' },
    { x: -12, z: -62, kind: 'skitter' },
    { x: -16, z: -62, kind: 'skitter' },
    { x: 10, z: 10, kind: 'mimic' },
    { x: -40, z: 70, kind: 'mound', reveals: 'pod' },
    // The east hall and the dome.
    { x: 40, z: 50, kind: 'waspnest' },
    { x: 36, z: -50, kind: 'moth' },
    { x: 50, z: 20, kind: 'gravelmaw', drop: 6 },
    { x: 86, z: -30, kind: 'hedgehog' },
    { x: 86, z: 30, kind: 'spitter' },
    // Under the dome, the Hollow Warden over the Clock's heart.
    { x: 96, z: 0, kind: 'hollowwarden', drop: 8 },
  ],
} satisfies LevelSpec;

/** Old finds moved out to the new grounds, where they lie now (new coordinates). */
const MOVED: Record<
  string,
  { x: number; z: number; weight: number; variant?: 'lodestone' | 'dewglass' }
> = {
  // To the Orrery Lawn and the skating pond.
  'relic-1': { x: -176, z: -120, weight: 1 },
  'relic-3': { x: -170, z: 60, weight: 2 },
  'relic-22': { x: -120, z: 90, weight: 2 },
  'relic-6': { x: -90, z: -110, weight: 2 },
  // To the Frost Terraces.
  'relic-14': { x: 30, z: 60, weight: 2 },
  'relic-20': { x: 120, z: 84, weight: 2 },
  'relic-21': { x: 170, z: 60, weight: 2 },
  'relic-15': { x: 40, z: 115, weight: 3 },
};

/** Old beasts moved out to the new grounds, by their place in the old list. */
const MOVED_BEASTS: Record<number, { x: number; z: number }> = {
  3: { x: -100, z: 60 },
  14: { x: 110, z: 120 },
  // The Hollow Warden, off the gantry's foot into the middle of the dome floor (C3).
  18: { x: 148, z: -60 },
};

/** How far the old Observatory moved when it grew: to its north-east corner. */
export const OBSERVATORY_SHIFT = { x: 70, z: -60 } as const;
const moved = shiftBy(OBSERVATORY_SHIFT.x, OBSERVATORY_SHIFT.z);
const was = moved(OLD);

export const OBSERVATORY_WIDTH = 380;
export const OBSERVATORY_DEPTH = 280;

/** The high corner ledge, now in the new south-east corner, past the Frost Terraces. */
const OBS_LEDGE = cornerLedge(OBSERVATORY_WIDTH, OBSERVATORY_DEPTH, 'SE');

/** The Frost Terraces: glass terraces climbed by ramps, one with a ledge back down. */
const FROST = terraces(
  terrace([0, 40, 60, 80], 3, [{ side: 'n', from: 10, to: 18, kind: 'ramp' }]),
  terrace([80, 60, 150, 104], 4, [
    { side: 'w', from: 70, to: 78, kind: 'ramp' },
    { side: 'n', from: 130, to: 138, kind: 'ledge' },
  ]),
);

/**
 * The dome's gantry (C3): a catwalk of brass along the dome's east side, two and a half above its
 * floor, where the great instruments stand. A stair at each end; halfway along, a step off into
 * the ring where the Hollow Warden waits, and the Heart of the Clock up behind it.
 */
const GANTRY = terraces(
  terrace(
    [166, -104, 182, -16],
    6.5,
    [
      { side: 'n', from: 170, to: 176, kind: 'ramp' },
      { side: 's', from: 170, to: 176, kind: 'ramp' },
      { side: 'w', from: -64, to: -56, kind: 'ledge' },
    ],
    4,
  ),
);

/** The telescope's deck in the middle hall: a stair up to the eyepiece, over the hall's floor. */
const DECK = terraces(
  terrace([52, -68, 68, -52], 3, [{ side: 'w', from: -64, to: -56, kind: 'ramp' }]),
);

/** Spark lines added in the rebuild (C3), after the others: indexes 11 and 12. */
const GANTRY_LINES = [
  // Across the gantry, either side of the Heart of the Clock.
  { a: { x: 167, z: -76 }, b: { x: 181, z: -76 }, period: 4, offset: 0 },
  { a: { x: 167, z: -44 }, b: { x: 181, z: -44 }, period: 4, offset: 2 },
];

/** The Orrery Lawn's rings: an outer square and an inner one, their gaps on different sides. */
const ORRERY = [
  // The outer ring: a gap in the north, another in the south (on a different side of centre).
  { x: -147, z: -80, w: 28, d: 2 },
  { x: -103, z: -80, w: 44, d: 2 },
  { x: -137, z: 0, w: 48, d: 2 },
  { x: -91, z: 0, w: 28, d: 2 },
  { x: -161, z: -40, w: 2, d: 82 },
  { x: -81, z: -40, w: 2, d: 82 },
  // The inner ring, its one gap in the east.
  { x: -121, z: -60, w: 40, d: 2 },
  { x: -121, z: -20, w: 40, d: 2 },
  { x: -141, z: -40, w: 2, d: 40 },
  { x: -101, z: -52, w: 2, d: 16 },
  { x: -101, z: -28, w: 2, d: 16 },
];

/**
 * The Frostglass Observatory, grown (0.53). The old Observatory is whole in the north-east (the
 * west and middle halls, the dome and its galleries); beyond it:
 *
 * - **The Orrery Lawn** (west, behind the observatory's west wall): an outdoor orrery of rings
 *   within rings, sparking orbit tracks, and the Sun Hand at its heart; south of it, a frozen
 *   skating pond.
 * - **The Frost Terraces** (south): glass terraces climbing to a lookout, the comet pond, and a
 *   trapdoor down to the Star Vault.
 */
export const FROSTGLASS_OBSERVATORY: LevelSpec = {
  ...was,
  width: OBSERVATORY_WIDTH,
  depth: OBSERVATORY_DEPTH,
  descent: { x: 160, z: 124, to: 'campaign-observatory-vault' },
  obstacles: [
    ...OBS_LEDGE.walls,
    ...was.obstacles,
    ...FROST.walls,
    ...ORRERY,
    // The observatory's west wall: open by the Kiln, and a bramble gate (below) at z 0.
    { x: -52, z: -108, w: 2, d: 64 },
    { x: -52, z: -28, w: 2, d: 44 },
    { x: -52, z: 14, w: 2, d: 12 },
    // Its south wall: open at x 0 and x 176, and a crystal gate (below) at x 100.
    { x: -26, z: 22, w: 48, d: 2 },
    { x: 46, z: 22, w: 68, d: 2 },
    { x: 140, z: 22, w: 56, d: 2 },
    ...GANTRY.walls,
    ...DECK.walls,
    // Snow drifts.
    { x: -150, z: 30, w: 8, d: 4 },
    { x: -70, z: 110, w: 10, d: 4 },
    { x: 180, z: 90, w: 6, d: 6 },
  ],
  plateaus: [
    ...OBS_LEDGE.plateaus,
    ...(was.plateaus ?? []),
    ...FROST.plateaus,
    ...GANTRY.plateaus,
    ...DECK.plateaus,
  ],
  ramps: [...OBS_LEDGE.ramps, ...(was.ramps ?? []), ...FROST.ramps, ...GANTRY.ramps, ...DECK.ramps],
  ledges: [...OBS_LEDGE.ledges, ...(was.ledges ?? []), ...FROST.ledges, ...GANTRY.ledges],
  gates: [
    ...was.gates,
    // New (0.53): the west wall's bramble gate, and the south wall's crystal gate.
    { x: -52, z: 0, w: 2, d: 16, hp: 260 },
    { x: 100, z: 22, w: 24, d: 2, hp: 260, style: 'crystal' },
    // New (C3): fuse boxes. The dome's, at the gantry's north end, feeds the gantry's lines and
    // the one across the dome floor; the orrery's, by its east ring, feeds the orbit tracks.
    { x: 177, z: -99, w: 3, d: 2, hp: 220, style: 'fuse', cuts: [6, 11, 12] },
    { x: -74, z: -60, w: 2, d: 3, hp: 200, style: 'fuse', cuts: [7, 8, 9] },
  ],
  // The skating pond and the comet pond, on the ground's own terms (0.66): shallow at the
  // margins, deep in the middle.
  water: [],
  terrain: [
    // The Orrery Lawn, sunk like a bowl in the hill so its rings are seen whole from the rim.
    { type: 'flat', x: -121, z: -40, w: 96, d: 96, height: -1.2, edge: 8 },
    {
      type: 'valley',
      path: [
        { x: -132, z: 90 },
        { x: -108, z: 90 },
      ],
      width: 22,
      depth: 1.8,
      edge: 6,
    },
    {
      type: 'valley',
      path: [
        { x: 30, z: 115 },
        { x: 50, z: 115 },
      ],
      width: 18,
      depth: 1.8,
      edge: 5,
    },
  ],
  lakes: [
    { x: -120, z: 90, w: 46, d: 28, surface: -0.2 },
    { x: 40, z: 115, w: 44, d: 24, surface: -0.2 },
  ],
  // Spark lines strung between instruments' pylons, each one guarding a find (0.66).
  coils: [
    // By the suspension spring, and over the old lamp-post by the south door.
    { a: { x: 30, z: -90 }, b: { x: 30, z: -78 }, period: 4, offset: 0 },
    { a: { x: 18, z: 2 }, b: { x: 30, z: 2 }, period: 4, offset: 2 },
    // The old Observatory's that already stood on a way home.
    { a: { x: 50, z: -90 }, b: { x: 62, z: -90 }, period: 5, offset: 1 },
    { a: { x: 50, z: -30 }, b: { x: 62, z: -30 }, period: 5, offset: 3 },
    // Across the dome's instruments: by the transit circle, the equation cam and the quadrant.
    { a: { x: 105, z: -80 }, b: { x: 105, z: -68 }, period: 4, offset: 1 },
    { a: { x: 104, z: -105 }, b: { x: 116, z: -105 }, period: 3, offset: 0 },
    { a: { x: 140, z: -35 }, b: { x: 152, z: -35 }, period: 3, offset: 2 },
    // The orrery's orbit tracks.
    { a: { x: -156, z: -14 }, b: { x: -144, z: -14 }, period: 4, offset: 0 },
    { a: { x: -96, z: -105 }, b: { x: -84, z: -105 }, period: 4, offset: 2 },
    { a: { x: -126, z: -46 }, b: { x: -126, z: -34 }, period: 5, offset: 1 },
    // A broken star lamp on the terraces.
    { a: { x: 124, z: 20 }, b: { x: 136, z: 20 }, period: 4, offset: 3 },
    ...GANTRY_LINES,
  ],
  // Each drip over a find (0.66).
  drips: [
    { x: -18, z: -87, period: 4, offset: 0 },
    { x: 62, z: -127, period: 3, offset: 1 },
    { x: 67, z: -7, period: 4, offset: 2 },
  ],
  beacons: [...(was.beacons ?? []), { x: -100, z: 40 }, { x: 60, z: 36 }, { x: 116, z: 82 }],
  blooms: [
    // (The dome's Glowcap moved off the gantry's foot.)
    ...(was.blooms ?? []).map((bloom, i) => (i === 2 ? { ...bloom, x: 158, z: -90 } : bloom)),
    { x: -170, z: 120, weight: 2, at: 120, lifetime: 80 },
    { x: 20, z: 60, weight: 3, at: 300, lifetime: 80 },
  ],
  berries: [
    ...(was.berries ?? []),
    { x: -180, z: -10, kind: 'still' },
    { x: 170, z: 40, kind: 'ember' },
  ],
  dewdrops: [...(was.dewdrops ?? []), { x: -90, z: 30 }, { x: 70, z: 50 }],
  saps: [...(was.saps ?? []), { x: -40, z: 100 }],
  treasures: [
    // Up on the corner ledge past the terraces: a Sparkling's throw away.
    { id: 'ledge-observatory', x: OBS_LEDGE.top.x, z: OBS_LEDGE.top.z, weight: 3 },
    // The old Observatory's finds, less a few moved out; two parts moved to the new grounds.
    ...was.treasures
      .filter((t) => !(t.id in MOVED) && t.id !== 'part-hour-wheel')
      .map((t) => (t.id === 'part-sun-hand' ? { ...t, x: -121, z: -40 } : t)),
    ...Object.entries(MOVED).map(([id, spot]) => ({ id, ...spot })),
    // (The Hour Wheel is below, in the Star Vault.)
    // New finds (0.53).
    { id: 'relic-30', x: -150, z: -10, weight: 2 },
    { id: 'relic-31', x: -70, z: -60, weight: 3 },
    { id: 'relic-32', x: -170, z: 20, weight: 2 },
    { id: 'relic-33', x: -20, z: 120, weight: 2 },
    { id: 'relic-34', x: 115, z: 90, weight: 3 },
    { id: 'relic-35', x: 30, z: 60, weight: 2, variant: 'dewglass' },
    { id: 'relic-36', x: 176, z: 34, weight: 3 },
  ],
  pods: [
    ...was.pods,
    { x: -170, z: -100, kind: 'spark' },
    { x: -60, z: 70, kind: 'stone' },
    { x: 140, z: 50 },
  ],
  enemies: [
    ...was.enemies.map((enemy, i) => (MOVED_BEASTS[i] ? { ...enemy, ...MOVED_BEASTS[i] } : enemy)),
    // New (0.53).
    { x: -120, z: -90, kind: 'mossback' },
    { x: -70, z: -30, kind: 'spitter' },
    { x: -110, z: -40, kind: 'shellback' },
    { x: -150, z: 100, kind: 'skitter' },
    { x: -147, z: 103, kind: 'skitter' },
    { x: -153, z: 104, kind: 'skitter' },
    { x: 30, z: 90, kind: 'ramhorn' },
    { x: 100, z: 80, kind: 'hedgehog' },
    { x: 170, z: 100, kind: 'mound', drop: 3 },
    { x: -20, z: 60, kind: 'moth' },
    // New (0.73): Glowbumbles by two of the Glowcap spots.
    { x: 14, z: 54, kind: 'bumble' },
    { x: -164, z: 114, kind: 'bumble' },
    // New (0.75): a Duskprowler on the Mossback's ground.
    { x: -104, z: -74, kind: 'prowler' },
  ],
};

/** The Star Vault's gallery (C5): a raised walk of frosted glass in the south, up a ramp. */
const VAULT_GALLERY = terraces(
  terrace([-4, 8, 14, 23], 3, [{ side: 'w', from: 12, to: 18, kind: 'ramp' }]),
);

/**
 * A vault of frosted glass, rebuilt as a puzzle (C5): the Hour Wheel lies in the chart room in
 * the north-east, its one door crossed by a spark line; the fuse box that feeds the line stands up
 * on the glass gallery to the south. Break it and the door is clear; or time a dash through.
 */
export const OBSERVATORY_VAULT: LevelSpec = {
  id: 'campaign-observatory-vault',
  stage: 0,
  side: true,
  name: 'The Star Vault',
  theme: 'cave',
  brief:
    'A vault of frosted glass under the terraces: the chart room behind a spark line, and its fuse box up on the gallery.',
  wallLook: 'glass',
  width: 72,
  depth: 46,
  dayLength: 540,
  platinumTime: 540,
  seed: 9311,
  startingWorkers: 0,
  captain: { x: -30, z: 0 },
  kiln: { x: -33, z: 0 },
  obstacles: [
    ...VAULT_GALLERY.walls,
    { x: -14, z: -8, w: 3, d: 18 },
    // The chart room's walls, with its one door in the south at x 26 to 30.
    { x: 20, z: -13.5, w: 2, d: 21 },
    { x: 23, z: -4, w: 6, d: 2 },
    { x: 33, z: -4, w: 6, d: 2 },
  ],
  plateaus: VAULT_GALLERY.plateaus,
  ramps: VAULT_GALLERY.ramps,
  ledges: VAULT_GALLERY.ledges,
  coils: [
    { a: { x: -18, z: -21 }, b: { x: -18, z: -11 }, period: 4, offset: 0 },
    { a: { x: 26, z: 16 }, b: { x: 32, z: 16 }, period: 3, offset: 1 },
    // Across the chart room's door.
    { a: { x: 26, z: -4 }, b: { x: 30, z: -4 }, period: 3, offset: 0 },
  ],
  gates: [
    // The fuse box on the gallery: broken open, the door's line goes dark.
    { x: 8, z: 20, w: 3, d: 2, hp: 120, style: 'fuse', cuts: [2] },
  ],
  beacons: [{ x: 14, z: 0 }],
  treasures: [
    { id: 'part-hour-wheel', x: 30, z: -14, weight: 4 },
    { id: 'relic-27', x: -22, z: -16, weight: 2 },
    { id: 'relic-28', x: 2, z: 16, weight: 2 },
    { id: 'relic-29', x: 30, z: 18, weight: 3 },
  ],
  pods: [],
  enemies: [
    { x: -2, z: 0, kind: 'skitter' },
    { x: 0, z: 2, kind: 'skitter' },
    { x: 28, z: 4, kind: 'spitter' },
  ],
};

/** The Observatory's part ids, in the Clock's order. */
export const OBSERVATORY_PARTS = [
  'part-star-wheel',
  'part-regulator',
  'part-cock-bridge',
  'part-suspension-spring',
  'part-moon-wheel',
  'part-hour-wheel',
  'part-equation-cam',
  'part-sun-hand',
  'part-star-hand',
  'part-heart-of-the-clock',
] as const;
