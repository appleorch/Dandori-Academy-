import type { LevelSpec } from '../../levelTypes';
import { GROWING_FIELDS } from './growing';
import { HUNT_FIELDS } from './hunt';
import { TRIAL_FIELDS } from './trial';
import { ESCORT_FIELDS } from './escort';
import { EXPEDITION_FIELDS } from './expedition';

/** Every challenge field, challenge by challenge, each in its own order. */
export const CHALLENGE_SPECS: readonly LevelSpec[] = [
  ...GROWING_FIELDS,
  ...HUNT_FIELDS,
  ...TRIAL_FIELDS,
  ...ESCORT_FIELDS,
  ...EXPEDITION_FIELDS,
];
