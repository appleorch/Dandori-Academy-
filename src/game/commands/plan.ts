/**
 * Plan on the map (L5): up to three numbered pins dropped in the map zoom as the plan for the
 * day. They show in the field as faint markers, and each clears itself when the Warden reaches
 * its spot. Plain data, kept for the day only.
 */
export interface PlanPin {
  x: number;
  z: number;
}

/** The most pins in a day's plan. */
export const MAX_PLAN = 3;
/** How close the Warden must come for a pin to clear itself. */
export const PIN_REACHED = 3;
/** How close a tap on the map must be to a pin to take it away. */
export const PIN_TAP = 5;

/** The pin a tap on the map lands on, if any: the nearest within `PIN_TAP`. */
export function pinAt(plan: readonly PlanPin[], x: number, z: number): number {
  let best = -1;
  let bestDist = PIN_TAP;
  plan.forEach((pin, i) => {
    const d = Math.hypot(pin.x - x, pin.z - z);
    if (d <= bestDist) {
      best = i;
      bestDist = d;
    }
  });
  return best;
}

/** Drops a pin, or takes one away if dropped on it. With three down, the oldest goes. */
export function dropPin(plan: readonly PlanPin[], x: number, z: number): PlanPin[] {
  const on = pinAt(plan, x, z);
  if (on >= 0) return plan.filter((_, i) => i !== on);
  return [...plan, { x, z }].slice(-MAX_PLAN);
}

/** The plan once the Warden stands at a point: any pin reached is done and goes. */
export function pinsLeft(plan: readonly PlanPin[], x: number, z: number): readonly PlanPin[] {
  const left = plan.filter((pin) => Math.hypot(pin.x - x, pin.z - z) > PIN_REACHED);
  return left.length === plan.length ? plan : left;
}
