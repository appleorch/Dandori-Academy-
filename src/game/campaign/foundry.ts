import { cornerLedge, terrace, terraces } from '../world/course';
import type { LevelSpec } from '../world/levelTypes';
import type { TerrainFeature } from '../world/terrain';
import { shiftBy } from './grow';

/**
 * The Clockwork Foundry: the forge where the Great Clock was cast, at dusk, the story's third
 * section. Emberlings' ground: flame vents breathe everywhere, and the furnace floor is laid
 * with conveyor belts that carry hauls (and anyone on foot) where they run. The Foundry climbs
 * in three tiers, the casting floor at the bottom, the pattern loft on a terrace above it, and
 * the bell tower's top on a terrace above that; ramps lead up, ledges drop back down. The
 * Galewing roosts on the tower top over the last part.
 */

const TIERS = terraces(
  // The pattern loft: a broad terrace across the north, a ramp up from the casting floor.
  terrace([-70, -92, 90, -12], 4, [
    { side: 's', from: -60, to: -52, kind: 'ramp' },
    { side: 's', from: 20, to: 28, kind: 'ledge' },
  ]),
  // The tower top, standing on the loft: a ramp up from the loft, a ledge back down to it.
  terrace(
    [24, -88, 86, -44],
    8,
    [
      { side: 'w', from: -80, to: -72, kind: 'ramp' },
      { side: 's', from: 60, to: 68, kind: 'ledge' },
    ],
    4,
  ),
);

