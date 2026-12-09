/**
 * The Warden's gear: kept for good once a boss gives it up (story only). Gear protects the
 * Warden alone, never the squad: the kinds keep their jobs.
 */
export type Gear =
  | 'emberMantle'
  | 'insulatedBoots'
  | 'divingBell'
  | 'grappleVine'
  /** The Icebuck's (C6): the Warden walks on frozen ponds. */
  | 'hobnails'
  /** The rooftops' Galewing's (C6): gusts no longer move the Warden. */
  | 'leadSoles';

export const GEAR: readonly Gear[] = [
  'emberMantle',
  'insulatedBoots',
  'divingBell',
  'grappleVine',
  'hobnails',
  'leadSoles',
];

/** The hazard or ground each piece of gear lets the Warden through, for the HUD and results. */
export const GEAR_ICON: Record<Gear, string> = {
  emberMantle: '🔥',
  insulatedBoots: '⚡',
  divingBell: '🫧',
  grappleVine: '🌿',
  hobnails: '❄️',
  leadSoles: '🌬️',
};
