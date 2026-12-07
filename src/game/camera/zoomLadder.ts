/**
 * The field's zoom, one ladder from close in to the whole field: play zoom runs from close in
 * to a little short of the map, and pushing on past its end jumps out to the map (fitted to the
 * field); pushing in past the map's near end jumps back to play. A pinch jumps once it goes far
 * enough past the end; the wheel, keys and pad jump once they have pushed against it for a
 * moment. There is no Map button: zooming out is the way to the map.
 */

/** Play zoom: the nearest, and the furthest on a field big enough to allow it. */
export const PLAY_MIN = 14;
export const PLAY_MAX = 60;
/** Play zoom stops at this share of the map's fitted zoom, so the map always shows more. */
export const PLAY_SHARE = 0.7;
/** The map zooms in to this share of its fit, and out past fitting by this much. */
export const MAP_NEAR = 0.8;
export const MAP_SLACK = 1.15;
/** A pinch jumps once the zoom it asks for is this far past the end. */
export const PINCH_JUMP = 1.25;
/** The wheel and keys jump once they have pushed this far past the end (as a ratio). */
export const PUSH_JUMP = 1.22;
/** Pushing against an end is forgotten at this rate (a ratio's log, per second). */
const PUSH_FADE = 0.6;

export interface ZoomLadder {
  /** True on the map. */
  map: boolean;
  /** Play zoom: the camera's distance factor in play. */
  zoom: number;
  /** Map zoom; 0 until the map is opened and fitted. */
  mapZoom: number;
  /** How hard the wheel or keys are pushing past the current end (the log of a ratio). */
  push: number;
}

export type ZoomJump = 'map' | 'play' | null;

/** The furthest play zoom on a field whose map fits at `fit`. */
export function playMax(fit: number): number {
  return Math.max(PLAY_MIN + 8, Math.min(PLAY_MAX, fit * PLAY_SHARE));
}

/** The map's zoom range on a field that fits at `fit`. */
export function mapRange(fit: number): { near: number; far: number } {
  return { near: fit * MAP_NEAR, far: fit * MAP_SLACK };
}

function jumpOut(ladder: ZoomLadder, fit: number): ZoomJump {
  ladder.map = true;
  ladder.mapZoom = fit;
  ladder.push = 0;
  return 'map';
}

function jumpIn(ladder: ZoomLadder, fit: number): ZoomJump {
  ladder.map = false;
  ladder.zoom = playMax(fit);
  ladder.mapZoom = 0;
  ladder.push = 0;
  return 'play';
}

/**
 * A pinch asks for a zoom in the current view's own terms (the zoom at the pinch's start,
 * scaled by how far the fingers have moved). Within the range it is taken; far enough past
 * the end, the view jumps.
 */
export function pinchTo(ladder: ZoomLadder, fit: number, wanted: number): ZoomJump {
  if (!ladder.map) {
    const max = playMax(fit);
    if (wanted > max * PINCH_JUMP) return jumpOut(ladder, fit);
    ladder.zoom = Math.max(PLAY_MIN, Math.min(max, wanted));
    return null;
  }
  const { near, far } = mapRange(fit);
  if (wanted < near / PINCH_JUMP) return jumpIn(ladder, fit);
  ladder.mapZoom = Math.max(near, Math.min(far, wanted));
  return null;
}

/**
 * The wheel, a key or the pad's D-pad: zoom by a factor (above 1 is out). At an end, the push
 * past it builds up; enough, and the view jumps. Turning back forgets the push.
 */
export function nudge(ladder: ZoomLadder, fit: number, factor: number): ZoomJump {
  if (!(factor > 0) || factor === 1) return null;
  if (!ladder.map) {
    const max = playMax(fit);
    const next = ladder.zoom * factor;
    if (factor < 1) ladder.push = 0;
    if (next > max) {
      ladder.push += Math.log(next / Math.max(ladder.zoom, max));
      ladder.zoom = max;
      if (ladder.push > Math.log(PUSH_JUMP)) return jumpOut(ladder, fit);
      return null;
    }
    ladder.zoom = Math.max(PLAY_MIN, next);
    return null;
  }
  const { near, far } = mapRange(fit);
  const now = ladder.mapZoom > 0 ? ladder.mapZoom : fit;
  const next = now * factor;
  if (factor > 1) ladder.push = 0;
  if (next < near) {
    ladder.push += Math.log(Math.min(now, near) / next);
    ladder.mapZoom = near;
    if (ladder.push > Math.log(PUSH_JUMP)) return jumpIn(ladder, fit);
    return null;
  }
  ladder.mapZoom = Math.min(far, next);
  return null;
}

/** A push against an end, left alone, is forgotten over a second or two. */
export function settle(ladder: ZoomLadder, dt: number): void {
  ladder.push = Math.max(0, ladder.push - PUSH_FADE * Math.log(PUSH_JUMP) * dt);
}

/** Jumps straight to the map or back (the pad's shortcut). */
export function toggle(ladder: ZoomLadder, fit: number): ZoomJump {
  return ladder.map ? jumpIn(ladder, fit) : jumpOut(ladder, fit);
}
