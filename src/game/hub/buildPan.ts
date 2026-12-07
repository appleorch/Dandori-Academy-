/**
 * Build mode's free camera (I2a): where the view looks, moved by dragging the grounds with one
 * finger or the mouse (a pinch or the wheel still zooms). A building being carried sits at the
 * middle of the view, so dragging the grounds is also how it is moved. Shared plain state, as
 * one home base is shown at a time.
 */
export const buildPan = {
  x: 0,
  z: 0,
  /** When the last drag ended, so the tap that ends a drag picks nothing up. */
  draggedAt: -Infinity,
};

/** True just after a drag, when its lifting finger must not count as a tap. */
export function justDragged(now = performance.now()): boolean {
  return now - buildPan.draggedAt < 250;
}
