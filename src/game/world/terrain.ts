import type { Point } from '../navigation/NavGrid';

/**
 * Terrain with depth: a level's ground shaped by authored features (hills, ridges, valleys,
 * mesas, basins, slopes and flats) into a height field that the rules read as well as the
 * renderer. A move up a rise steeper than a step is refused, a drop deeper than a jump is
 * refused, and anything in between is a one-way way down, so cliffs, ledges, switchbacks and
 * valleys come out of the ground itself rather than out of walls.
 *
 * Features are applied in the order listed, each with its own blend: hills, ridges and mesas
 * raise the ground to their height (never lower it), valleys and basins carve it down to
 * theirs, and slopes and flats set it outright (to cut a path through a ridge, or level a
 * plaza). Heights may go below zero: riverbeds and lake beds.
 */

/** The steepest rise, in height per unit walked, that can be walked up. */
export const MAX_GRADE = 0.8;
/** The deepest drop a Sproutling, the Warden or a haul can step down off. */
export const MAX_DROP = 4;
/** A drop deeper than this costs the Warden a heart (Sproutlings are light enough not to mind). */
export const WARDEN_SAFE_DROP = 2.6;

interface Edged {
  /** Width of the soft edge, units; 0 for a sheer cliff. */
  edge?: number;
}

export type TerrainFeature =
  | ({ type: 'hill'; x: number; z: number; radius: number; height: number } & Edged)
  | ({ type: 'ridge'; path: readonly Point[]; width: number; height: number } & Edged)
  | ({ type: 'valley'; path: readonly Point[]; width: number; depth: number } & Edged)
  | ({ type: 'mesa'; x: number; z: number; w: number; d: number; height: number } & Edged)
  | ({ type: 'basin'; x: number; z: number; radius: number; depth: number } & Edged)
  | {
      /** A straight slope over a rectangle, from `from` at its low side to `to`, rising toward (dx, dz). */
      type: 'slope';
      x: number;
      z: number;
      w: number;
      d: number;
      from: number;
      to: number;
      dx: number;
      dz: number;
    }
  | ({ type: 'flat'; x: number; z: number; w: number; d: number; height: number } & Edged);

/** A soft fall from 1 (at t = 0) to 0 (at t = 1). */
function fall(t: number): number {
  if (t <= 0) return 1;
  if (t >= 1) return 0;
  return 0.5 + 0.5 * Math.cos(Math.PI * t);
}

/** How far outside a rectangle a point lies (0 inside). */
function outside(x: number, z: number, cx: number, cz: number, w: number, d: number): number {
  const ox = Math.max(0, Math.abs(x - cx) - w / 2);
  const oz = Math.max(0, Math.abs(z - cz) - d / 2);
  return Math.hypot(ox, oz);
}

/** Distance from a point to a polyline. */
function toPath(x: number, z: number, path: readonly Point[]): number {
  if (path.length === 1) return Math.hypot(x - path[0].x, z - path[0].z);
  let best = Infinity;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i];
    const b = path[i + 1];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const len2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / len2));
    best = Math.min(best, Math.hypot(x - (a.x + vx * t), z - (a.z + vz * t)));
  }
  return best;
}

/** How much of a feature's height applies at a distance `d` past its core (1 inside the core). */
function weight(d: number, edge: number): number {
  if (d <= 0) return 1;
  if (edge <= 0) return 0;
  return fall(d / edge);
}

/** The ground at (x, z) after one feature, given the ground before it. */
function apply(feature: TerrainFeature, x: number, z: number, ground: number): number {
  switch (feature.type) {
    case 'hill': {
      const edge = feature.edge ?? feature.radius;
      const core = Math.max(0, feature.radius - edge);
      const w = weight(Math.hypot(x - feature.x, z - feature.z) - core, edge);
      return Math.max(ground, ground + (feature.height - ground) * w);
    }
    case 'ridge': {
      const edge = feature.edge ?? feature.width / 2;
      const core = Math.max(0, feature.width / 2 - edge);
      const w = weight(toPath(x, z, feature.path) - core, edge);
      return Math.max(ground, ground + (feature.height - ground) * w);
    }
    case 'mesa': {
      const w = weight(
        outside(x, z, feature.x, feature.z, feature.w, feature.d),
        feature.edge ?? 0,
      );
      return Math.max(ground, ground + (feature.height - ground) * w);
    }
    case 'valley': {
      const edge = feature.edge ?? feature.width / 2;
      const core = Math.max(0, feature.width / 2 - edge);
      const w = weight(toPath(x, z, feature.path) - core, edge);
      return Math.min(ground, ground + (-feature.depth - ground) * w);
    }
    case 'basin': {
      const edge = feature.edge ?? feature.radius / 2;
      const core = Math.max(0, feature.radius - edge);
      const w = weight(Math.hypot(x - feature.x, z - feature.z) - core, edge);
      return Math.min(ground, ground + (-feature.depth - ground) * w);
    }
    case 'slope': {
      if (Math.abs(x - feature.x) > feature.w / 2 || Math.abs(z - feature.z) > feature.d / 2)
        return ground;
      const along =
        feature.dx !== 0
          ? ((x - feature.x) * Math.sign(feature.dx)) / feature.w + 0.5
          : ((z - feature.z) * Math.sign(feature.dz)) / feature.d + 0.5;
      return feature.from + (feature.to - feature.from) * Math.max(0, Math.min(1, along));
    }
    case 'flat': {
      const w = weight(
        outside(x, z, feature.x, feature.z, feature.w, feature.d),
        feature.edge ?? 0,
      );
      return ground + (feature.height - ground) * w;
    }
  }
}

