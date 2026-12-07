/**
 * The touch Kind button (I5): a tap steps to the next kind, a swipe up or down steps through
 * the kinds (one step per swipe length, so a long swipe passes several), and a hold opens the
 * kind wheel, where dragging the finger points at a kind and lifting it chooses. Times are in
 * milliseconds, distances in screen pixels.
 */

/** A drag this far up or down, before the hold, is a swipe step. */
export const SWIPE_STEP = 26;
/** Held this long without swiping, the button opens the kind wheel. */
export const WHEEL_HOLD = 320;
/** On the wheel, the finger this far from where it pressed counts as leant fully. */
export const WHEEL_REACH = 50;

export type KindStep = 'next' | 'prev';

type Mode = 'none' | 'press' | 'swipe' | 'wheel';

export class KindSwipe {
  private mode: Mode = 'none';
  private start = 0;
  private from = { x: 0, y: 0 };
  private at = { x: 0, y: 0 };

  /** While the wheel is open: how far the finger leans from its press, each axis about -1 to 1. */
  get lean(): { x: number; y: number } | null {
    if (this.mode !== 'wheel') return null;
    return {
      x: (this.at.x - this.from.x) / WHEEL_REACH,
      y: (this.at.y - this.from.y) / WHEEL_REACH,
    };
  }

  down(x: number, y: number, now: number): void {
    this.mode = 'press';
    this.start = now;
    this.from = { x, y };
    this.at = { x, y };
  }

  /** The finger moved. Returns a step when a swipe passes another step's length. */
  move(x: number, y: number): KindStep | null {
    this.at = { x, y };
    if (this.mode !== 'press' && this.mode !== 'swipe') return null;
    const dy = y - this.from.y;
    const dx = x - this.from.x;
    if (Math.abs(dy) < SWIPE_STEP || Math.abs(dy) < Math.abs(dx)) return null;
    this.mode = 'swipe';
    // The next step counts from here.
    this.from = { x, y };
    return dy < 0 ? 'next' : 'prev';
  }

  /** Time passing: held still long enough, the wheel opens. */
  tick(now: number): void {
    if (this.mode === 'press' && now - this.start >= WHEEL_HOLD) this.mode = 'wheel';
  }

  /** The finger lifted. A plain tap steps to the next kind. */
  up(): KindStep | null {
    const tapped = this.mode === 'press';
    this.mode = 'none';
    return tapped ? 'next' : null;
  }

  cancel(): void {
    this.mode = 'none';
  }
}