/** The Foundry as it was before it grew (0.52), in its own coordinates; moved whole below. */
const OLD = {
  id: 'campaign-foundry',
  stage: 0,
  name: 'The Clockwork Foundry',
  brief: 'The forge where the Great Clock was cast. Bring Emberlings.',
  theme: 'dusk',
  wallLook: 'brick',
  props: [
    { kind: 'gear', x: -106, z: -60, scale: 2.2, turn: 0.4 },
    { kind: 'candle', x: 106, z: 70, scale: 1.8 },
    { kind: 'pocket-watch', x: -106, z: 96, scale: 1.6, turn: 1.1 },
    { kind: 'thimble', x: 106, z: -100, scale: 1.8 },
  ],
  width: 200,
  depth: 200,
  dayLength: 540,
  platinumTime: 540,
  seed: 9201,
  startingWorkers: 10,
  captain: { x: -84, z: 82 },
  kiln: { x: -88, z: 86 },
  obstacles: [
    // The secret glade's wall.
    { x: 92, z: 96, w: 2, d: 8 },
    ...TIERS.walls,
    // Furnaces on the casting floor, each a block of brick.
    { x: -30, z: 40, w: 10, d: 10 },
    { x: 30, z: 40, w: 10, d: 10 },
    { x: 0, z: 70, w: 10, d: 8 },
    { x: 70, z: 30, w: 8, d: 12 },
    // The moulding shop's walls in the south-east, its door a crystal gate.
    { x: 50, z: 60, w: 2, d: 30 },
    { x: 76, z: 46, w: 52, d: 2 },
  ],
  plateaus: TIERS.plateaus,
  ramps: TIERS.ramps,
  ledges: TIERS.ledges,
  gates: [
    // The moulding shop's door, crystal.
    { x: 50, z: 84, w: 2, d: 18, hp: 200, style: 'crystal' },
    // The coal store under the loft's west end.
    { x: -82, z: 0, w: 14, d: 2, hp: 160 },
    // A crystal case on the loft.
    { x: -20, z: -60, w: 2, d: 12, hp: 220, style: 'crystal' },
    // The tower's iron door at the foot of its ramp, bramble-grown.
    { x: 12, z: -76, w: 2, d: 8, hp: 200 },
    // A weak stretch of wall, cracked: the way into the secret glade. Last in the
    // list, so saved stories keep every other gate's place.
    { x: 96, z: 92, w: 8, d: 2, hp: 140, style: 'hidden' },
  ],
  conveyors: [
    // The long belt home along the south of the casting floor, running west to the Kiln.
    { x: -10, z: 92, w: 120, d: 6, dx: -1, dz: 0 },
    // A belt down the middle of the floor, running south to meet it.
    { x: 0, z: 20, w: 6, d: 40, dx: 0, dz: 1 },
    // A contrary belt by the east furnace, running away from home.
    { x: 70, z: 6, w: 30, d: 6, dx: 1, dz: 0 },
  ],
  vents: [
    { x: -40, z: 30, period: 4, offset: 0 },
    { x: -20, z: 30, period: 4, offset: 2 },
    { x: 20, z: 30, period: 5, offset: 1 },
    { x: 40, z: 30, period: 5, offset: 3 },
    { x: -10, z: 60, period: 4, offset: 1 },
    { x: 10, z: 60, period: 4, offset: 3 },
    { x: 80, z: 16, period: 3, offset: 0 },
    { x: -50, z: -40, period: 4, offset: 2 },
    { x: 40, z: -30, period: 5, offset: 0 },
    { x: 60, z: -60, period: 4, offset: 1 },
  ],
  beacons: [
    { x: -40, z: 70 },
    { x: 20, z: 10 },
    { x: -40, z: -30 },
    { x: 54, z: -64 },
  ],
  blooms: [
    { x: -70, z: 50, weight: 2, at: 50, lifetime: 70 },
    { x: 40, z: -20, weight: 3, at: 230, lifetime: 70 },
    { x: 90, z: 80, weight: 3, at: 340, lifetime: 70 },
  ],
  // Berry bushes: Emberberries brew Emberbrew, Stillberries Stillwater.
  berries: [
    { x: -77, z: 66, kind: 'ember' },
    { x: -17, z: 10, kind: 'still' },
    { x: 63, z: -30, kind: 'ember' },
    { x: 83, z: 70, kind: 'still' },
  ],
  dewdrops: [
    { x: -74, z: 66 },
    { x: -20, z: 10 },
    { x: 60, z: -30 },
    { x: 80, z: 70 },
  ],
  saps: [
    { x: -60, z: 30 },
    { x: 30, z: -30 },
    { x: 90, z: 56 },
  ],
  treasures: [
    // Buried relics, under mounds with a faint sparkle.
    { id: 'buried-1', x: -70, z: 40, weight: 2, buried: true },
    { id: 'buried-2', x: 24, z: 20, weight: 2, buried: true },
    { id: 'buried-3', x: -20, z: -76, weight: 3, buried: true },
    // The secret, in the glade behind the hidden wall.
    { id: 'secret-foundry', x: 96, z: 96, weight: 2 },
    // The Great Clock's ten parts in the Foundry: its case and its face.
    { id: 'part-dial-plate', x: -60, z: 60, weight: 2 },
    { id: 'part-chapter-ring', x: -82, z: 8, weight: 3 },
    { id: 'part-motion-work', x: 20, z: 50, weight: 3 },
    { id: 'part-bezel', x: 76, z: 76, weight: 4 },
    { id: 'part-pendulum-rod', x: 90, z: 20, weight: 4 },
    { id: 'part-crutch', x: -30, z: -60, weight: 3 },
    { id: 'part-seatboard', x: 10, z: -40, weight: 5, variant: 'lodestone' },
    { id: 'part-weights', x: 60, z: -24, weight: 6 },
    { id: 'part-hand-nut', x: 40, z: -70, weight: 2 },
    { id: 'part-great-dial', x: 70, z: -80, weight: 5 },
    // Everything else the Foundry holds.
    { id: 'relic-1', x: -92, z: 50, weight: 1 },
    { id: 'relic-2', x: -70, z: 76, weight: 2 },
    { id: 'relic-3', x: -50, z: 50, weight: 2 },
    { id: 'relic-4', x: -40, z: 84, weight: 2 },
    { id: 'relic-5', x: -10, z: 50, weight: 2 },
    { id: 'relic-6', x: 14, z: 84, weight: 3 },
    { id: 'relic-7', x: 40, z: 60, weight: 2 },
    { id: 'relic-8', x: 64, z: 60, weight: 3 },
    { id: 'relic-9', x: 90, z: 64, weight: 2 },
    { id: 'relic-10', x: -60, z: 10, weight: 2 },
    { id: 'relic-11', x: -20, z: 0, weight: 3 },
    { id: 'relic-12', x: 40, z: 14, weight: 2 },
    { id: 'relic-13', x: 92, z: 0, weight: 2 },
    { id: 'relic-14', x: -92, z: 10, weight: 2 },
    { id: 'relic-15', x: -60, z: -70, weight: 2 },
    { id: 'relic-16', x: -40, z: -80, weight: 3 },
    { id: 'relic-17', x: -10, z: -30, weight: 2 },
    { id: 'relic-18', x: -8, z: -84, weight: 3 },
    { id: 'relic-19', x: 20, z: -20, weight: 2 },
    { id: 'relic-20', x: 34, z: -54, weight: 2 },
    { id: 'relic-21', x: 50, z: -84, weight: 3 },
    { id: 'relic-22', x: 80, z: -60, weight: 2 },
    { id: 'relic-23', x: 80, z: -30, weight: 2 },
    { id: 'relic-24', x: -92, z: -40, weight: 2 },
    { id: 'relic-25', x: 92, z: -96, weight: 2 },
    { id: 'relic-26', x: -30, z: 96, weight: 2, variant: 'dewglass' },
  ],
  pods: [
    { x: -76, z: 72 },
    { x: -66, z: 86 },
    { x: -50, z: 70 },
    { x: -60, z: 40, kind: 'stone' },
    { x: -40, z: 10, kind: 'stone' },
    { x: 10, z: 30 },
    { x: 30, z: 70 },
    { x: 60, z: 70, kind: 'spark' },
    { x: -50, z: -20 },
    { x: 0, z: -60, kind: 'stone' },
    { x: 70, z: -40 },
    { x: 90, z: 40, kind: 'dew' },
  ],
  enemies: [
    // The casting floor.
    { x: -50, z: 60, kind: 'mossback' },
    { x: -20, z: 70, kind: 'mound', drop: 2 },
    { x: 10, z: 40, kind: 'hedgehog' },
    { x: -10, z: 20, kind: 'spitter' },
    { x: 40, z: 76, kind: 'ramhorn' },
    { x: 80, z: 86, kind: 'shellback' },
    { x: 60, z: 30, kind: 'waspnest' },
    { x: -70, z: 20, kind: 'slug' },
    { x: 86, z: 50, kind: 'mound', reveals: 'pod' },
    // The pattern loft.
    { x: -50, z: -60, kind: 'mossback' },
    { x: -30, z: -40, kind: 'skitter' },
    { x: -28, z: -42, kind: 'skitter' },
    { x: -32, z: -42, kind: 'skitter' },
    { x: 0, z: -24, kind: 'mimic' },
    { x: 10, z: -60, kind: 'spitter' },
    { x: -60, z: -84, kind: 'mound', drop: 3 },
    { x: 80, z: -20, kind: 'hedgehog' },
    // The tower top, and its roosting boss.
    { x: 40, z: -50, kind: 'moth' },
    { x: 60, z: -76, kind: 'galewing', drop: 6, gear: 'emberMantle' },
  ],
} satisfies LevelSpec;

