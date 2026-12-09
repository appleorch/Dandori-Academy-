import type { LevelSpec } from '../world/levelTypes';
import type { TerrainFeature } from '../world/terrain';
import { shiftBy } from './grow';
import { terrace, terraces } from '../world/course';

/**
 * The Wild Quad, rebuilt larger (0.53): the overgrown quadrangle outside the Academy's east gate.
 *
 * The old Quad is still here, whole, in the north-west: the Kiln's lawn, the hedge garden, the lily
 * pond, the river with its two bridges and ford, and the terraces with the crystal vault. Around it
 * the grounds open out into three new places, each with its own character and its own pace:
 *
 * - **The Sunken Lane** (south-west): behind a long garden wall, a lane of old trunks running down
 *   to a quiet clearing, a hollow log to crawl through, the corner ledge only a Sparkling's throw
 *   reaches, and a garden incinerator that only Emberlings walk past.
 * - **The Greenhouse** (east): a broken glasshouse of planter aisles, sprinklers and sparking
 *   lamp-wire, entered by an open archway or, for Stonelings, through a cracked pane.
 * - **The Bowling Green** (south-east): open lawn, room to breathe, round a boating lake with an
 *   island to bridge, and a boathouse whose trapdoor leads down to the old Ice House.
 *
 * Every list keeps the old Quad's entries first and in their old order (saves record what is done
 * by place in these lists); everything new is added after them. The old Quad's ground is moved
 * whole by `QUAD_SHIFT`, so it keeps its corner of the map and the edges its lawn and glade use.
 */

/** How far the old Quad's ground moved when the Quad grew: west and north, to its corner. */
export const QUAD_SHIFT = { x: -70, z: -50 } as const;

export const QUAD_WIDTH = 340;
export const QUAD_DEPTH = 240;

/** Moves the old Quad's points to where they are now. */
const shifted = shiftBy(QUAD_SHIFT.x, QUAD_SHIFT.z);

/** A point of the old Quad, where it is now. */
const at = (x: number, z: number) => ({ x: x + QUAD_SHIFT.x, z: z + QUAD_SHIFT.z });

/**
 * The corner ledge at the foot of the Sunken Lane: two stone tiers, 3 and 6 high, in the
 * south-west corner. The Chime Hammer sits on the top tier: a Sparkling's throw from the
 * ground, and carried down a tier at a time.
 */
const LEDGE = { top: { x: -166, z: 116 } } as const;

/**
 * The Quad's ground (0.57): the land itself, which the rules read. Absolute coordinates.
 *
 * - The Kiln's lawn, with a knoll beside it to look east from.
 * - The river: a real valley down the old Quad, deep in its pools, a shallow ford at its south
 *   end, and dry strips under its two bridge sites (water until the bridges are built).
 * - The lily pond: a basin, deep in the middle where the Pendulum lies, held back on its east
 *   side by a sluice. Break the sluice and the pond drains to its shallows.
 * - The hedge garden: sunk a step below the lawn.
 * - The old terraces: the high terrace a sheer cliff six high, climbed by a long stair cut along
 *   its west face, with a step down off its south edge (a shortcut back to the vault); the rose
 *   terrace a lower cliff with a ramp up from the north.
 * - The Sunken Lane: a broad cutting between its banks, its ditch a deep slot in the floor, and
 *   the corner ledge's two tiers in the far south-west.
 * - The Bowling Green: rolling lawn, a knoll in the east, and the boating lake, a ring of deep
 *   water round its island with beaches on the far shore.
 */
