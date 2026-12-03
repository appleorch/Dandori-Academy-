/**
 * The Warden's gear: kept for good once a boss gives it up (story only). Gear protects the
 * Warden alone, never the squad: the kinds keep their jobs.
 */
export type Gear = 'emberMantle' | 'insulatedBoots' | 'divingBell' | 'grappleVine';

export const GEAR: readonly Gear[] = ['emberMantle', 'insulatedBoots', 'divingBell', 'grappleVine'];
