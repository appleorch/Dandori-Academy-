/**
 * Touching the Wardens themselves (I5), so fewer buttons are needed on a phone:
 *
 * - press and hold on your Warden to whistle: the call starts under the finger and grows while
 *   it is held, and a drag carries it out over the field;
 * - double-tap your Warden to dismiss the squad;
 * - tap the other Warden to switch to them;
 * - flick from your Warden onto the other one to split the squad between them.
 *
 * A touch that starts anywhere else is a throw, as before. Times are in milliseconds, distances
 * in screen pixels.
 */

/** How near a Warden (on screen) a touch must start to be on them. */
export const WARDEN_HIT = 44;
/** Held this long without moving away, a press on your Warden becomes the whistle. */
export const HOLD = 220;
/** Moved this far first, it is a flick instead (towards the other Warden, to split). */
export const FLICK = 18;
/** Two taps on your Warden this close together dismiss the squad. */
export const DOUBLE_TAP = 350;

export type WardenHit = 'self' | 'other' | null;
export type WardenAction = 'dismiss' | 'switchWarden' | 'splitSquad';

type Mode = 'none' | 'self' | 'other' | 'whistle' | 'flick';

/** Which Warden, if either, is under a point on screen. Your own comes first if both are near. */
export function hitWarden(
  point: { x: number; y: number },
  self: { x: number; y: number } | null,
  other: { x: number; y: number } | null,
): WardenHit {
  const near = (at: { x: number; y: number } | null) =>
    at !== null && Math.hypot(point.x - at.x, point.y - at.y) <= WARDEN_HIT;
  if (near(self)) return 'self';
  if (near(other)) return 'other';
  return null;
}

export class WardenGesture {
  private mode: Mode = 'none';
  private start = 0;
  private from = { x: 0, y: 0 };
  private lastTap = -Infinity;

  /** True while the whistle is held by a press on the Warden. */
  get whistling(): boolean {
    return this.mode === 'whistle';
  }

  /** True while a finger that began on a Warden is down: it is not a throw. */
  get active(): boolean {
    return this.mode !== 'none';
  }

  /**
   * A finger down on `hit`. Returns an action to take at once (a double tap's dismiss), or null.
   * Whether the gesture took the touch is `active` afterwards.
   */
  down(hit: WardenHit, x: number, y: number, now: number): WardenAction | null {
    this.from = { x, y };
    this.start = now;
    if (hit === 'self' && now - this.lastTap <= DOUBLE_TAP) {
      this.lastTap = -Infinity;
      // The rest of this touch does nothing more.
      this.mode = 'other';
      this.start = -Infinity;
      return 'dismiss';
    }
    this.mode = hit ?? 'none';
    return null;
  }

  /** The finger moved: far enough, before the hold, a press on your Warden becomes a flick. */
  move(x: number, y: number): void {
    if (this.mode === 'self' && Math.hypot(x - this.from.x, y - this.from.y) > FLICK) {
      this.mode = 'flick';
    }
  }

  /** Time passing with the finger still: held long enough on your Warden, the whistle starts. */
  tick(now: number): void {
    if (this.mode === 'self' && now - this.start >= HOLD) this.mode = 'whistle';
  }

  /** The finger lifted, over `hit`. Returns the action it makes, if any. */
  up(hit: WardenHit, now: number): WardenAction | null {
    const mode = this.mode;
    this.mode = 'none';
    if (mode === 'self') {
      // A quick tap on your Warden: the first of a double tap, perhaps.
      this.lastTap = now;
      return null;
    }
    if (mode === 'other' && hit === 'other' && Number.isFinite(this.start)) return 'switchWarden';
    if (mode === 'flick' && hit === 'other') return 'splitSquad';
    return null;
  }

  /** The touch was lost (a second finger, the window losing focus): nothing more happens. */
  cancel(): void {
    this.mode = 'none';
  }
}