const QUAD_TERRAIN: TerrainFeature[] = [
  // The Kiln's knoll.
  { type: 'hill', x: -146, z: -78, radius: 10, height: 2.4 },
  // A soft rise in the middle field, east of the river.
  { type: 'hill', x: -32, z: -44, radius: 11, height: 1.6 },
  // The river's valley, north to south, and its ford.
  {
    type: 'valley',
    path: [
      { x: -58, z: -124 },
      { x: -55, z: -92 },
      { x: -57, z: -62 },
      { x: -55, z: -30 },
      { x: -56, z: 4 },
      { x: -60, z: 18 },
    ],
    width: 10,
    depth: 2.2,
    edge: 3.5,
  },
  { type: 'flat', x: -56, z: 13, w: 12, d: 10, height: -0.55, edge: 3 },
  // Under the river's bridge sites: level with the water, so a built bridge stands on dry ground.
  { type: 'flat', x: -56, z: -68, w: 10, d: 8, height: -0.26 },
  { type: 'flat', x: -56, z: -28, w: 10, d: 8, height: -0.26 },
  // The lily pond, and the channel from its sluice down to the river.
  { type: 'basin', x: -96, z: -14, radius: 13, depth: 2, edge: 7 },
  {
    type: 'valley',
    path: [
      { x: -82, z: -12 },
      { x: -60, z: -12 },
    ],
    width: 5,
    depth: 1.1,
    edge: 2,
  },
  // The hedge garden, sunk a step.
  { type: 'flat', x: -91, z: -90, w: 52, d: 18, height: -1, edge: 3 },
  // The high terrace: a sheer cliff, its stair along the west face, a step off its south edge.
  { type: 'mesa', x: 6, z: -93, w: 40, d: 38, height: 6 },
  { type: 'slope', x: -16.5, z: -94, w: 5, d: 32, from: 0, to: 6, dx: 0, dz: -1 },
  { type: 'mesa', x: 17, z: -71, w: 10, d: 6, height: 3 },
  // The rose terrace and its north ramp.
  { type: 'mesa', x: 8, z: -8, w: 36, d: 40, height: 3.5 },
  { type: 'slope', x: -1, z: -31, w: 6, d: 6, from: 0, to: 3.5, dx: 0, dz: 1 },
  // The Sunken Lane's cutting, its ditch, and the corner ledge's tiers.
  {
    type: 'valley',
    path: [
      { x: -131, z: 26 },
      { x: -131, z: 108 },
    ],
    width: 30,
    depth: 1.6,
    edge: 10,
  },
  {
    type: 'valley',
    path: [
      { x: -132, z: 61 },
      { x: -132, z: 83 },
    ],
    width: 6,
    depth: 3,
    edge: 2,
  },
  { type: 'mesa', x: -160, z: 110, w: 20, d: 20, height: 3 },
  { type: 'mesa', x: -166, z: 116, w: 8, d: 8, height: 6 },
  // The Bowling Green: a knoll in the east, a rise by the sundial.
  { type: 'hill', x: 146, z: 18, radius: 16, height: 2.6 },
  { type: 'hill', x: -2, z: 96, radius: 14, height: 1.4 },
  // The boating lake: a ring of deep water round its island, beaches on the outer shore.
  {
    type: 'valley',
    path: [
      { x: 66, z: 50 },
      { x: 126, z: 50 },
      { x: 126, z: 104 },
      { x: 66, z: 104 },
      { x: 66, z: 50 },
    ],
    width: 12,
    depth: 2.2,
    edge: 5,
  },
  { type: 'hill', x: 96, z: 77, radius: 18, height: 1.2 },
  { type: 'flat', x: 66, z: 77, w: 14, d: 6, height: -0.26 },
];

/** The Quad's water: the river, the lily pond and the boating lake. */
const QUAD_LAKES = [
  { x: -56, z: -52, w: 22, d: 146, surface: -0.2 },
  { x: -96, z: -14, w: 30, d: 30, surface: -0.15 },
  { x: 96, z: 77, w: 84, d: 78, surface: -0.2 },
  // The lane's ditch.
  { x: -132, z: 72, w: 10, d: 30, surface: -1.8 },
];

