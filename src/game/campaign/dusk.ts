import type { LevelSpec } from '../world/levelTypes';

/**
 * A dusk run, by choice (ROADMAP L8): some evenings the Warden can set off late instead of in
 * the morning. It is a story day like any other, but:
 *
 * - **short**: the sun is already low, so the day is a fraction of the usual length;
 * - **glowing beasts**: every small beast beaten here is back (without its usual wait), and
 *   they are all fiercer, as on Hard, with the Warden more fragile;
 * - **rare finds**: every Glowcap is up from the start, worth twice as much, and lasts till dark;
 * - **only the safe rings**: at nightfall a Sproutling following the Warden is not safe, only one
 *   inside the Kiln's ring or a lit beacon's (and Relaxed spares nobody).
 *
 * It opens after the first days and then waits a few days between runs.
 */
export const DUSK = {
  /** The first story day a dusk run can be chosen for. */
  fromDay: 6,
  /** Days to wait after a dusk run before the next. */
  gap: 3,
  /** The dusk run's length, as a share of the section's day. */
  length: 0.4,
  /** Glowcaps at dusk are worth this many times their weight. */
  glowcapWeight: 2,
} as const;

/** Whether a dusk run can be chosen for the story's next day. */
export function duskOpen(state: { day: number; lastDusk?: number; tutorial: string }): boolean {
  if (state.tutorial === 'pending') return false;
  const next = state.day + 1;
  if (next < DUSK.fromDay) return false;
  return state.lastDusk === undefined || next - state.lastDusk > DUSK.gap;
}

/** The day's field at dusk (the beasts' return is chosen in dayField). */
export function withDusk<T extends LevelSpec>(spec: T): T {
  const dayLength = Math.round(spec.dayLength * DUSK.length);
  return {
    ...spec,
    dusk: true,
    dayLength,
    blooms: spec.blooms?.map((bloom) => ({
      ...bloom,
      at: 0,
      lifetime: dayLength,
      weight: bloom.weight * DUSK.glowcapWeight,
    })),
  };
}
