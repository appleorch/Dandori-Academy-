import {
  DEEP,
  SHALLOW,
  SWIM_FACTOR,
  WADE_FACTOR,
  groundAllows,
  slopeFactor,
  type HeightField,
} from '../world/terrain';

/** Axis-aligned obstacle footprint: centre plus full width (x) and depth (z). */
/** The tallest cliff face the Warden climbs with the Grapple Vine. */
export const GRAPPLE_REACH = 6.5;

export interface Box {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface Point {
  x: number;
  z: number;
}

/**
 * A one-way edge: a strip of ground that can be stepped down off in the direction
 * (dx, dz) and never climbed back up. Each of dx and dz is -1, 0 or 1.
 */
export interface Ledge extends Box {
  dx: number;
  dz: number;
}

/** The four drop directions a ledge can face. */
const DROPS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** The eight neighbour offsets, orthogonals first. */
export const NEIGHBORS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * Uniform walkability grid centred on the world origin. Obstacles are inflated by
 * the agent radius, so agents can be treated as points.
 */
export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  readonly minX: number;
  readonly minZ: number;
  readonly blocked: Uint8Array;
  /** Per cell: 0, or 1 + the index of its drop direction in DROPS for a ledge cell. */
  readonly ledge: Uint8Array;

  constructor(
    width: number,
    depth: number,
    obstacles: readonly Box[],
    private readonly agentRadius = 0.45,
  ) {
    this.cols = Math.ceil(width);
    this.rows = Math.ceil(depth);
    this.minX = -width / 2;
    this.minZ = -depth / 2;
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.ledge = new Uint8Array(this.cols * this.rows);
    this.setObstacles(obstacles);
  }

  /** Rebuilds which cells are blocked, for when a wall appears or disappears. */
  setObstacles(obstacles: readonly Box[]): void {
    this.stepCache = null;
    this.blocked.fill(0);
    for (let cz = 0; cz < this.rows; cz++) {
      for (let cx = 0; cx < this.cols; cx++) {
        const x = this.minX + cx + 0.5;
        const z = this.minZ + cz + 0.5;
        for (const box of obstacles) {
          if (
            Math.abs(x - box.x) < box.w / 2 + this.agentRadius &&
            Math.abs(z - box.z) < box.d / 2 + this.agentRadius
          ) {
            this.blocked[cz * this.cols + cx] = 1;
            break;
          }
        }
      }
    }
  }

  /**
   * Each cell's conveyor belt direction, if it lies on one (both 0 if not): read by the flow
   * fields hauls follow, so a crew goes the way a belt runs rather than walking beside it.
   */
  beltX: Float32Array | null = null;
  beltZ: Float32Array | null = null;

  /** Marks the cells of each belt with the way it runs. */
  setBelts(
    belts: readonly { x: number; z: number; w: number; d: number; dx: number; dz: number }[],
  ): void {
    if (belts.length === 0) {
      this.beltX = this.beltZ = null;
      return;
    }
    const bx = new Float32Array(this.cols * this.rows);
    const bz = new Float32Array(this.cols * this.rows);
    for (const belt of belts) {
      const len = Math.hypot(belt.dx, belt.dz) || 1;
      for (let cz = 0; cz < this.rows; cz++) {
        for (let cx = 0; cx < this.cols; cx++) {
          const x = this.minX + cx + 0.5;
          const z = this.minZ + cz + 0.5;
          if (Math.abs(x - belt.x) <= belt.w / 2 && Math.abs(z - belt.z) <= belt.d / 2) {
            bx[cz * this.cols + cx] = belt.dx / len;
            bz[cz * this.cols + cx] = belt.dz / len;
          }
        }
      }
    }
    this.beltX = bx;
    this.beltZ = bz;
  }

  /** Marks the cells of each ledge with its drop direction. */
  setLedges(ledges: readonly Ledge[]): void {
    this.stepCache = null;
    this.ledge.fill(0);
    for (const ledge of ledges) {
      const code = DROPS.findIndex(([dx, dz]) => dx === ledge.dx && dz === ledge.dz) + 1;
      for (let cz = 0; cz < this.rows; cz++) {
        for (let cx = 0; cx < this.cols; cx++) {
          const x = this.minX + cx + 0.5;
          const z = this.minZ + cz + 0.5;
          if (Math.abs(x - ledge.x) < ledge.w / 2 && Math.abs(z - ledge.z) < ledge.d / 2) {
            this.ledge[cz * this.cols + cx] = code;
          }
        }
      }
    }
  }

  /**
   * The level's terrain, when it has one: moves between cells are then judged by the ground
   * (too steep to climb, too deep to drop), and walking speed follows the slope.
   */
  terrain: HeightField | null = null;

  setTerrain(field: HeightField | null): void {
    this.stepCache = null;
    this.terrain = field;
  }