/** The old Quad's walls, moved (its corner ledge was rebuilt in the new corner). */
const OLD_WALLS = shifted([
  // The secret glade's wall.
  { x: -92, z: -66, w: 2, d: 8 },
  // The hedge garden: walled on every side, its way in a bramble gate on the south.
  { x: -41, z: -30, w: 18, d: 2 },
  { x: -8, z: -30, w: 32, d: 2 },
  { x: -50, z: -50, w: 2, d: 40 },
  { x: 8, z: -50, w: 2, d: 40 },
  { x: -34, z: -46, w: 2, d: 24 },
  { x: -14, z: -54, w: 2, d: 28 },
  // The crystal vault between the terraces.
  { x: 60, z: -8, w: 2, d: 16 },
  { x: 79, z: -16, w: 44, d: 2 },
  { x: 79, z: 12, w: 44, d: 2 },
  // Old stones on the lawn and the meadow.
  { x: -56, z: -14, w: 4, d: 4 },
  { x: -46, z: 8, w: 4, d: 6 },
  { x: 36, z: 14, w: 3, d: 3 },
  { x: 30, z: -26, w: 3, d: 3 },
]);

/** The walls between the old Quad and the new grounds, and the new grounds' own. */
const NEW_WALLS = [
  // The long garden wall between the old Quad and the Sunken Lane: a bramble gate at x -130
  // (a gate, below) and a narrow gap at x -60.
  { x: -150, z: 22, w: 40, d: 2 },
  { x: -95, z: 22, w: 54, d: 2 },
  { x: -45, z: 22, w: 24, d: 2 },
  // The lane's east hedge, with a gap into the Bowling Green at z 72.
  { x: -32, z: 44, w: 2, d: 42 },
  { x: -32, z: 100, w: 2, d: 40 },
  // The trunks down the lane, in two rows.
  ...[38, 58, 78, 98].flatMap((z) => [
    { x: -150, z, w: 3, d: 3 },
    { x: -112, z: z + 8, w: 3, d: 3 },
  ]),
  // The hollow log: a tunnel crawled through to the clearing.
  { x: -84, z: 54, w: 28, d: 2 },
  { x: -84, z: 62, w: 28, d: 2 },
  // The fallen bench at the clearing's edge.
  { x: -60, z: 88, w: 14, d: 3 },
  // The hedge between the old Quad and the Greenhouse grounds: an archway at z -28, and a
  // cracked pane (a gate, below) at z -88.
  { x: 32, z: -108, w: 2, d: 24 },
  { x: 32, z: -62, w: 2, d: 42 },
  { x: 32, z: -16, w: 2, d: 8 },
  // The glasshouse: its frame, with an open door on the south and a cracked pane on the west.
  { x: 100, z: -110, w: 100, d: 2 },
  { x: 50, z: -95, w: 2, d: 30 },
  { x: 50, z: -50, w: 2, d: 40 },
  { x: 150, z: -70, w: 2, d: 82 },
  { x: 70, z: -30, w: 42, d: 2 },
  { x: 132, z: -30, w: 38, d: 2 },
  // Its planters, in rows with aisles between.
  { x: 92, z: -96, w: 40, d: 3 },
  { x: 108, z: -80, w: 40, d: 3 },
  { x: 92, z: -64, w: 40, d: 3 },
  { x: 108, z: -48, w: 40, d: 3 },
  // The potting shed behind the glasshouse.
  { x: 160, z: -100, w: 2, d: 14 },
  // The boathouse on the lake's west shore: three walls, open to the water.
  { x: 30, z: 92, w: 20, d: 2 },
  { x: 30, z: 112, w: 20, d: 2 },
  { x: 20, z: 102, w: 2, d: 22 },
  // The gazebo's posts on the green.
  { x: 4, z: 34, w: 2, d: 2 },
  { x: 16, z: 34, w: 2, d: 2 },
  { x: 4, z: 46, w: 2, d: 2 },
  { x: 16, z: 46, w: 2, d: 2 },
  // A stone sundial on the green.
  { x: -6, z: 80, w: 4, d: 4 },
];

