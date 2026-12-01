import { cornerLedge, terrace, terraces } from '../world/course';
import type { LevelSpec } from '../world/levelTypes';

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

/** Moves every point (anything with an `x` and a `z`) in a value by the shift, deep. */
function shifted<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => shifted(item)) as T;
  if (typeof value !== 'object' || value === null) return value;
  const out: Record<string, unknown> = {};
  const raw = value as Record<string, unknown>;
  for (const [key, item] of Object.entries(raw)) out[key] = shifted(item);
  if (typeof raw.x === 'number' && typeof raw.z === 'number') {
    out.x = raw.x + QUAD_SHIFT.x;
    out.z = raw.z + QUAD_SHIFT.z;
  }
  return out as T;
}

/** A point of the old Quad, where it is now. */
const at = (x: number, z: number) => ({ x: x + QUAD_SHIFT.x, z: z + QUAD_SHIFT.z });

const OLD_TERRACES = terraces(
  // The high terrace: a long ramp up its west face, a one-way ledge off its south edge.
  terrace([56, -62, 96, -24], 5, [
    { side: 'w', from: -50, to: -44, kind: 'ramp', length: 6 },
    { side: 's', from: 84, to: 90, kind: 'ledge' },
  ]),
  // The rose terrace: a ramp up from the north.
  terrace([60, 22, 96, 62], 3.5, [{ side: 'n', from: 66, to: 72, kind: 'ramp' }]),
);

/** The high corner ledge, now at the new south-west corner, at the foot of the Sunken Lane. */
const LEDGE = cornerLedge(QUAD_WIDTH, QUAD_DEPTH, 'SW');

/** The old Quad's walls, moved (its corner ledge was rebuilt in the new corner). */
const OLD_WALLS = shifted([
  // The secret glade's wall.
  { x: -92, z: -66, w: 2, d: 8 },
  ...OLD_TERRACES.walls,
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
  obstacles: [...LEDGE.walls, ...OLD_WALLS, ...NEW_WALLS],
  plateaus: [...shifted(OLD_TERRACES.plateaus), ...LEDGE.plateaus],
  ramps: [...shifted(OLD_TERRACES.ramps), ...LEDGE.ramps],
  ledges: [...shifted(OLD_TERRACES.ledges), ...LEDGE.ledges],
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
  ],
  water: [
    ...shifted([
      // The river, with two bridge sites and the ford in the far south.
      { x: 14, z: -46, w: 6, d: 48 },
      { x: 14, z: 2, w: 6, d: 32 },
      { x: 14, z: 41, w: 6, d: 30 },
      // The lily pond.
      { x: -26, z: 36, w: 30, d: 24 },
    ]),
    // The boating lake: a ring of water round the island, its bridge site on the west.
    { x: 96, z: 50, w: 72, d: 14 },
    { x: 96, z: 104, w: 72, d: 14 },
    // The west arm, split round the island's bridge site (the site is water until built).
    { x: 66, z: 65.5, w: 12, d: 17 },
    { x: 66, z: 88.5, w: 12, d: 17 },
    { x: 126, z: 77, w: 12, d: 40 },
    // The lane's ditch.
    { x: -132, z: 72, w: 6, d: 24 },
  ],
  bridges: [
    ...shifted([
      { x: 14, z: -18, w: 6, d: 8, bank: { x: 8.5, z: -18 }, needs: 2 },
      { x: 14, z: 22, w: 6, d: 8, bank: { x: 8.5, z: 22 }, needs: 3 },
    ]),
    // The island's bridge, over the lake's west arm.
    { x: 66, z: 77, w: 12, d: 6, bank: { x: 58, z: 77 }, needs: 4 },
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
  vents: [
    ...shifted([
      { x: -74, z: -60, period: 5, offset: 1 },
      { x: -62, z: -56, period: 4, offset: 3 },
      { x: 46, z: -32, period: 4, offset: 0 },
    ]),
    // The garden incinerator in the lane.
    { x: -96, z: 84, period: 4, offset: 2 },
    { x: -90, z: 90, period: 5, offset: 0 },
  ],
  coils: [
    ...shifted([
      { a: { x: -88, z: 44 }, b: { x: -80, z: 44 }, period: 4, offset: 2 },
      { a: { x: -70, z: 62 }, b: { x: -64, z: 62 }, period: 5, offset: 0 },
    ]),
    // The glasshouse's broken lamp-wire.
    { a: { x: 70, z: -104 }, b: { x: 80, z: -104 }, period: 4, offset: 1 },
    { a: { x: 124, z: -72 }, b: { x: 134, z: -72 }, period: 5, offset: 3 },
  ],
  drips: [
    ...shifted([
      { x: -30, z: 54, period: 4, offset: 0 },
      { x: -22, z: 56, period: 4, offset: 2 },
      { x: -14, z: 54, period: 3, offset: 1 },
      { x: 40, z: 22, period: 4, offset: 1 },
      { x: 46, z: 26, period: 4, offset: 3 },
    ]),
    // The glasshouse's sprinklers, down the aisles.
    { x: 80, z: -88, period: 4, offset: 0 },
    { x: 116, z: -72, period: 4, offset: 2 },
    { x: 84, z: -56, period: 3, offset: 1 },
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
    ...shifted([{ x: 76, z: -44, kind: 'gravelmaw' as const, drop: 6 }]),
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
  ],
};

/** The old Ice House, under the boathouse: cold brick, a frozen pond, and the Moon Dial. */
export const QUAD_ICEHOUSE: LevelSpec = {
  id: 'campaign-quad-icehouse',
  stage: 0,
  side: true,
  name: 'The Ice House',
  theme: 'cave',
  brief: 'The Academy’s old ice house, under the boathouse: cold brick and a frozen pond.',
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
    // The ice racks, in rows.
    { x: -14, z: -12, w: 3, d: 20 },
    { x: 2, z: 10, w: 3, d: 22 },
    { x: 18, z: -8, w: 3, d: 22 },
  ],
  water: [{ x: 26, z: 14, w: 14, d: 10 }],
  drips: [
    { x: -6, z: 16, period: 4, offset: 0 },
    { x: 10, z: -16, period: 3, offset: 2 },
  ],
  beacons: [{ x: 8, z: -2 }],
  treasures: [
    { id: 'part-moon-dial', x: 30, z: -16, weight: 3 },
    { id: 'relic-27', x: -22, z: 16, weight: 2 },
    { id: 'relic-28', x: 26, z: 14, weight: 2 },
    { id: 'relic-29', x: -2, z: -18, weight: 3 },
  ],
  pods: [],
  enemies: [
    { x: 6, z: 14, kind: 'skitter' },
    { x: 8, z: 16, kind: 'skitter' },
    { x: 26, z: 2, kind: 'slug' },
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
