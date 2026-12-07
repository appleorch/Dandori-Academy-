import type { Box, Point } from '../navigation/NavGrid';

/**
 * Setting buildings down anywhere on the home grounds (I2): a building's footprint goes where
 * the player puts it, on a soft grid, turned a quarter at a time, and only where it fits.
 * Plain data and pure functions; the grounds' solids come from layout.ts.
 */

/** Quarter turns, clockwise seen from above: 0 has the door to the south (toward the camera). */
export type Turn = 0 | 1 | 2 | 3;

/** Where a building was set down: its middle and how it is turned. */
export interface Placement {
  x: number;
  z: number;
  turn: Turn;
}

/** The soft grid buildings snap to, in world units. */
export const GRID = 1;
/** Room kept clear round a building, so paths pass between them. */
export const MARGIN = 1;
/** How far in front of the door a Warden stands to go in. */
export const DOOR_STEP = 1.4;
/** The grounds inside the hedges, where a building may stand. */
export const GROUNDS: Box = { x: 0, z: 5.5, w: 134, d: 93 };

export function snap(value: number): number {
  return Math.round(value / GRID) * GRID;
}

/** A placement on the grid. */
export function snapped(at: Placement): Placement {
  return { x: snap(at.x), z: snap(at.z), turn: at.turn };
}

/** The building's footprint, set down: a quarter turn swaps its width and depth. */
export function footprint(size: { w: number; d: number }, at: Placement): Box {
  const across = at.turn % 2 === 1;
  return { x: at.x, z: at.z, w: across ? size.d : size.w, d: across ? size.w : size.d };
}

/** Which way the door faces, as a unit step on the ground. */
export function doorWay(turn: Turn): Point {
  return [
    { x: 0, z: 1 },
    { x: -1, z: 0 },
    { x: 0, z: -1 },
    { x: 1, z: 0 },
  ][turn];
}

/** Where the Warden stands to go in: just outside the door. */
export function doorSpot(box: Box, turn: Turn): Point {
  const way = doorWay(turn);
  return {
    x: box.x + way.x * (box.w / 2 + DOOR_STEP),
    z: box.z + way.z * (box.d / 2 + DOOR_STEP),
  };
}

/** The angle a building's model turns by, about the vertical, for a turn. */
export function turnAngle(turn: Turn): number {
  return (-turn * Math.PI) / 2;
}

export function overlaps(a: Box, b: Box, gap = 0): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + gap;
}

function inside(box: Box, outer: Box): boolean {
  return (
    box.x - box.w / 2 >= outer.x - outer.w / 2 &&
    box.x + box.w / 2 <= outer.x + outer.w / 2 &&
    box.z - box.d / 2 >= outer.z - outer.d / 2 &&
    box.z + box.d / 2 <= outer.z + outer.d / 2
  );
}

function holds(box: Box, point: Point): boolean {
  return Math.abs(point.x - box.x) <= box.w / 2 && Math.abs(point.z - box.z) <= box.d / 2;
}

/** Why a building will not fit somewhere, or null when it will. */
export type PlaceProblem = 'outside' | 'closed' | 'blocked' | 'door';

export interface Ground {
  /** Everything solid that is not one of the buildings: hedges, water, landmarks, the town. */
  solids: readonly Box[];
  /** The other buildings where they stand now. */
  buildings: readonly Box[];
  /** Ground not yet open (a district behind its barrier) and kept clear (the plaza). */
  closed: readonly Box[];
}

/** Whether a building of this size fits here: on the grounds, open ground, nothing in the way. */
export function placeProblem(
  size: { w: number; d: number },
  at: Placement,
  ground: Ground,
): PlaceProblem | null {
  const box = footprint(size, at);
  if (!inside(box, GROUNDS)) return 'outside';
  if (ground.closed.some((area) => overlaps(box, area))) return 'closed';
  if (ground.solids.some((solid) => overlaps(box, solid, MARGIN / 2))) return 'blocked';
  if (ground.buildings.some((other) => overlaps(box, other, MARGIN))) return 'blocked';
  // The door must open onto ground the Warden can stand on.
  const door = doorSpot(box, at.turn);
  if (!holds(GROUNDS, door)) return 'door';
  if ([...ground.solids, ...ground.buildings].some((solid) => holds(solid, door))) return 'door';
  return null;
}
