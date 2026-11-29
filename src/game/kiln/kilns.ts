import type { NavGrid, Point } from '../navigation/NavGrid';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';

/**
 * The story's coloured Kilns: one for each kind, standing round the great Kiln where hauls are
 * delivered. Each kind's new Sproutlings are shot out of its own Kiln as seeds, and those waiting
 * inside are kept there. They are only scenery and a launch point: nothing collides with them.
 */

/** How far each kind's Kiln stands from the great Kiln. */
export const KIND_KILN_RING = 4.6;

/** Where a kind's Kiln stands. */
export function kindKilnSpot(kiln: Point, kind: SproutKind): Point {
  const i = SPROUT_KINDS.indexOf(kind);
  const angle = Math.PI / 4 + (i / SPROUT_KINDS.length) * Math.PI * 2;
  return { x: kiln.x + Math.sin(angle) * KIND_KILN_RING, z: kiln.z + Math.cos(angle) * KIND_KILN_RING };
}

/** How far from its Kiln a seed lands: close enough that every sprout is safe at sunset. */
export const SEED_LANDING = { min: 2.2, max: 4.6 } as const;

/** Where the Great Clock stands on a section: an open spot near the Kiln, clear of walls. */
export function clockSpot(nav: NavGrid, kiln: Point): Point {
  const offsets = [
    [0, -10],
    [-10, -6],
    [10, -6],
    [-10, 6],
    [10, 6],
    [0, 10],
    [-12, 0],
    [12, 0],
  ];
  const clear = (x: number, z: number) => {
    for (let dx = -3; dx <= 3; dx += 1.5)
      for (let dz = -2.5; dz <= 2.5; dz += 1.25) if (!nav.isWalkable(x + dx, z + dz)) return false;
    return true;
  };
  for (const [dx, dz] of offsets) {
    if (clear(kiln.x + dx, kiln.z + dz)) return { x: kiln.x + dx, z: kiln.z + dz };
  }
  return { x: kiln.x, z: kiln.z - 10 };
}
