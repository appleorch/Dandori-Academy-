/**
 * Sending a crew in one gesture (L1), read from the throw press however it is made (a click, a
 * tap or a pad button): a second press soon after the first, in the same place, asks for just
 * the crew a haul needs; a press held still asks for a full crew. Single presses still throw one
 * at a time, so this only says what was asked: the game loop checks there is a haul there.
 */
export type CrewAsk = 'crew' | 'crewFull';

/** A second press within this long of the first is a double. */
export const DOUBLE_MS = 320;
/** A press held still this long asks for a full crew. */
export const HOLD_MS = 450;
/** How far (as a share of the screen's half-width) a press may wander and still count. */
export const STILL = 0.06;

export class CrewGesture {
  private held = false;
  private startedAt = 0;
  private startX = 0;
  private startY = 0;
  /** Whether this press has wandered off, or already asked for something. */
  private spent = false;
  /** The last press's start, for a double. */
  private lastAt = -Infinity;
  private lastX = 0;
  private lastY = 0;

  /**
   * Fed every frame with whether throw is held and where the pointer is (in screen units of
   * -1 to 1); returns what was asked this frame, if anything.
   */
  update(held: boolean, x: number, y: number, now: number): CrewAsk | null {
    if (held && !this.held) {
      this.held = true;
      const double =
        now - this.lastAt <= DOUBLE_MS && Math.hypot(x - this.lastX, y - this.lastY) <= STILL;
      this.startedAt = now;
      this.startX = x;
      this.startY = y;
      this.spent = double;
      // A third press starts afresh rather than making another double.
      this.lastAt = double ? -Infinity : now;
      this.lastX = x;
      this.lastY = y;
      return double ? 'crew' : null;
    }
    if (!held) {
      this.held = false;
      return null;
    }
    if (this.spent) return null;
    if (Math.hypot(x - this.startX, y - this.startY) > STILL) {
      this.spent = true;
      return null;
    }
    if (now - this.startedAt >= HOLD_MS) {
      this.spent = true;
      // A long press is not the first half of a double.
      this.lastAt = -Infinity;
      return 'crewFull';
    }
    return null;
  }

  /** Forgets any press: the day stopped, or the view jumped. */
  cancel(): void {
    this.held = false;
    this.spent = true;
    this.lastAt = -Infinity;
  }
}
