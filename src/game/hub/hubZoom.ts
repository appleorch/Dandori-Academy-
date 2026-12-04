/**
 * The home base camera's zoom: a pinch on a phone or the mouse wheel on a desktop moves the
 * camera in and out, between a close, low look along the paths and a high view over the town.
 * One home base is shown at a time, so this is plain shared state.
 */
export const HUB_ZOOM = { min: 0.42, max: 2.6 } as const;

export const hubZoom = {
  /** 1 is the usual distance; less is closer. */
  value: 1,
  /** True while two fingers are on the screen: taps then neither walk nor pick. */
  pinching: false,
};

export function zoomBy(factor: number): void {
  hubZoom.value = Math.min(HUB_ZOOM.max, Math.max(HUB_ZOOM.min, hubZoom.value * factor));
}

/**
 * The camera's distance behind and height above at the current zoom. Closer in, the camera
 * also drops lower, looking along the ground rather than down on it.
 */
export function zoomed(back: number, up: number): { back: number; up: number } {
  const z = hubZoom.value;
  return { back: back * z, up: up * z ** 1.6 };
}
