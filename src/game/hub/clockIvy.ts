/**
 * The stopped Clock in the world as the days pass (F2): ivy creeps up its dais a little each day it
 * stands unfinished, and each part brought home cuts some back. Once the Clock is whole it is gone.
 * Plain numbers, drawn by HubWorld.tsx.
 */

/** The most ivy there can be: clumps round the dais and up the Clock's stand. */
export const IVY_MAX = 14;
/** Clumps each part home cuts back. */
const PART_CUTS = 2;

/** How many clumps of ivy are on the Clock's dais today. */
export function clockIvy(day: number, partsHome: number, partsTotal: number): number {
  if (partsTotal > 0 && partsHome >= partsTotal) return 0;
  return Math.max(0, Math.min(IVY_MAX, Math.floor(day) - partsHome * PART_CUTS));
}

/** Where clump `i` grows: round the dais (x, z) and how high up (y), climbing as there are more. */
export function ivySpot(i: number, w: number, d: number): { x: number; y: number; z: number } {
  // Round the edge, every clump a little further on, the later ones higher.
  const t = (i * 0.618) % 1;
  const perimeter = 2 * (w + d);
  let along = t * perimeter;
  let x: number;
  let z: number;
  if (along < w) {
    x = -w / 2 + along;
    z = d / 2;
  } else if ((along -= w) < d) {
    x = w / 2;
    z = d / 2 - along;
  } else if ((along -= d) < w) {
    x = w / 2 - along;
    z = -d / 2;
  } else {
    along -= w;
    x = -w / 2;
    z = -d / 2 + along;
  }
  return { x, y: 0.3 + (i / IVY_MAX) * 0.7, z };
}