/** Old finds moved out to the new grounds, where they lie now (new coordinates). */
const MOVED: Record<string, { x: number; z: number; weight: number }> = {
  // To the Coal Yard.
  'relic-1': { x: -160, z: 140, weight: 1 },
  'relic-10': { x: -142, z: -22, weight: 2 },
  'relic-14': { x: -60, z: 10, weight: 2 },
  'relic-24': { x: -100, z: -40, weight: 2 },
  // To the Bell Hall and its yard.
  'relic-15': { x: 60, z: -130, weight: 2 },
  'relic-16': { x: 140, z: -84, weight: 3 },
  'relic-18': { x: -10, z: -130, weight: 3 },
  'relic-25': { x: 160, z: -140, weight: 2 },
};

/** Old beasts moved out to the new grounds, by their place in the old list. */
const MOVED_BEASTS: Record<number, { x: number; z: number }> = {
  7: { x: -120, z: 70 },
  16: { x: 120, z: -110 },
};

/** How far the old Foundry moved when it grew: to its south-east corner. */
export const FOUNDRY_SHIFT = { x: 70, z: 50 } as const;
const moved = shiftBy(FOUNDRY_SHIFT.x, FOUNDRY_SHIFT.z);
const was = moved(OLD);

export const FOUNDRY_WIDTH = 340;
export const FOUNDRY_DEPTH = 300;

/** The high corner ledge, now in the new north-west corner, over the Coal Yard. */
const FOUNDRY_LEDGE = cornerLedge(FOUNDRY_WIDTH, FOUNDRY_DEPTH, 'NW');

/** The Coal Yard's heaps: climbed by a ramp, dropped off by a ledge. */
const HEAPS = terraces(
  terrace([-150, -30, -110, 10], 4, [
    { side: 'e', from: -16, to: -8, kind: 'ramp' },
    { side: 's', from: -140, to: -132, kind: 'ledge' },
  ]),
  terrace([-96, 60, -64, 96], 3, [{ side: 'n', from: -86, to: -78, kind: 'ramp' }]),
);

