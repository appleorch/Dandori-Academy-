import { NEIGHBORS, type NavGrid } from '../navigation/NavGrid';
import { MinHeap } from './minHeap';

/** How much shorter a step along a belt counts, and how much longer a step against one. */
export const BELT_WITH = 0.45;
export const BELT_AGAINST = 3;

/**
 * Shared shortest-path field toward one goal cell. Many agents heading to the same
 * place (the squad to the captain, hauls to the Kiln) read it instead of pathing individually.
 */
export class FlowField {
  readonly dirX: Float32Array;
  readonly dirZ: Float32Array;
  readonly dist: Float32Array;
  private goal = -1;
  /** A goal asked for with `target`, computed only when the field is first read. */
  private pending = -1;

  /**
   * `belts`: a field for hauls, which counts a step along a conveyor belt as shorter (the belt
   * carries the haul as the crew walks) and against one as longer.
   */
  constructor(
    private readonly nav: NavGrid,
    private readonly belts = false,
    /** Path distance past which the field is not spread (Infinity: the whole grid). */
    private readonly reach = Infinity,
  ) {
    this.dirX = new Float32Array(nav.size);
    this.dirZ = new Float32Array(nav.size);
    this.dist = new Float32Array(nav.size);
  }

  /** Forgets the current goal, so the next compute runs even for the same goal. */
  invalidate(): void {
    this.goal = -1;
  }

  /**
   * Sets the goal without computing: the work is done by `ready`, the first time the field is
   * needed. For a goal that moves often (the Warden) and is read only now and then.
   */
  target(goal: number): void {
    this.pending = goal;
  }

  /** Computes the field for the goal last given to `target`, if not already done. */
  ready(): void {
    if (this.pending >= 0) this.compute(this.pending);
  }

  /** Recomputes the field for a goal cell. A repeat call with the same goal is free. */
  compute(goal: number): void {
    if (goal === this.goal) return;
    this.goal = goal;
    const { nav, dist, dirX, dirZ } = this;
    const { cols } = nav;
    dist.fill(Infinity);
    dirX.fill(0);
    dirZ.fill(0);
    if (nav.isBlockedCell(goal % nav.cols, Math.floor(goal / nav.cols))) return;

    const open = new MinHeap();
    const settled = new Uint8Array(nav.size);
    dist[goal] = 0;
    open.push(goal, 0);
    while (open.size > 0) {
      const current = open.pop();
      if (settled[current] === 1) continue;
      settled[current] = 1;
      const cx = current % cols;
      const cz = Math.floor(current / cols);
      for (const [dx, dz] of NEIGHBORS) {
        // Agents walk the field from `next` back to `current`, so that is the step to check.
        if (nav.isBlockedCell(cx + dx, cz + dz)) continue;
        if (!nav.canStep(cx + dx, cz + dz, -dx, -dz)) continue;
        const next = (cz + dz) * cols + cx + dx;
        const step = dx !== 0 && dz !== 0 ? Math.SQRT2 : 1;
        let cost = step;
        if (this.belts && nav.beltX && nav.beltZ) {
          // The agent steps from `next` towards `current`: (-dx, -dz).
          const along = (-dx * nav.beltX[next] - dz * nav.beltZ[next]) / step;
          if (along > 0.5) cost *= BELT_WITH;
          else if (along < -0.5) cost *= BELT_AGAINST;
        }
        const nextDist = dist[current] + cost;
        if (nextDist >= dist[next] || nextDist > this.reach) continue;
        dist[next] = nextDist;
        // The neighbour walks back toward `current`, i.e. against the expansion step.
        dirX[next] = -dx / step;
        dirZ[next] = -dz / step;
        open.push(next, nextDist);
      }
    }
  }
}
