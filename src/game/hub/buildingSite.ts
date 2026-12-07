/**
 * The timing of work at the home base's building sites, kept apart from the drawing so it can be
 * tested: the scaffold rising when work starts, Sproutlings' hammers, the crane, and the pop of a
 * finished building on the homecoming tour.
 */

/** Seconds for a new site's scaffold to rise from the footings. */
export const SITE_RISE = 1.8;

/** How far the scaffold has risen, 0 to 1, `t` seconds after the site appeared. */
export function siteRise(t: number): number {
  if (t <= 0) return 0.04;
  if (t >= SITE_RISE) return 1;
  const u = t / SITE_RISE;
  // Fast at first, settling into place.
  return 0.04 + 0.96 * (1 - (1 - u) ** 3);
}

/** Seconds per hammer stroke. */
export const HAMMER_PERIOD = 0.62;

/** Where a hammer is in its stroke, 0 to 1: a slow lift, then a quick strike at 1. */
function stroke(t: number, phase: number): number {
  const u = t / HAMMER_PERIOD + phase;
  return u - Math.floor(u);
}

const RAISED = -1.4;
const STRUCK = 0.6;

/** The angle of a hammering arm (radians, raised is negative): lifted slowly, struck fast. */
export function hammerSwing(t: number, phase: number): number {
  const u = stroke(t, phase);
  if (u < 0.75) {
    const lift = u / 0.75;
    return STRUCK - (STRUCK - RAISED) * (1 - (1 - lift) ** 2);
  }
  return RAISED + (STRUCK - RAISED) * ((u - 0.75) / 0.25);
}

/** Whether a hammer struck between two moments (for its knock). */
export function hammerHits(before: number, now: number, phase: number): boolean {
  return Math.floor(now / HAMMER_PERIOD + phase) > Math.floor(before / HAMMER_PERIOD + phase);
}

/** The crane's jib swinging slowly round, and its load swaying under it. */
export function craneSwing(t: number): { jib: number; load: number } {
  return { jib: 0.6 * Math.sin(t * 0.35), load: 0.14 * Math.sin(t * 1.7) };
}

/** On the tour of what was built: the site shows this long before the building springs up. */
export const REVEAL_AT = 0.9;
/** And springs for this long before it stands still. */
export const POP_TIME = 0.8;

/**
 * The tour's look at a finished building, `t` seconds in: the site first, then the building in
 * its new look, springing up from squashed (squash and stretch, its volume kept) and settling.
 */
export function revealPop(t: number): { built: boolean; sx: number; sy: number } {
  if (t < REVEAL_AT) return { built: false, sx: 1, sy: 1 };
  const k = t - REVEAL_AT;
  if (k >= POP_TIME) return { built: true, sx: 1, sy: 1 };
  const sy = 1 - 0.6 * Math.exp(-6 * k) * Math.cos(14 * k);
  return { built: true, sx: 1 / Math.sqrt(sy), sy };
}
