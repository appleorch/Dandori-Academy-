/**
 * Where the guided morning's ghost finger should press on screen, in normalised device
 * coordinates: the relic to throw at, or the Warden to hold. Written by the game loop each
 * frame, read by the HUD's ghost finger; `on` is false when there is nothing to point at.
 */
export const ghostTarget: { x: number; y: number; on: boolean } = { x: 0, y: 0, on: false };

/** Where a coach's graded tip rings on the field (J2), before it is said; written by the loop. */
export const coachRing: { x: number; z: number; on: boolean } = { x: 0, z: 0, on: false };

/** Where the guided morning's highlight ring sits on the field (J2), written by the game loop. */
export const guideRing: { x: number; z: number; on: boolean } = { x: 0, z: 0, on: false };

/** Where the Warden stands on screen, in normalised device coordinates (J12's speech bubbles). */
export const wardenScreen: { x: number; y: number; on: boolean } = { x: 0, y: 0, on: false };