/**
 * The Foundry's rebuild (0.65, ROADMAP C2):
 *
 * - **The flues.** A brick partition runs across the Bell Hall with three gaps, two flues in
 *   each, firing in turn from west to east: a wave to time a run through. The west door is the
 *   long way round them.
 * - **The belts restarted.** The mine-cart belt home along the Coal Yard and the Bell Hall's
 *   casting belt are jammed, each by a great cog wedged in its drive. Break the cog free and the
 *   belt runs again, for good.
 * - Every vent has a purpose: the rest guard finds.
 * - Slag rises in the Coal Yard.
 */
const FOUNDRY_TERRAIN: TerrainFeature[] = [
  { type: 'hill', x: -150, z: -60, radius: 14, height: 2.5 },
  { type: 'hill', x: -88, z: -92, radius: 12, height: 2 },
];

/** The flues' gaps in the Bell Hall's partition, west to east, and how long a flue's turn is. */
const FLUE_GAPS = [60, 95, 130];
const FLUE_PERIOD = 4.5;

/**
 * The Clockwork Foundry, grown (0.53). The old Foundry is whole in the south-east (its casting
 * floor, pattern loft and tower top); beyond it:
 *
 * - **The Coal Yard** (west, behind the foundry's west wall): coal heaps to climb, a mine-cart
 *   belt running home along the south, slag vents, and the way down into the Flue.
 * - **The Bell Hall** (north): the long hall where the Clock's bells were cast, pillars in rows,
 *   a belt carrying castings out of its door, and furnaces breathing between the pillars. A
 *   crystal gate in the yard wall is the Stonelings' shortcut in.
 */
