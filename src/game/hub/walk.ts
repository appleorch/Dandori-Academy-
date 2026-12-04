import { NavGrid, type Box, type Point } from '../navigation/NavGrid';
import { FlowField } from '../pathfinding/flowField';
import { HUB_DEPTH, HUB_WIDTH } from './layout';

/** The Warden's walking speed at the home base, units a second: a stroll, a little brisk. */
export const HUB_SPEED = 9;

/**
 * Walking round the home base: keys or a stick push the Warden directly, sliding along walls; a
 * tap or click on the ground walks them there round whatever is in the way.
 */
export class HubWalker {
  readonly nav: NavGrid;
  private readonly field: FlowField;
  x: number;
  z: number;
  facing: number;
  speed = 0;
  /** Where a tap or click asked to go, if anywhere. */
  goal: Point | null = null;
  /** The corners still to turn on the way to the goal, the goal last. */
  private corners: Point[] = [];

  /** Walking speed, units a second: a stroll outdoors, a little slower in a room. */
  private readonly pace: number;

  constructor(
    solids: readonly Box[],
    start: Point,
    facing = Math.PI,
    size: { w: number; d: number; pace?: number } = { w: HUB_WIDTH, d: HUB_DEPTH },
  ) {
    this.nav = new NavGrid(size.w, size.d, solids, 0.5);
    this.pace = size.pace ?? HUB_SPEED;
    this.field = new FlowField(this.nav);
    const spot = this.nav.nearestWalkable(start.x, start.z);
    this.x = spot.x;
    this.z = spot.z;
    this.facing = facing;
  }

  /** Puts the Warden straight down at a point (snapped to open ground): quick travel. */
  place(x: number, z: number, facing = this.facing): void {
    const spot = this.nav.isWalkable(x, z) ? { x, z } : this.nav.nearestWalkable(x, z);
    this.x = spot.x;
    this.z = spot.z;
    this.facing = facing;
    this.speed = 0;
    this.goal = null;
    this.corners = [];
  }

  /**
   * Walks toward a point (snapped to open ground), round anything in the way. A point that cannot
   * be reached from here (cut off by a ledge or fenced in) is swapped for the nearest one that can.
   */
  walkTo(x: number, z: number): void {
    let spot = this.nav.isWalkable(x, z) ? { x, z } : this.nav.nearestWalkable(x, z);
    const here = this.nav.cellIndexAt(this.x, this.z);
    this.field.compute(this.nav.cellIndexAt(spot.x, spot.z));
    if (this.field.dist[here] === Infinity) {
      const near = this.nearestReachable(spot);
      if (!near) {
        this.goal = null;
        return;
      }
      spot = near;
      this.field.compute(this.nav.cellIndexAt(spot.x, spot.z));
    }
    this.goal = spot;
    this.corners = this.plan(spot);
  }

  /**
   * Routes into one place from many starts, for whoever else walks the grounds: one field toward
   * `goal`, and from each start the corners to turn on the way (the goal last), or null for a
   * start cut off from it. The walker itself does not move.
   */
  routesInto(goal: Point, starts: readonly Point[]): (Point[] | null)[] {
    const spot = this.nav.isWalkable(goal.x, goal.z)
      ? goal
      : this.nav.nearestWalkable(goal.x, goal.z);
    this.field.compute(this.nav.cellIndexAt(spot.x, spot.z));
    return starts.map((start) => {
      const from = this.nav.isWalkable(start.x, start.z)
        ? start
        : this.nav.nearestWalkable(start.x, start.z);
      if (this.field.dist[this.nav.cellIndexAt(from.x, from.z)] === Infinity) return null;
      return [from, ...this.plan(spot, from)];
    });
  }

