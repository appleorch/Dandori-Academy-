import type { FlowField } from '../pathfinding/flowField';
import type { NavGrid, Point } from './NavGrid';

/**
 * Where a walk to a tapped place should really end: the place itself when the walker can get
 * there, otherwise the nearest place they can. `field` must be a field toward the walker (the
 * squad's field, aimed at the Warden), so its finite cells are the ground joined to them.
 * Returns null when nothing is joined to the walker at all.
 */
export function reachableSpot(nav: NavGrid, field: FlowField, at: Point): Point | null {
  const spot = nav.isWalkable(at.x, at.z) ? at : nav.nearestWalkable(at.x, at.z);
  if (Number.isFinite(field.dist[nav.cellIndexAt(spot.x, spot.z)])) return spot;
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < field.dist.length; i++) {
    if (!Number.isFinite(field.dist[i])) continue;
    const d = Math.hypot(nav.centerX(i) - at.x, nav.centerZ(i) - at.z);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best < 0 ? null : { x: nav.centerX(best), z: nav.centerZ(best) };
}

/**
 * Watches a walk for being stuck: pressed against a wall or a cliff it cannot get round, the
 * walker stops moving. `update` returns true once they have moved less than `travel` units in
 * `patience` seconds, and the walk should then be given up. (Distance to the goal is no guide:
 * a way round a long wall leads away from the goal for a while.)
 */
export class WalkWatch {
  private anchorX = NaN;
  private anchorZ = NaN;
  private since = 0;

  constructor(
    private readonly patience = 1.5,
    private readonly travel = 0.5,
  ) {}

  /** Starts watching a new walk. */
  reset(): void {
    this.anchorX = NaN;
    this.since = 0;
  }

  update(x: number, z: number, dt: number): boolean {
    if (
      Number.isNaN(this.anchorX) ||
      Math.hypot(x - this.anchorX, z - this.anchorZ) >= this.travel
    ) {
      this.anchorX = x;
      this.anchorZ = z;
      this.since = 0;
      return false;
    }
    this.since += dt;
    return this.since >= this.patience;
  }
}
