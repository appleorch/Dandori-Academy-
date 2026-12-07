import type { SimEventType } from '../simulation/events';

/**
 * A phone's buzz for what happens in the field (I5): a light tap for a throw, a firmer one for
 * the Warden being hurt. Only phones that can vibrate from a web page do it (Android's browsers;
 * iPhones do not allow it), and only while the setting is on.
 */
export const BUZZES: Partial<Record<SimEventType, number | readonly number[]>> = {
  throw: 8,
  captainHurt: [45, 35, 70],
};

/** A buzz this soon after the last is dropped, so a stream of throws is not one long hum. */
export const BUZZ_GAP = 0.07;

export class Haptics {
  enabled = true;
  private last = -Infinity;

  constructor(private readonly vibrate: (pattern: number | number[]) => unknown = deviceVibrate) {}

  /** Buzzes for an event, if it has a buzz and one has not just been felt. A hurt always comes through. */
  buzz(type: SimEventType, now: number): boolean {
    const pattern = BUZZES[type];
    if (!this.enabled || pattern === undefined) return false;
    if (type !== 'captainHurt' && now - this.last < BUZZ_GAP) return false;
    this.last = now;
    this.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
    return true;
  }
}

function deviceVibrate(pattern: number | number[]): unknown {
  const nav = (globalThis as { navigator?: { vibrate?: (p: number | number[]) => boolean } })
    .navigator;
  return nav?.vibrate?.(pattern);
}
