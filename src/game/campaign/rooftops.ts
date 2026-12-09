import { cornerLedge, terrace, terraces } from '../world/course';
import type { LevelSpec } from '../world/levelTypes';

/**
 * The Bell Tower rooftops (C6): the seventh section, up on the Academy's own roofs, the story's
 * most vertical ground and its windiest. Like the Wilds and the Ice House it holds no part of
 * the Clock, only finds, and it opens last.
 *
 * - **The Leads** (south): the flat lead roof by the Kiln, crossed by a gust that sweeps it.
 * - **The West Range**: a long pitched roof up a ramp, its ridge swept east toward a drop.
 * - **The Belfry** (north): the bell tower's base, and its top above that, where the Galewing
 *   roosts over the bells. The wind pours off its west side.
 * - **The East Range**: the far roof, its skylight caged in crystal, the wind pouring north off
 *   its end.
 * - **The Clock-Face Gallery** (south-east): a low walk round the back of the great clock face.
 *
 * Gust lanes (see `gustSystem.ts`) blow in bursts: whoever stands in one is pushed downwind, off
 * the roof's edge if the lane runs to one. Nobody is lost to a fall, but a haul blown off the
 * ridge must be fetched again. Throws through a gust drift with it.
 */

export const ROOFTOPS_WIDTH = 200;
export const ROOFTOPS_DEPTH = 240;

const ROOF_LEDGE = cornerLedge(ROOFTOPS_WIDTH, ROOFTOPS_DEPTH, 'NE');

const ROOFS = terraces(
  // The West Range: up from the leads at its south end, off its east side where the wind goes.
  terrace([-95, -70, -45, 40], 3, [
    { side: 's', from: -80, to: -70, kind: 'ramp' },
    { side: 'e', from: -30, to: -20, kind: 'ledge' },
  ]),
  // The Belfry's base, and the bell tower above it.
  terrace([-30, -100, 30, -30], 3, [
    { side: 's', from: -5, to: 5, kind: 'ramp' },
    { side: 'w', from: -60, to: -50, kind: 'ledge' },
  ]),
  terrace(
    [-12, -90, 12, -60],
    6,
    [
      { side: 's', from: -3, to: 3, kind: 'ramp' },
      { side: 'e', from: -80, to: -74, kind: 'ledge' },
    ],
    3,
  ),
  // The East Range: up from the west, off its north end.
  terrace([45, -60, 95, 50], 3, [
    { side: 'w', from: 30, to: 40, kind: 'ramp' },
    { side: 'n', from: 60, to: 70, kind: 'ledge' },
  ]),
  // The Clock-Face Gallery: a low walk, up from the west.
  terrace([30, 70, 86, 100], 2, [{ side: 'w', from: 80, to: 90, kind: 'ramp' }]),
);