export const WILD_QUAD: LevelSpec = {
  id: 'campaign-quad',
  stage: 0,
  name: 'The Wild Quad',
  brief:
    'The overgrown quadrangle beyond the east gate, where the beasts carried most of the Great Clock.',
  theme: 'meadow',
  width: QUAD_WIDTH,
  depth: QUAD_DEPTH,
  dayLength: 540,
  platinumTime: 540,
  seed: 9001,
  startingWorkers: 10,
  captain: at(-78, 2),
  kiln: at(-82, 0),
  // The boathouse's trapdoor, down to the old Ice House.
  descent: { x: 28, z: 104, to: 'campaign-quad-icehouse' },
  obstacles: [...OLD_WALLS, ...NEW_WALLS],
  terrain: QUAD_TERRAIN,
  lakes: QUAD_LAKES,
  gates: [
    ...shifted([
      { x: -28, z: -30, w: 8, d: 2, hp: 200 },
      { x: 60, z: 6, w: 2, d: 12, hp: 220, style: 'crystal' as const },
      // A weak stretch of wall, cracked: the way into the secret glade.
      { x: -96, z: -62, w: 8, d: 2, hp: 140, style: 'hidden' as const },
    ]),
    // New (0.53), after the old ones: the garden wall's bramble gate into the Sunken Lane.
    { x: -126, z: 22, w: 8, d: 2, hp: 320 },
    // The cracked pane into the Greenhouse grounds: Stonelings' shortcut.
    { x: 32, z: -88, w: 2, d: 16, hp: 240, style: 'crystal' },
    // The glasshouse's west pane.
    { x: 50, z: -72, w: 2, d: 14, hp: 200, style: 'crystal' },
    // New (0.57): the lily pond's sluice. Broken open, the pond drains to its shallows, and the
    // Pendulum in its middle can be lifted by anyone.
    { x: -81, z: -12, w: 2, d: 7, hp: 160, style: 'sluice', drains: { lake: 1, to: -1.75 } },
  ],
  bridges: [
    ...shifted([
      { x: 14, z: -18, w: 10, d: 8, bank: { x: 6.5, z: -18 }, needs: 2 },
      { x: 14, z: 22, w: 10, d: 8, bank: { x: 6.5, z: 22 }, needs: 3 },
    ]),
    // The island's bridge, over the lake's west arm.
    { x: 66, z: 77, w: 14, d: 6, bank: { x: 57, z: 77 }, needs: 4 },
  ],
  logs: [
    ...shifted([
      { x: -40, z: -20 },
      { x: -10, z: -12 },
      { x: -28, z: 14 },
      { x: 0, z: 10 },
      { x: -4, z: -24 },
    ]),
    // Fallen branches on the green, for the island's bridge.
    { x: 20, z: 60 },
    { x: 40, z: 30 },
    { x: 2, z: 100 },
    { x: 46, z: 70 },
  ],
  beacons: [
    ...shifted([
      { x: -24, z: -40 },
      { x: -4, z: 30 },
      { x: 26, z: 6 },
      { x: 70, z: 0 },
    ]),
    // The gazebo, the lane's clearing, and the potting shed.
    { x: 10, z: 40 },
    { x: -70, z: 100 },
    { x: 162, z: -78 },
  ],
  // Every hazard has a source and a purpose (ROADMAP pillar 3).
  vents: [
    ...shifted([
      // The glade's two old braziers, either side of the Crown Wheel.
      { x: -74, z: -60, period: 5, offset: 1, source: 'brazier' as const },
      { x: -62, z: -56, period: 4, offset: 3, source: 'brazier' as const },
      // A grate at the foot of the high terrace's stair.
      { x: 46, z: -32, period: 4, offset: 0 },
    ]),
    // The garden incinerator, burning beside the Winding Key in the lane's clearing.
    { x: -84, z: 99, period: 4, offset: 2, source: 'incinerator' },
    { x: -72, z: 98, period: 5, offset: 0, source: 'incinerator' },
  ],
  coils: [
    // The lamp-wire snapped across the narrow gap in the garden wall.
    { a: { x: -69, z: 24 }, b: { x: -56, z: 24 }, period: 4, offset: 2, source: 'lampWire' },
    // An old wire fence strung across the high terrace's stair, near its top.
    { a: { x: -20, z: -104 }, b: { x: -13, z: -104 }, period: 5, offset: 0, source: 'fence' },
    // The glasshouse's broken lamp-wire, across its west and east corridors.
    { a: { x: 51, z: -100 }, b: { x: 71, z: -100 }, period: 4, offset: 1, source: 'lampWire' },
    { a: { x: 129, z: -58 }, b: { x: 149, z: -58 }, period: 5, offset: 3, source: 'lampWire' },
  ],
  drips: [
    // A willow over the river's ford: its drips fall across the crossing.
    { x: -56, z: 6, period: 4, offset: 0 },
    { x: -56, z: 9.5, period: 4, offset: 2 },
    { x: -56, z: 13, period: 3, offset: 1 },
    // The rose terrace's broken gutter, over its ramp.
    { x: -4, z: -32, period: 4, offset: 1, source: 'gutter' },
    { x: 2, z: -32, period: 4, offset: 3, source: 'gutter' },
    // The glasshouse's sprinklers, a line across the middle of each aisle.
    { x: 100, z: -93.2, period: 4, offset: 0, source: 'pipe' },
    { x: 100, z: -76.6, period: 4, offset: 2, source: 'pipe' },
    { x: 100, z: -60.6, period: 3, offset: 1, source: 'pipe' },
    // New (0.57): the rest of the ford's willow, and of each sprinkler line.
    { x: -56, z: 16.5, period: 4, offset: 3 },
    { x: -56, z: 20, period: 3, offset: 2 },
    { x: 100, z: -90, period: 4, offset: 1, source: 'pipe' },
    { x: 100, z: -86.8, period: 4, offset: 2, source: 'pipe' },
    { x: 100, z: -83.6, period: 4, offset: 3, source: 'pipe' },
    { x: 100, z: -73.4, period: 4, offset: 3, source: 'pipe' },
    { x: 100, z: -70.2, period: 4, offset: 0, source: 'pipe' },
    { x: 100, z: -67, period: 4, offset: 1, source: 'pipe' },
    { x: 100, z: -57.4, period: 3, offset: 2, source: 'pipe' },
    { x: 100, z: -54.2, period: 3, offset: 0, source: 'pipe' },
    { x: 100, z: -51, period: 3, offset: 1.5, source: 'pipe' },
  ],
  blooms: [
    ...shifted([
      { x: -56, z: 22, weight: 2, at: 40, lifetime: 70 },
      { x: -20, z: -20, weight: 3, at: 200, lifetime: 70 },
      { x: 32, z: -16, weight: 3, at: 320, lifetime: 70 },
    ]),
    // Flowerbeds in the lane, and on the green.
    { x: -136, z: 104, weight: 2, at: 120, lifetime: 80 },
    { x: 40, z: 50, weight: 3, at: 260, lifetime: 80 },
  ],
  berries: [
    ...shifted([
      { x: -65, z: 14, kind: 'ember' as const },
      { x: -23, z: -40, kind: 'still' as const },
      { x: 31, z: 30, kind: 'ember' as const },
      { x: 76, z: -3, kind: 'still' as const },
    ]),
    { x: -100, z: 40, kind: 'ember' },
    { x: 140, z: 20, kind: 'still' },
  ],
  dewdrops: [
    ...shifted([
      { x: -62, z: 14 },
      { x: -41, z: 4 },
      { x: -20, z: -40 },
      { x: 28, z: 30 },
      { x: 73, z: -3 },
    ]),
    { x: -76, z: 100 },
    { x: 96, z: -20 },
    { x: 10, z: 44 },
  ],
  saps: [
    ...shifted([
      { x: -44, z: 0 },
      { x: -44, z: -66 },
      { x: 70, z: -6 },
    ]),
    { x: 150, z: 60 },
  ],
  treasures: [
    // The Chime Hammer, up on the corner ledge at the foot of the lane: a Sparkling's throw away.
    { id: 'part-chime-hammer', x: LEDGE.top.x, z: LEDGE.top.z, weight: 2 },
    ...shifted([
      // Buried relics, under mounds with a faint sparkle.
      { id: 'buried-1', x: -50, z: 40, weight: 2, buried: true },
      { id: 'buried-2', x: 0, z: -4, weight: 2, buried: true },
      { id: 'buried-3', x: 66, z: 20, weight: 3, buried: true },
      // The secret, in the glade behind the hidden wall.
      { id: 'secret-quad', x: -96, z: -67, weight: 2 },
      // The Great Clock's parts still in the old Quad.
      { id: 'part-mainspring', x: -62, z: -34, weight: 3 },
      { id: 'part-escapement', x: -4, z: -60, weight: 4 },
      { id: 'part-pendulum', x: -26, z: 40, weight: 3 },
      { id: 'part-crown-wheel', x: -74, z: -58, weight: 2 },
      { id: 'part-hour-hand', x: 40, z: -2, weight: 4 },
      { id: 'part-balance-wheel', x: 84, z: -2, weight: 4 },
      { id: 'part-fusee', x: 88, z: -52, weight: 4 },
    ]),
    // Parts moved out to the new grounds.
    // The Bell Housing, a crawling Lodestone, on the lake's island: bridge it, or wade.
    { id: 'part-bell-housing', x: 96, z: 77, weight: 6, variant: 'lodestone' },
    // The Winding Key, at the end of the lane, in the clearing past the hollow log.
    { id: 'part-winding-key', x: -78, z: 104, weight: 3 },
    // The Minute Hand, Dewglass, at the far end of the glasshouse's last aisle.
    { id: 'part-minute-hand', x: 140, z: -40, weight: 3, variant: 'dewglass' },
    // (The Moon Dial is below, in the Ice House.)
    // The old Quad's other relics: fewer now on its lawn and meadow, the rest moved out.
    ...shifted([
      { id: 'relic-1', x: -70, z: -14, weight: 1 },
      { id: 'relic-2', x: -66, z: 16, weight: 2 },
      { id: 'relic-4', x: -90, z: -40, weight: 1 },
      { id: 'relic-6', x: -62, z: -54, weight: 2 },
      { id: 'relic-8', x: -42, z: -60, weight: 2 },
      { id: 'relic-9', x: -24, z: -46, weight: 3 },
      { id: 'relic-11', x: -34, z: 30, weight: 2 },
      { id: 'relic-14', x: -30, z: -12, weight: 3 },
      { id: 'relic-18', x: 46, z: -30, weight: 2 },
    ]),
    // Moved to the Sunken Lane.
    { id: 'relic-3', x: -160, z: 48, weight: 2 },
    { id: 'relic-5', x: -122, z: 86, weight: 2 },
    { id: 'relic-7', x: -84, z: 58, weight: 1 },
    { id: 'relic-10', x: -48, z: 112, weight: 2 },
    // Moved to the Greenhouse.
    { id: 'relic-12', x: 68, z: -96, weight: 2 },
    { id: 'relic-13', x: 128, z: -88, weight: 3 },
    { id: 'relic-15', x: 94, z: -40, weight: 4 },
    { id: 'relic-16', x: 164, z: -112, weight: 3 },
    // Moved to the Bowling Green.
    { id: 'relic-17', x: 10, z: 54, weight: 4 },
    { id: 'relic-19', x: 150, z: 30, weight: 3 },
    { id: 'relic-20', x: -6, z: 92, weight: 3 },
    { id: 'relic-21', x: 160, z: 112, weight: 2 },
    { id: 'relic-22', x: 52, z: 18, weight: 2 },
    // New finds (0.53).
    { id: 'relic-23', x: -140, z: 112, weight: 3 },
    { id: 'relic-24', x: 120, z: -64, weight: 2 },
    { id: 'relic-25', x: 140, z: 0, weight: 5 },
    { id: 'relic-26', x: 158, z: -16, weight: 2 },
  ],
  pods: [
    ...shifted([
      { x: -74, z: -20 },
      { x: -72, z: 22 },
      { x: -60, z: -6 },
      { x: -44, z: -50, kind: 'spark' as const },
      { x: -40, z: -38, kind: 'spark' as const },
      { x: -46, z: 20, kind: 'dew' as const },
      { x: -8, z: 52, kind: 'dew' as const },
      { x: -40, z: -4 },
      { x: 26, z: -30 },
      { x: 88, z: 26, kind: 'stone' as const },
      { x: 92, z: 36, kind: 'stone' as const },
      { x: 50, z: 10, kind: 'stone' as const },
    ]),
    // New (0.53).
    { x: -140, z: 30 },
    { x: 26, z: 70, kind: 'dew' },
    { x: 90, z: -20, kind: 'spark' },
  ],
  enemies: [
    // The old Quad's beasts, in their old order (some moved out to the new grounds).
    // The lawn's edge: just beyond the guided morning's fence.
    ...shifted([
      { x: -40, z: -26, kind: 'mossback' as const },
      { x: -86, z: -28, kind: 'mound' as const, reveals: 'pod' as const },
      { x: -64, z: 30, kind: 'mound' as const, drop: 2 },
      { x: -92, z: 14, kind: 'mound' as const, reveals: 'sap' as const },
      // The hedge garden.
      { x: -6, z: -46, kind: 'skitter' as const },
      { x: -4, z: -48, kind: 'skitter' as const },
      { x: -8, z: -49, kind: 'skitter' as const },
      { x: -40, z: -64, kind: 'mossback' as const },
      { x: -8, z: -36, kind: 'mound' as const, reveals: 'pod' as const },
      // The middle field and the pond.
      { x: -20, z: -4, kind: 'ramhorn' as const },
      { x: -36, z: 8, kind: 'mound' as const, reveals: 'pod' as const },
      { x: -6, z: 14, kind: 'mound' as const, drop: 3 },
      { x: -42, z: 58, kind: 'mossback' as const },
      // Over the river.
      { x: 34, z: -10, kind: 'mossback' as const },
      { x: 32, z: 32, kind: 'mossback' as const },
      { x: 46, z: 46, kind: 'spitter' as const },
    ]),
    // Moved: the ramhorn and the skitter pack to the Bowling Green and the Greenhouse.
    { x: 30, z: 70, kind: 'ramhorn' },
    { x: 100, z: -88, kind: 'skitter' },
    { x: 102, z: -86, kind: 'skitter' },
    { x: 98, z: -85, kind: 'skitter' },
    // The terraces and the vault.
    ...shifted([
      { x: 76, z: -44, kind: 'gravelmaw' as const, drop: 6, gear: 'insulatedBoots' as const },
    ]),
    { x: 120, z: 26, kind: 'skitter' },
    { x: 123, z: 29, kind: 'skitter' },
    ...shifted([
      { x: 86, z: 4, kind: 'spitter' as const },
      { x: -42, z: 30, kind: 'moth' as const },
      { x: -30, z: -20, kind: 'grub' as const },
      { x: 50, z: -40, kind: 'shellback' as const },
      { x: -10, z: 40, kind: 'slug' as const },
      { x: 11, z: -50, kind: 'newt' as const },
    ]),
    // Moved: the hedgehog to the lane, the mimic to the green, the wasp nest to the potting shed.
    { x: -124, z: 60, kind: 'hedgehog' },
    { x: 104, z: 22, kind: 'mimic' },
    { x: 166, z: -94, kind: 'waspnest' },
    // New (0.53).
    { x: -56, z: 104, kind: 'mossback' },
    { x: 120, z: -40, kind: 'spitter' },
    { x: 96, z: 70, kind: 'newt' },
    { x: 150, z: 90, kind: 'shellback' },
    { x: -140, z: 96, kind: 'mound', reveals: 'pod' },
    // Guarding the narrow gap in the garden wall.
    { x: -62, z: 34, kind: 'ramhorn' },
    // New (0.71): a Snatchwhisker on the Bowling Green, by two of its finds.
    { x: 2, z: 72, kind: 'snatcher' },
    // New (0.72): a Mossgrazer in the middle field, a walk from the Kiln's pasture.
    { ...at(-50, 12), kind: 'grazer' },
  ],
};

