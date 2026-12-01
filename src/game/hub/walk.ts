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

  constructor(solids: readonly Box[], start: Point, facing = Math.PI) {
    this.nav = new NavGrid(HUB_WIDTH, HUB_DEPTH, solids, 0.5);
    this.field = new FlowField(this.nav);
    const spot = this.nav.nearestWalkable(start.x, start.z);
    this.x = spot.x;
    this.z = spot.z;
    this.facing = facing;
  }

  /** Walks toward a point (snapped to open ground), round anything in the way. */
  walkTo(x: number, z: number): void {
    const spot = this.nav.isWalkable(x, z) ? { x, z } : this.nav.nearestWalkable(x, z);
    this.goal = spot;
    this.field.compute(this.nav.cellIndexAt(spot.x, spot.z));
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
        const slow = Math.min(1, far / (HUB_SPEED * dt * 1.5));
        dx *= slow;
        dz *= slow;
      } else {
        const cell = this.nav.cellIndexAt(this.x, this.z);
        dx = this.field.dirX[cell];
        dz = this.field.dirZ[cell];
        if (dx === 0 && dz === 0) this.goal = null;
      }
    }
    const length = Math.hypot(dx, dz);
    if (length > 1) {
      dx /= length;
      dz /= length;
    }
    const want = Math.min(1, length);
    this.speed += (want * HUB_SPEED - this.speed) * Math.min(1, dt * 12);
    if (length < 0.01) return arrived;
    this.facing = Math.atan2(dx, dz);
    const step = HUB_SPEED * dt;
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