export const BELL_TOWER_ROOFTOPS: LevelSpec = {
  id: 'campaign-rooftops',
  stage: 0,
  name: 'The Bell Tower Rooftops',
  brief: 'The Academy’s own roofs, high and windy. No Clock here: finds, and gusts that push.',
  theme: 'rooftop',
  wallLook: 'ruin',
  props: [
    { kind: 'gear', x: 0, z: -110, scale: 2.4, turn: 0.2 },
    { kind: 'teacup', x: -95, z: 70, scale: 1.4 },
  ],
  width: ROOFTOPS_WIDTH,
  depth: ROOFTOPS_DEPTH,
  dayLength: 540,
  platinumTime: 540,
  seed: 9701,
  startingWorkers: 10,
  captain: { x: -66, z: 102 },
  kiln: { x: -70, z: 100 },
  obstacles: [
    ...ROOF_LEDGE.walls,
    ...ROOFS.walls,
    // The secret glade's wall, in the south-east corner.
    { x: 88, z: 115, w: 2, d: 10 },
    // Chimney stacks on the leads and the ranges.
    { x: -30, z: 80, w: 3, d: 3 },
    { x: 0, z: 100, w: 3, d: 3 },
    { x: 20, z: 40, w: 3, d: 3 },
    { x: -70, z: -40, w: 3, d: 3 },
    { x: -60, z: 10, w: 3, d: 3 },
    { x: 70, z: -20, w: 3, d: 3 },
    { x: 80, z: 30, w: 3, d: 3 },
    // The skylight's frame on the East Range.
    { x: 62, z: 14, w: 10, d: 2 },
    { x: 62, z: 26, w: 10, d: 2 },
    { x: 56, z: 20, w: 2, d: 10 },
  ],
  plateaus: [...ROOF_LEDGE.plateaus, ...ROOFS.plateaus],
  ramps: [...ROOF_LEDGE.ramps, ...ROOFS.ramps],
  ledges: [...ROOF_LEDGE.ledges, ...ROOFS.ledges],
  gates: [
    // The skylight, glazed over with crystal: a Stoneling's work.
    { x: 68, z: 20, w: 2, d: 10, hp: 180, style: 'crystal' },
    // Moss grown thick across the gutter between the leads and the gallery.
    { x: 15, z: 75, w: 2, d: 14, hp: 150 },
    // Ivy over the way along the north of the leads.
    { x: -20, z: 20, w: 14, d: 2, hp: 150 },
    // A loose stretch of parapet, cracked: the way into the secret glade.
    { x: 94, z: 109, w: 12, d: 2, hp: 140, style: 'hidden' },
  ],
  gusts: [
    // Over the leads, eastward.
    { x: 0, z: 58, w: 60, d: 14, dx: 1, dz: 0, period: 8, offset: 2 },
    // Along the West Range's ridge, east toward its drop.
    { x: -68, z: -25, w: 42, d: 14, dx: 1, dz: 0, period: 9, offset: 3 },
    // Across the Belfry's base, west toward its drop.
    { x: -12, z: -53, w: 34, d: 10, dx: -1, dz: 0, period: 8, offset: 0 },
    // Up the East Range, north toward its end.
    { x: 65, z: -36, w: 16, d: 40, dx: 0, dz: -1, period: 10, offset: 5 },
  ],
  beacons: [
    { x: -40, z: 40 },
    { x: 0, z: -40 },
    { x: 70, z: 0 },
    { x: 50, z: 85 },
  ],
  blooms: [
    { x: -80, z: 70, weight: 2, at: 60, lifetime: 80 },
    { x: 30, z: 0, weight: 3, at: 200, lifetime: 80 },
    { x: -70, z: -60, weight: 2, at: 320, lifetime: 80 },
  ],
  berries: [
    { x: -90, z: 85, kind: 'ember' },
    { x: 40, z: -20, kind: 'still' },
  ],
  dewdrops: [
    { x: -50, z: 110 },
    { x: 85, z: -10 },
    { x: -20, z: -70 },
  ],
  saps: [
    { x: -30, z: 110 },
    { x: 40, z: 60 },
  ],
  treasures: [
    // Up on the corner ledge: a Sparkling's throw away.
    { id: 'ledge-rooftops', x: ROOF_LEDGE.top.x, z: ROOF_LEDGE.top.z, weight: 3 },
    // The secret, in the glade behind the cracked parapet.
    { id: 'secret-rooftops', x: 94, z: 115, weight: 2 },
    // The Leads.
    { id: 'relic-1', x: -40, z: 95, weight: 2 },
    { id: 'relic-2', x: -20, z: 65, weight: 2 },
    { id: 'relic-3', x: 10, z: 88, weight: 3 },
    { id: 'relic-4', x: -95, z: 60, weight: 1 },
    // The West Range.
    { id: 'relic-5', x: -85, z: -60, weight: 3 },
    { id: 'relic-6', x: -58, z: -50, weight: 2 },
    { id: 'relic-7', x: -80, z: 0, weight: 2, variant: 'dewglass' },
    { id: 'relic-8', x: -55, z: 25, weight: 3 },
    { id: 'relic-9', x: -72, z: -25, weight: 2 },
    // The Belfry's base, and its top.
    { id: 'relic-10', x: -20, z: -92, weight: 2 },
    { id: 'relic-11', x: 20, z: -92, weight: 3 },
    { id: 'relic-12', x: 20, z: -40, weight: 2 },
    { id: 'relic-13', x: -22, z: -40, weight: 2 },
    { id: 'relic-14', x: 0, z: -84, weight: 4, variant: 'lodestone' },
    { id: 'relic-15', x: -6, z: -68, weight: 2 },
    // The East Range, and inside the skylight.
    { id: 'relic-16', x: 55, z: -50, weight: 2 },
    { id: 'relic-17', x: 85, z: -40, weight: 3 },
    { id: 'relic-18', x: 62, z: 20, weight: 3 },
    { id: 'relic-19', x: 85, z: 20, weight: 2 },
    { id: 'relic-20', x: 70, z: 42, weight: 2 },
    // The Clock-Face Gallery.
    { id: 'relic-21', x: 40, z: 86, weight: 2 },
    { id: 'relic-22', x: 60, z: 92, weight: 3 },
    { id: 'relic-23', x: 80, z: 78, weight: 2 },
    // The gutters between the roofs.
    { id: 'relic-24', x: -30, z: 0, weight: 2 },
    { id: 'relic-25', x: 30, z: 10, weight: 3 },
    { id: 'relic-26', x: 0, z: 30, weight: 2 },
    { id: 'relic-27', x: 38, z: -80, weight: 2 },
    { id: 'relic-28', x: 60, z: -100, weight: 3 },
    { id: 'relic-29', x: -95, z: -100, weight: 2 },
    { id: 'relic-30', x: -40, z: -110, weight: 2 },
    // Under the moss in the gutters.
    { id: 'buried-1', x: -40, z: 30, weight: 3, buried: true },
    { id: 'buried-2', x: 10, z: 50, weight: 2, buried: true },
    { id: 'buried-3', x: 70, z: 110, weight: 3, buried: true },
  ],
  pods: [
    { x: -80, z: 110 },
    { x: -60, z: 85 },
    { x: -45, z: 110, kind: 'stone' },
    { x: -90, z: 40, kind: 'spark' },
    { x: -70, z: -10 },
    { x: 0, z: -50, kind: 'dew' },
    { x: 35, z: 30, kind: 'stone' },
    { x: 75, z: -50, kind: 'spark' },
    { x: 60, z: 80 },
    { x: -10, z: 10, kind: 'thorn' },
    { x: 90, z: -90, kind: 'spark' },
  ],
  enemies: [
    // The Leads: gentle.
    { x: -50, z: 75, kind: 'grazer' },
    { x: -85, z: 95, kind: 'mound', reveals: 'pod' },
    { x: 20, z: 100, kind: 'skitter' },
    { x: 23, z: 98, kind: 'skitter' },
    { x: 18, z: 96, kind: 'skitter' },
    // The West Range: gargoyles on the ridge.
    { x: -88, z: -40, kind: 'gargoyle' },
    { x: -52, z: 5, kind: 'gargoyle' },
    { x: -75, z: 30, kind: 'moth' },
    // The Belfry, and its keeper over the bells.
    { x: -24, z: -75, kind: 'gargoyle' },
    { x: 24, z: -75, kind: 'gargoyle' },
    { x: 0, z: -75, kind: 'galewing', drop: 6, gear: 'leadSoles' },
    { x: 15, z: -50, kind: 'waspnest' },
    // The East Range.
    { x: 88, z: -55, kind: 'gargoyle' },
    { x: 52, z: 40, kind: 'gargoyle' },
    { x: 80, z: 0, kind: 'snatcher' },
    { x: 60, z: -20, kind: 'spitter' },
    // The gutters and the gallery.
    { x: 0, z: 0, kind: 'snatcher' },
    { x: 70, z: 88, kind: 'moth' },
    { x: 40, z: -60, kind: 'grub' },
  ],
};