/** The authored ground at a point, before any sampling. */
export function sampleTerrain(features: readonly TerrainFeature[], x: number, z: number): number {
  let ground = 0;
  for (const feature of features) ground = apply(feature, x, z, ground);
  return ground;
}

/**
 * A level's terrain sampled on its 1-unit grid: `cells` at each cell's centre (what the rules
 * read, one per nav cell) and `corners` at every grid point (what is drawn, and what `at` reads
 * between them).
 */
export class HeightField {
  readonly cols: number;
  readonly rows: number;
  readonly minX: number;
  readonly minZ: number;
  readonly cells: Float32Array;
  readonly corners: Float32Array;
  readonly lowest: number;
  readonly highest: number;

  constructor(width: number, depth: number, features: readonly TerrainFeature[]) {
    this.cols = Math.ceil(width);
    this.rows = Math.ceil(depth);
    this.minX = -width / 2;
    this.minZ = -depth / 2;
    this.cells = new Float32Array(this.cols * this.rows);
    this.corners = new Float32Array((this.cols + 1) * (this.rows + 1));
    let lowest = Infinity;
    let highest = -Infinity;
    for (let cz = 0; cz < this.rows; cz++) {
      for (let cx = 0; cx < this.cols; cx++) {
        const h = sampleTerrain(features, this.minX + cx + 0.5, this.minZ + cz + 0.5);
        this.cells[cz * this.cols + cx] = h;
      }
    }
    for (let vz = 0; vz <= this.rows; vz++) {
      for (let vx = 0; vx <= this.cols; vx++) {
        const h = sampleTerrain(features, this.minX + vx, this.minZ + vz);
        this.corners[vz * (this.cols + 1) + vx] = h;
        lowest = Math.min(lowest, h);
        highest = Math.max(highest, h);
      }
    }
    this.lowest = lowest;
    this.highest = highest;
  }

