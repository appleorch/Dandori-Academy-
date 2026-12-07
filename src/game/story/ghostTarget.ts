/**
 * Where the guided morning's ghost finger should press on screen, in normalised device
 * coordinates: the relic to throw at, or the Warden to hold. Written by the game loop each
 * frame, read by the HUD's ghost finger; `on` is false when there is nothing to point at.
 */
export const ghostTarget: { x: number; y: number; on: boolean } = { x: 0, y: 0, on: false };