  /** The centre of the cell closest to a point that a walk from here can get to, if any. */
  private nearestReachable(target: Point): Point | null {
    // Fields run toward their goal, so a field toward here marks the cells joined to here; with no
    // one-way ledges at the home base that is the same as the cells reachable from here.
    this.field.compute(this.nav.cellIndexAt(this.x, this.z));
    const { dist } = this.field;
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] === Infinity) continue;
      const d = Math.hypot(this.nav.centerX(i) - target.x, this.nav.centerZ(i) - target.z);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best < 0 ? null : { x: this.nav.centerX(best), z: this.nav.centerZ(best) };
  }

  /**
   * The corners of the walk to the goal: the field's cell-by-cell path pulled tight, so the walk
   * runs straight from corner to corner instead of zigzagging along the grid.
   */
  private plan(goal: Point, start: Point = { x: this.x, z: this.z }): Point[] {
    const { nav, field } = this;
    const cells: number[] = [];
    let cell = nav.cellIndexAt(start.x, start.z);
    for (let i = 0; i < nav.size && field.dist[cell] > 0; i++) {
      const dx = Math.round(field.dirX[cell] * Math.SQRT2);
      const dz = Math.round(field.dirZ[cell] * Math.SQRT2);
      if (dx === 0 && dz === 0) break;
      cell += dz * nav.cols + dx;
      cells.push(cell);
    }
    const corners: Point[] = [];
    let from: Point = start;
    for (let i = 0; i + 1 < cells.length; i++) {
      const next = cells[i + 1];
      if (nav.lineOfSight(from.x, from.z, nav.centerX(next), nav.centerZ(next))) continue;
      from = { x: nav.centerX(cells[i]), z: nav.centerZ(cells[i]) };
      corners.push(from);
    }
    corners.push(goal);
    return corners;
  }

  /**
   * One step: `push` is the stick or keys (length up to 1), which cancels a walk to a point.
   * Returns true when a walk to a point has just arrived.
   */
  step(dt: number, push: Point): boolean {
    let dx = push.x;
    let dz = push.z;
    let arrived = false;
    if (Math.hypot(dx, dz) > 0.1) {
      this.goal = null;
    } else if (this.goal) {
      const gx = this.goal.x - this.x;
      const gz = this.goal.z - this.z;
      const far = Math.hypot(gx, gz);
      if (far < 0.35) {
        this.goal = null;
        arrived = true;
        dx = 0;
        dz = 0;
      } else if (this.nav.lineOfSight(this.x, this.z, this.goal.x, this.goal.z)) {
        dx = gx / far;
        dz = gz / far;
        // Ease in on the last step, so the Warden does not overshoot.
        const slow = Math.min(1, far / (this.pace * dt * 1.5));
        dx *= slow;
        dz *= slow;
      } else {
        // Skip every corner already passed or in sight beyond.
        const { corners, nav } = this;
        while (
          corners.length > 1 &&
          (Math.hypot(corners[0].x - this.x, corners[0].z - this.z) < 0.3 ||
            nav.lineOfSight(this.x, this.z, corners[1].x, corners[1].z))
        ) {
          corners.shift();
        }
        const next = corners[0];
        const wx = next.x - this.x;
        const wz = next.z - this.z;
        const len = Math.hypot(wx, wz) || 1;
        dx = wx / len;
        dz = wz / len;
      }
    }
    const length = Math.hypot(dx, dz);
    if (length > 1) {
      dx /= length;
      dz /= length;
    }
    const want = Math.min(1, length);
    this.speed += (want * this.pace - this.speed) * Math.min(1, dt * 12);
    if (length < 0.01) return arrived;
    this.facing = Math.atan2(dx, dz);
    const step = this.pace * dt;
    const nx = this.x + dx * step;
    const nz = this.z + dz * step;
    // Slide along whatever is in the way: try the whole step, then each half of it.
    if (this.nav.isWalkable(nx, nz)) {
      this.x = nx;
      this.z = nz;
    } else if (this.nav.isWalkable(nx, this.z)) {
      this.x = nx;
    } else if (this.nav.isWalkable(this.x, nz)) {
      this.z = nz;
    }
    return arrived;
  }
}