export const CLOCKWORK_FOUNDRY: LevelSpec = {
  ...was,
  width: FOUNDRY_WIDTH,
  depth: FOUNDRY_DEPTH,
  // The Flue: down a coal chute in the yard.
  descent: { x: -150, z: 100, to: 'campaign-foundry-flue' },
  obstacles: [
    ...FOUNDRY_LEDGE.walls,
    ...was.obstacles,
    ...HEAPS.walls,
    // The foundry's west wall: a bramble gate at z 35 (below), and open by the Kiln.
    { x: -32, z: -10, w: 2, d: 80 },
    { x: -32, z: 80, w: 2, d: 80 },
    { x: -32, z: 142, w: 2, d: 16 },
    // The yard wall along the north: a gap at x 5, and a crystal gate (below) at x 120.
    { x: -15, z: -52, w: 30, d: 2 },
    { x: 57, z: -52, w: 94, d: 2 },
    { x: 150, z: -52, w: 40, d: 2 },
    // The Bell Hall: a door on the south, another on the west.
    { x: 95, z: -140, w: 110, d: 2 },
    { x: 40, z: -127, w: 2, d: 26 },
    { x: 40, z: -82, w: 2, d: 24 },
    { x: 150, z: -105, w: 2, d: 70 },
    { x: 65, z: -70, w: 50, d: 2 },
    { x: 125, z: -70, w: 50, d: 2 },
    // Its pillars.
    ...[60, 80, 112, 132].flatMap((x) => [
      { x, z: -122, w: 3, d: 3 },
      { x, z: -88, w: 3, d: 3 },
    ]),
    // New (0.65): the Bell Hall's partition, with a gap for each pair of flues.
    { x: 49, z: -106, w: 16, d: 2 },
    { x: 77.5, z: -106, w: 29, d: 2 },
    { x: 112.5, z: -106, w: 29, d: 2 },
    { x: 141, z: -106, w: 16, d: 2 },
    // Slag lumps in the Coal Yard.
    { x: -120, z: 50, w: 6, d: 6 },
    { x: -70, z: -20, w: 5, d: 5 },
  ],
  terrain: FOUNDRY_TERRAIN,
  plateaus: [...FOUNDRY_LEDGE.plateaus, ...(was.plateaus ?? []), ...HEAPS.plateaus],
  ramps: [...FOUNDRY_LEDGE.ramps, ...(was.ramps ?? []), ...HEAPS.ramps],
  ledges: [...FOUNDRY_LEDGE.ledges, ...(was.ledges ?? []), ...HEAPS.ledges],
  gates: [
    ...was.gates,
    // New (0.53): the west wall's bramble gate into the Coal Yard.
    { x: -32, z: 35, w: 2, d: 10, hp: 260 },
    // The crystal gate in the yard wall, in front of the Bell Hall.
    { x: 120, z: -52, w: 20, d: 2, hp: 240, style: 'crystal' },
    // New (0.65): the jammed cogs. The first holds the mine-cart belt home (belt 3), the second
    // the Bell Hall's casting belt (belt 4).
    { x: -42, z: 122, w: 6, d: 3, hp: 150, style: 'jam', starts: [3] },
    { x: 95, z: -131, w: 6, d: 3, hp: 180, style: 'jam', starts: [4] },
  ],
  conveyors: [
    ...(was.conveyors ?? []),
    // The mine-cart belt home along the yard's south, east towards the Kiln: jammed (0.65).
    { x: -100, z: 130, w: 120, d: 6, dx: 1, dz: 0, stopped: true },
    // Castings carried out of the Bell Hall's south door: jammed (0.65).
    { x: 95, z: -98, w: 6, d: 50, dx: 0, dz: 1, stopped: true },
  ],
  // Every vent with a purpose (0.65): the old casting floor's that lie on its ways home stay,
  // the rest moved beside finds, and the Bell Hall's flues fire in turn across its partition.
  vents: [
    { x: 22, z: 97, period: 4, offset: 0 },
    { x: 50, z: 80, period: 4, offset: 2 },
    { x: 92, z: 73, period: 4, offset: 1 },
    { x: 108, z: 67, period: 5, offset: 3 },
    { x: 60, z: 104, period: 4, offset: 2 },
    { x: 80, z: 110, period: 4, offset: 0 },
    { x: 150, z: 66, period: 3, offset: 1 },
    { x: 88, z: 27, period: 4, offset: 1 },
    { x: 147, z: 22, period: 5, offset: 2 },
    { x: 130, z: -10, period: 4, offset: 3 },
    { x: -157, z: 43, period: 4, offset: 0 },
    { x: -84, z: 81, period: 5, offset: 2 },
    { x: -62, z: 13, period: 4, offset: 1 },
    { x: -97, z: -37, period: 3, offset: 2 },
    ...FLUE_GAPS.flatMap((x, i) =>
      [-1.5, 1.5].map((dx) => ({
        x: x + dx,
        z: -106,
        period: FLUE_PERIOD,
        offset: (i * FLUE_PERIOD) / 3,
      })),
    ),
  ],
  beacons: [...(was.beacons ?? []), { x: -100, z: 40 }, { x: -130, z: 112 }, { x: 104, z: -112 }],
  blooms: [
    ...(was.blooms ?? []),
    { x: -150, z: -120, weight: 2, at: 100, lifetime: 80 },
    { x: 20, z: -100, weight: 3, at: 260, lifetime: 80 },
  ],
  berries: [
    ...(was.berries ?? []),
    { x: -150, z: 60, kind: 'ember' },
    { x: 0, z: -120, kind: 'still' },
  ],
  dewdrops: [...(was.dewdrops ?? []), { x: -100, z: 110 }, { x: 160, z: -60 }],
  saps: [...(was.saps ?? []), { x: -60, z: 100 }],
  treasures: [
    // Up on the corner ledge over the Coal Yard: a Sparkling's throw away.
    { id: 'ledge-foundry', x: FOUNDRY_LEDGE.top.x, z: FOUNDRY_LEDGE.top.z, weight: 3 },
    // The old Foundry's finds, less a few moved out; two parts moved to the new grounds.
    ...was.treasures
      .filter((t) => !(t.id in MOVED) && t.id !== 'part-crutch')
      .map((t) =>
        t.id === 'part-dial-plate'
          ? { ...t, x: -130, z: -10 }
          : t.id === 'part-hand-nut'
            ? { ...t, x: 132, z: -130 }
            : t,
      ),
    ...Object.entries(MOVED).map(([id, spot]) => ({ id, ...spot })),
    // (The Crutch is below, in the Flue.)
    // New finds (0.53).
    { id: 'relic-30', x: -160, z: 40, weight: 2 },
    { id: 'relic-31', x: -80, z: 78, weight: 3 },
    { id: 'relic-32', x: -50, z: 140, weight: 2 },
    { id: 'relic-33', x: 70, z: -90, weight: 3 },
    { id: 'relic-34', x: 104, z: -126, weight: 2 },
    { id: 'relic-35', x: 160, z: -100, weight: 2 },
    { id: 'relic-36', x: -150, z: -90, weight: 2 },
  ],
  pods: [
    ...was.pods,
    { x: -140, z: 140 },
    { x: -100, z: 0, kind: 'stone' },
    { x: 20, z: -80, kind: 'spark' },
  ],
  enemies: [
    ...was.enemies.map((enemy, i) => (MOVED_BEASTS[i] ? { ...enemy, ...MOVED_BEASTS[i] } : enemy)),
    // New (0.53).
    { x: -120, z: 10, kind: 'mossback' },
    { x: -80, z: 76, kind: 'spitter' },
    { x: -140, z: 30, kind: 'skitter' },
    { x: -138, z: 33, kind: 'skitter' },
    { x: -142, z: 34, kind: 'skitter' },
    { x: -60, z: 120, kind: 'mound', drop: 2 },
    { x: 96, z: -120, kind: 'ramhorn' },
    { x: 70, z: -128, kind: 'shellback' },
    { x: 0, z: -100, kind: 'moth' },
    { x: 160, z: -70, kind: 'waspnest' },
    // New (0.74): Lugbeetles by two of the berry bushes.
    { x: 0, z: 110, kind: 'lugbeetle' },
    { x: 58, z: 64, kind: 'lugbeetle' },
  ],
};