  /**
   * Water over terrain, per cell: 0 dry, 1 shallow, 2 deep (see `waterCells`). On a grid made
   * for those who cannot swim, deep cells are as solid as walls; shallows slow everyone.
   */
  water: Uint8Array | null = null;
  private deepIsSolid = false;

  setWater(depth: Uint8Array | null, deepIsSolid: boolean): void {
    this.stepCache = null;
    this.water = depth;
    this.deepIsSolid = deepIsSolid;
  }

  /** How deep the water is in a cell: 0 dry, 1 shallow, 2 deep. */
  waterAt(x: number, z: number): number {
    return this.water ? this.water[this.cellIndexAt(x, z)] : 0;
  }

  /** True when stepping into cell (cx, cz) in direction (dx, dz) would climb a ledge. */
  private climbs(cx: number, cz: number, dx: number, dz: number): boolean {
    if (cx < 0 || cz < 0 || cx >= this.cols || cz >= this.rows) return false;
    if (this.ledgeClimbs(cx, cz, dx, dz)) return true;
    if (this.terrain) {
      const fx = cx - Math.sign(dx);
      const fz = cz - Math.sign(dz);
      if (fx < 0 || fz < 0 || fx >= this.cols || fz >= this.rows) return false;
      return this.groundBlocks(fz * this.cols + fx, cz * this.cols + cx);
    }
    return false;
  }

  /** True when entering ledge cell (cx, cz) in direction (dx, dz) would climb it. */
  private ledgeClimbs(cx: number, cz: number, dx: number, dz: number): boolean {
    const code = this.ledge[cz * this.cols + cx];
    if (code === 0) return false;
    const [lx, lz] = DROPS[code - 1];
    return dx * lx + dz * lz < 0;
  }

  /** Whether the ground forbids going from one cell to another (too steep up, too deep down). */
  private groundBlocks(from: number, to: number): boolean {
    const field = this.terrain;
    if (!field || from === to) return false;
    const run = Math.max(
      1,
      Math.hypot(
        (to % this.cols) - (from % this.cols),
        Math.floor(to / this.cols) - Math.floor(from / this.cols),
      ),
    );
    return !groundAllows(field.cell(from), field.cell(to), run);
  }

  /** True when a straight move between two nearby points would climb up a ledge, or a rise too steep. */
  climbsBetween(x0: number, z0: number, x1: number, z1: number, climber = false): boolean {
    const from = this.cellIndexAt(x0, z0);
    const to = this.cellIndexAt(x1, z1);
    if (from === to) return false;
    // With the Grapple Vine, any ledge and any cliff face up to a terrace's height is climbed.
    if (climber) {
      return (
        this.terrain !== null && this.terrain.cell(to) - this.terrain.cell(from) > GRAPPLE_REACH
      );
    }
    if (this.groundBlocks(from, to)) return true;
    if (this.ledge[to] === 0) return false;
    const code = this.ledge[to];
    const [lx, lz] = DROPS[code - 1];
    return (x1 - x0) * lx + (z1 - z0) * lz < 0;
  }

  /** The ground's height at a point (0 on a level without terrain). */
  groundAt(x: number, z: number): number {
    return this.terrain ? this.terrain.at(x, z) : 0;
  }

  /** How a move of (dx, dz) from (x, z) is sped up or slowed by the slope (1 on flat ground). */
  slope(x: number, z: number, dx: number, dz: number): number {
    if (!this.terrain) return 1;
    const rise = this.terrain.at(x + dx, z + dz) - this.terrain.at(x, z);
    let factor = slopeFactor(rise, Math.hypot(dx, dz));
    // Wading is slow going, swimming a little less so.
    const water = this.water ? this.water[this.cellIndexAt(x, z)] : 0;
    if (water === SHALLOW) factor *= WADE_FACTOR;
    else if (water === DEEP) factor *= SWIM_FACTOR;
    return factor;
  }

  /** Whether a straight move between two nearby points is allowed: open ground, and no ledge climbed. */
  canMove(x0: number, z0: number, x1: number, z1: number): boolean {
    return this.isWalkable(x1, z1) && !this.climbsBetween(x0, z0, x1, z1);
  }