  /** The ground between grid points: bilinear over the corners, clamped to the field. */
  at(x: number, z: number): number {
    const fx = Math.max(0, Math.min(this.cols, x - this.minX));
    const fz = Math.max(0, Math.min(this.rows, z - this.minZ));
    const vx = Math.min(this.cols - 1, Math.floor(fx));
    const vz = Math.min(this.rows - 1, Math.floor(fz));
    const tx = fx - vx;
    const tz = fz - vz;
    const stride = this.cols + 1;
    const a = this.corners[vz * stride + vx];
    const b = this.corners[vz * stride + vx + 1];
    const c = this.corners[(vz + 1) * stride + vx];
    const d = this.corners[(vz + 1) * stride + vx + 1];
    const smooth = (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
    // Kept close to the cell's own height, so a point at the foot of a cliff stands at the
    // foot rather than part way up the face (on a walkable slope this changes nothing).
    const own =
      this.cells[
        Math.min(this.rows - 1, Math.floor(fz)) * this.cols +
          Math.min(this.cols - 1, Math.floor(fx))
      ];
    const play = MAX_GRADE * 0.75;
    return Math.max(own - play, Math.min(own + play, smooth));
  }

  /** The height the rules give a cell. */
  cell(index: number): number {
    return this.cells[index];
  }
}

/** Fields are built once per terrain (levels are often copied, the feature list is shared). */
const fields = new WeakMap<readonly TerrainFeature[], Map<string, HeightField>>();

export function heightFieldOf(level: {
  width: number;
  depth: number;
  terrain?: readonly TerrainFeature[];
}): HeightField | null {
  const features = level.terrain;
  if (!features || features.length === 0) return null;
  let bySize = fields.get(features);
  if (!bySize) {
    bySize = new Map();
    fields.set(features, bySize);
  }
  const key = `${level.width}x${level.depth}`;
  let field = bySize.get(key);
  if (!field) {
    field = new HeightField(level.width, level.depth, features);
    bySize.set(key, field);
  }
  return field;
}

/**
 * Whether a move from a cell of height `from` to a neighbour of height `to`, `run` units away,
 * is allowed by the ground: up no steeper than MAX_GRADE, down no deeper than MAX_DROP.
 */
export function groundAllows(from: number, to: number, run: number): boolean {
  const rise = to - from;
  if (rise > MAX_GRADE * run + 1e-4) return false;
  if (-rise > MAX_DROP) return false;
  return true;
}

/**
 * How walking speed changes with the ground along a move: uphill slows (a 0.5 grade is a
 * third slower), downhill helps a little.
 */
export function slopeFactor(rise: number, run: number): number {
  if (run <= 1e-6) return 1;
  const grade = rise / run;
  if (grade > 0) return 1 / (1 + 1.4 * Math.min(grade, MAX_GRADE));
  return 1 + 0.2 * Math.min(-grade, 1);
}

/**
 * How far above the Warden's feet each kind can be thrown onto higher ground. Sparklings fly
 * highest, Stonelings are heavy. A target higher than this is out of reach: the throw falls short
 * against the face below it.
 */
export const THROW_LIFT: Readonly<Record<string, number>> = {
  ember: 3.5,
  dew: 3.5,
  stone: 2,
  spark: 6,
  thorn: 3,
};

/** How high a throw rises above the higher of its two ends. */
const THROW_APEX = 2.5;

/**
 * Where a throw from (fromX, fromZ) aimed at (toX, toZ) really comes down on terrain: at the aim
 * if it can reach it, short of a rise too high for the kind, or against a ridge in the way.
 */
export function throwLanding(
  field: HeightField,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  lift: number,
): Point {
  const feet = field.at(fromX, fromZ);
  const hand = feet + 1;
  const dist = Math.hypot(toX - fromX, toZ - fromZ);
  if (dist < 1e-3) return { x: toX, z: toZ };
  const steps = Math.max(2, Math.ceil(dist / 0.5));
  // Out of reach: come back along the line to the last spot low enough to land on.
  let endT = 1;
  while (
    endT > 0 &&
    field.at(fromX + (toX - fromX) * endT, fromZ + (toZ - fromZ) * endT) - feet > lift
  ) {
    endT -= 1 / steps;
  }
  endT = Math.max(0, endT);
  const endX = fromX + (toX - fromX) * endT;
  const endZ = fromZ + (toZ - fromZ) * endT;
  const land = field.at(endX, endZ);
  const apex = Math.max(hand, land) + THROW_APEX;
  // The arc through hand height, the apex at the middle, and the ground where it lands.
  const arc = (t: number): number => {
    const base = hand + (land - hand) * t;
    const mid = (hand + land) / 2;
    return base + 4 * (apex - mid) * t * (1 - t);
  };
  const endSteps = Math.max(1, Math.ceil(steps * endT));
  for (let i = 1; i < endSteps; i++) {
    const t = i / endSteps;
    const x = fromX + (endX - fromX) * t;
    const z = fromZ + (endZ - fromZ) * t;
    // Into a ridge: it drops at the foot of the face.
    if (field.at(x, z) > arc(t)) {
      const back = Math.max(0, (i - 1) / endSteps);
      return { x: fromX + (endX - fromX) * back, z: fromZ + (endZ - fromZ) * back };
    }
  }
  return { x: endX, z: endZ };
}

/**
 * A lake over terrain: within its box, every cell whose ground lies below the surface is
 * water, as deep as the surface is above the ground. Its surface can be raised or lowered
 * during the story (a sluice opened, a cistern drained).
 */
export interface Lake {
  x: number;
  z: number;
  w: number;
  d: number;
  surface: number;
}

/** Water shallower than this is waded by anyone, slowly; deeper is a Dewling's alone. */
export const SHALLOW_DEPTH = 0.7;
/** Walking speed in shallow water, and a Dewling's in deep water. */
export const WADE_FACTOR = 0.65;
export const SWIM_FACTOR = 0.8;

/** Per cell: 0 dry, 1 shallow, 2 deep. */
export const DRY = 0;
export const SHALLOW = 1;
export const DEEP = 2;

/**
 * Which cells are water, and how deep, for these lakes at these surface levels. Cells of
 * ground at or above the surface stay dry, so a lake's shore is the terrain's own contour.
 */
export function waterCells(
  field: HeightField,
  lakes: readonly Lake[],
  surfaces: readonly number[],
  /** Rain: this much more depth over the water there is, without moving the shore. */
  rise = 0,
): { depth: Uint8Array; surface: Float32Array } {
  const depth = new Uint8Array(field.cols * field.rows);
  const surface = new Float32Array(field.cols * field.rows).fill(Number.NaN);
  lakes.forEach((lake, i) => {
    const level = surfaces[i] ?? lake.surface;
    const x0 = Math.max(0, Math.floor(lake.x - lake.w / 2 - field.minX));
    const x1 = Math.min(field.cols - 1, Math.ceil(lake.x + lake.w / 2 - field.minX) - 1);
    const z0 = Math.max(0, Math.floor(lake.z - lake.d / 2 - field.minZ));
    const z1 = Math.min(field.rows - 1, Math.ceil(lake.z + lake.d / 2 - field.minZ) - 1);
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        const index = cz * field.cols + cx;
        const under = level - field.cells[index];
        if (under <= 0.05) continue;
        const band = under + rise < SHALLOW_DEPTH ? SHALLOW : DEEP;
        if (band > depth[index]) depth[index] = band;
        if (!(surface[index] >= level)) surface[index] = level;
      }
    }
  });
  return { depth, surface };
}
