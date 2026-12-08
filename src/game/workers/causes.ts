import type { DeathCause } from './squad';

/**
 * Losses you can read (J6): the picture for what took a Sproutling. It floats up where one is
 * lost and fades in a second, and the day's card counts the day's losses by it.
 */
export const CAUSE_ICONS: Record<DeathCause, string> = {
  fire: '🔥',
  water: '💧',
  shock: '⚡',
  crushed: '💥',
  eaten: '🦷',
};

/** The causes in the order the day's card lists them. */
export const CAUSES: readonly DeathCause[] = ['eaten', 'crushed', 'fire', 'water', 'shock'];