/**
 * The Flue's climb (C5): a broad ledge of brickwork up a ramp from the west, and on it the flue's
 * high mouth, up a second ramp; from the top only a drop back to the ledge. The vents breathe in
 * turn at the foot of the first ramp and where the drop lands, like a shaft drawing.
 */
const FLUE_CLIMB = terraces(
  terrace([16, 4, 36, 23], 2, [{ side: 'w', from: 8, to: 14, kind: 'ramp' }]),
  terrace(
    [26, 10, 36, 23],
    4,
    [
      { side: 'w', from: 16, to: 22, kind: 'ramp' },
      { side: 'n', from: 28, to: 34, kind: 'ledge' },
    ],
    2,
  ),
);

/**
 * The foundry's old flue, rebuilt as a puzzle (C5): the Crutch lies at the flue's high mouth, two
 * ramps up through vents that breathe in turn, so a squad climbs between the gusts.
 */
export const FOUNDRY_FLUE: LevelSpec = {
  id: 'campaign-foundry-flue',
  stage: 0,
  side: true,
  name: 'The Flue',
  theme: 'cave',
  brief:
    'The foundry’s old flue, down the coal chute: a climb of brickwork up to its high mouth, through vents that breathe in turn.',
  wallLook: 'brick',
  width: 72,
  depth: 46,
  dayLength: 540,
  platinumTime: 540,
  seed: 9211,
  startingWorkers: 0,
  captain: { x: -30, z: 0 },
  kiln: { x: -33, z: 0 },
  obstacles: [...FLUE_CLIMB.walls, { x: -12, z: -10, w: 3, d: 22 }, { x: 22, z: -10, w: 3, d: 18 }],
  plateaus: FLUE_CLIMB.plateaus,
  ramps: FLUE_CLIMB.ramps,
  ledges: FLUE_CLIMB.ledges,
  vents: [
    { x: 10, z: -15, period: 4, offset: 0 },
    { x: 12, z: 11, period: 4, offset: 1 },
    { x: 31, z: 7, period: 4, offset: 3 },
  ],
  conveyors: [{ x: 0, z: -18, w: 30, d: 4, dx: -1, dz: 0 }],
  beacons: [{ x: 8, z: -2 }],
  treasures: [
    { id: 'part-crutch', x: 31, z: 17, weight: 3 },
    { id: 'relic-27', x: -20, z: 16, weight: 2 },
    { id: 'relic-28', x: 14, z: -16, weight: 2 },
    { id: 'relic-29', x: 30, z: -14, weight: 3 },
  ],
  pods: [],
  enemies: [
    { x: -2, z: 16, kind: 'skitter' },
    { x: -4, z: 18, kind: 'skitter' },
    { x: 20, z: 8, kind: 'spitter' },
  ],
};

/** The Foundry's part ids, in the Clock's order. */
export const FOUNDRY_PARTS = [
  'part-dial-plate',
  'part-chapter-ring',
  'part-motion-work',
  'part-bezel',
  'part-pendulum-rod',
  'part-crutch',
  'part-seatboard',
  'part-weights',
  'part-hand-nut',
  'part-great-dial',
] as const;