/** The old Ice House, under the boathouse: cold brick, a frozen pond, and the Moon Dial. */
/** The Ice House's gallery (C5): a raised walk along the north wall, up a ramp from the west,
 * with a one-way drop off its east end down beside the pond, like a shaft. */
const ICE_GALLERY = terraces(
  terrace([-6, -24, 36, -10], 3, [
    { side: 'w', from: -20, to: -14, kind: 'ramp' },
    { side: 's', from: 26, to: 32, kind: 'ledge' },
  ]),
);

/** The Ice House's flooded chamber: a deep melt pool over the old ice pit, held by a sluice. */
const ICE_POOL = 0;

/**
 * The Academy's old ice house, rebuilt as a puzzle (C5): the Moon Dial lies at the far end of a
 * raised gallery, behind a wall of old ice that has to be broken, and the only way down from there
 * is the drop at its end; a relic lies at the bottom of a melt pool only a Dewling can swim, until
 * its sluice is broken and the pool runs away into the drain.
 */
export const QUAD_ICEHOUSE: LevelSpec = {
  id: 'campaign-quad-icehouse',
  stage: 0,
  side: true,
  name: 'The Ice House',
  theme: 'cave',
  brief:
    'The Academy’s old ice house, under the boathouse: a gallery behind a wall of old ice, and a melt pool over the ice pit.',
  wallLook: 'brick',
  width: 72,
  depth: 48,
  dayLength: 540,
  platinumTime: 540,
  seed: 9011,
  startingWorkers: 0,
  captain: { x: -30, z: 0 },
  kiln: { x: -33, z: 0 },
  obstacles: [
    ...ICE_GALLERY.walls,
    // The ice racks, in rows across the floor.
    { x: -14, z: 8, w: 3, d: 18 },
    { x: 2, z: 12, w: 3, d: 16 },
  ],
  plateaus: ICE_GALLERY.plateaus,
  ramps: ICE_GALLERY.ramps,
  ledges: ICE_GALLERY.ledges,
  terrain: [{ type: 'basin', x: 24, z: 13, radius: 9, depth: 2, edge: 3 }],
  lakes: [{ x: 24, z: 13, w: 22, d: 20, surface: -0.2 }],
  gates: [
    // The wall of old ice across the gallery: crystal, quickest for Stonelings, though thin
    // enough for anyone to break in the end.
    { x: 14, z: -17, w: 2, d: 14, hp: 50, style: 'crystal' },
    // The melt pool's sluice, into the drain.
    { x: 11, z: 13, w: 2, d: 8, hp: 140, style: 'sluice', drains: { lake: ICE_POOL, to: -2.2 } },
  ],
  drips: [
    { x: -19, z: 16, period: 4, offset: 0 },
    { x: 6, z: -17, period: 3, offset: 2 },
  ],
  beacons: [{ x: 8, z: -2 }],
  treasures: [
    { id: 'part-moon-dial', x: 30, z: -17, weight: 3 },
    { id: 'relic-27', x: -22, z: 16, weight: 2 },
    { id: 'relic-28', x: 24, z: 13, weight: 2 },
    { id: 'relic-29', x: 4, z: -17, weight: 3 },
  ],
  pods: [],
  enemies: [
    { x: -6, z: 14, kind: 'skitter' },
    { x: -4, z: 17, kind: 'skitter' },
    { x: 24, z: -14, kind: 'slug' },
  ],
};

/** The Quad's parts, in the Clock's order (the Ice House's included). */
export const QUAD_PARTS = [
  'part-chime-hammer',
  'part-mainspring',
  'part-escapement',
  'part-pendulum',
  'part-crown-wheel',
  'part-hour-hand',
  'part-balance-wheel',
  'part-moon-dial',
  'part-fusee',
  'part-bell-housing',
  'part-winding-key',
  'part-minute-hand',
] as const;
