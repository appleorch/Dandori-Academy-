import type { Outfit } from '../progression/outfits';

/**
 * The two Wardens as people (I8). The first is the player's own, in whatever outfit they
 * wear; the second, Fern, joins with the Clock's eighth gift (and is the second player's in
 * co-op). Each has a knack, in force only on a day with both out, so a day alone is the same
 * as ever: the first throws further, Fern's whistle reaches wider.
 */

export type WardenIndex = 0 | 1;

/** How much further the first Warden throws, and how much wider Fern whistles. */
export const KNACKS = { throwReach: 1.15, whistleReach: 1.3 } as const;

interface TwoWardens {
  otherWarden: { x: number; z: number } | null;
  activeWarden: number;
}

/** The throw range's multiplier for the Warden in play. */
export function throwKnack(sim: TwoWardens): number {
  return sim.otherWarden && sim.activeWarden === 0 ? KNACKS.throwReach : 1;
}

/** The whistle's reach multiplier for the Warden in play. */
export function whistleKnack(sim: TwoWardens): number {
  return sim.otherWarden && sim.activeWarden === 1 ? KNACKS.whistleReach : 1;
}

/** Fern's own look: a slate-blue coat with brass, a hood, and a cool lamp. */
export const FERN_LOOK: Pick<Outfit, 'suit' | 'trim' | 'hat' | 'lamp' | 'hatStyle' | 'cape'> = {
  suit: '#2f5a8a',
  trim: '#d8b050',
  hat: '#24405e',
  lamp: '#bfe8ff',
  hatStyle: 'hood',
  cape: '#3a6a5a',
};

/**
 * How each Warden stands: the first square and steady, Fern taller and narrower, with a
 * quicker, bouncier step. Scales the whole figure, and its stride and idle sway.
 */
export const BUILDS: Record<WardenIndex, { scale: [number, number, number]; bounce: number }> = {
  0: { scale: [1, 1, 1], bounce: 1 },
  1: { scale: [0.9, 1.1, 0.9], bounce: 1.6 },
};