  /**
   * Whether an eye this high above the ground at (x0, z0) can see a point this high above the
   * ground at (x1, z1) over the terrain between (walls aside). Always true without terrain.
   */
  seesOver(x0: number, z0: number, x1: number, z1: number, eye = 1.2): boolean {
    const field = this.terrain;
    if (!field) return true;
    const h0 = field.at(x0, z0) + eye;
    const h1 = field.at(x1, z1) + eye;
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.ceil(dist / 0.75));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (field.at(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) > h0 + (h1 - h0) * t) return false;
    }
    return true;
  }

  get size(): number {
    return this.blocked.length;
  }

  isBlockedCell(cx: number, cz: number): boolean {
    if (cx < 0 || cz < 0 || cx >= this.cols || cz >= this.rows) return true;
    const index = cz * this.cols + cx;
    if (this.blocked[index] === 1) return true;
    return this.deepIsSolid && this.water !== null && this.water[index] === DEEP;
  }

  /**
   * Per cell, which of the nine steps (dx, dz in -1..1, bit (dz + 1) * 3 + dx + 1) `canStep`
   * allows, worked out once and kept until walls, ledges, terrain or water change: flow fields
   * over a big field ask it hundreds of thousands of times.
   */
  private stepCache: Uint16Array | null = null;

  private steps(): Uint16Array {
    if (this.stepCache) return this.stepCache;
    const cache = new Uint16Array(this.cols * this.rows);
    for (let cz = 0; cz < this.rows; cz++) {
      for (let cx = 0; cx < this.cols; cx++) {
        let bits = 0;
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((dx !== 0 || dz !== 0) && this.stepAllowed(cx, cz, dx, dz)) {
              bits |= 1 << ((dz + 1) * 3 + dx + 1);
            }
          }
        }
        cache[cz * this.cols + cx] = bits;
      }
    }
    this.stepCache = cache;
    return cache;
  }

  /** A diagonal step is only legal when both adjacent orthogonal cells are free. */
  canStep(cx: number, cz: number, dx: number, dz: number): boolean {
    if (
      cx >= 0 &&
      cz >= 0 &&
      cx < this.cols &&
      cz < this.rows &&
      dx >= -1 &&
      dx <= 1 &&
      dz >= -1 &&
      dz <= 1 &&
      (dx !== 0 || dz !== 0)
    ) {
      return (this.steps()[cz * this.cols + cx] & (1 << ((dz + 1) * 3 + dx + 1))) !== 0;
    }
    return this.stepAllowed(cx, cz, dx, dz);
  }

  private stepAllowed(cx: number, cz: number, dx: number, dz: number): boolean {
    if (this.isBlockedCell(cx + dx, cz + dz)) return false;
    if (this.climbs(cx + dx, cz + dz, dx, dz)) return false;
    if (dx !== 0 && dz !== 0) {
      return !this.isBlockedCell(cx + dx, cz) && !this.isBlockedCell(cx, cz + dz);
    }
    return true;
  }

  isWalkable(x: number, z: number): boolean {
    return !this.isBlockedCell(Math.floor(x - this.minX), Math.floor(z - this.minZ));
  }

  /** Index of the cell containing the point, clamped into the grid. */
  cellIndexAt(x: number, z: number): number {
    const cx = Math.min(this.cols - 1, Math.max(0, Math.floor(x - this.minX)));
    const cz = Math.min(this.rows - 1, Math.max(0, Math.floor(z - this.minZ)));
    return cz * this.cols + cx;
  }

  centerX(index: number): number {
    return this.minX + (index % this.cols) + 0.5;
  }

  centerZ(index: number): number {
    return this.minZ + Math.floor(index / this.cols) + 0.5;
  }

  lineOfSight(x0: number, z0: number, x1: number, z1: number): boolean {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.4));
    let previous = this.cellIndexAt(x0, z0);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + dx * t;
      const z = z0 + dz * t;
      if (!this.isWalkable(x, z)) return false;
      const cell = this.cellIndexAt(x, z);
      if (cell !== previous) {
        if (this.groundBlocks(previous, cell)) return false;
        if (this.ledge[cell] !== 0) {
          if (this.ledgeClimbs(cell % this.cols, Math.floor(cell / this.cols), dx, dz))
            return false;
        }
      }
      previous = cell;
    }
    return true;
  }

  /** The point itself when walkable, otherwise the centre of the closest walkable cell. */
  nearestWalkable(x: number, z: number): Point {
    if (this.isWalkable(x, z)) return { x, z };
    const start = this.cellIndexAt(x, z);
    const sx = start % this.cols;
    const sz = Math.floor(start / this.cols);
    let best = -1;
    let bestDist = Infinity;
    for (let radius = 0; radius <= Math.max(this.cols, this.rows) && best < 0; radius++) {
      for (let cz = sz - radius; cz <= sz + radius; cz++) {
        for (let cx = sx - radius; cx <= sx + radius; cx++) {
          if (Math.max(Math.abs(cx - sx), Math.abs(cz - sz)) !== radius) continue;
          if (this.isBlockedCell(cx, cz)) continue;
          const index = cz * this.cols + cx;
          const dist = Math.hypot(this.centerX(index) - x, this.centerZ(index) - z);
          if (dist < bestDist) {
            bestDist = dist;
            best = index;
          }
        }
      }
    }
    if (best < 0) throw new Error('NavGrid has no walkable cells');
    return { x: this.centerX(best), z: this.centerZ(best) };
  }
}
