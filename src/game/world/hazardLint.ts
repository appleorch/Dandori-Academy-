import { NavGrid, NEIGHBORS, type Point } from '../navigation/NavGrid';
import { FlowField } from '../pathfinding/flowField';
import type { LevelDefinition } from './levelTypes';
import { heightFieldOf } from './terrain';

/**
 * The hazard rule (ROADMAP pillar 3): every flame vent, spark coil and drip has a purpose. It
 * guards a reward (a find close by), lies on a haul's way home, or blocks a passage that has to
 * be crossed (a chokepoint). A hazard in open ground that is simply walked round is a mistake.
 */

export type HazardPurpose = 'reward' | 'route' | 'choke';

export interface HazardCheck {
  kind: 'vent' | 'coil' | 'drip';
  index: number;
  at: Point;
  purposes: HazardPurpose[];
}

/** A find this close to a hazard is guarded by it. */
const REWARD_RADIUS = 7;
/** How far round a hazard a chokepoint is looked for. */
const WINDOW = 12;

/** Distance from a point to a segment. */
function toSegment(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const len2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / len2));
  return Math.hypot(p.x - (a.x + vx * t), p.z - (a.z + vz * t));
}

interface Shape {
  kind: HazardCheck['kind'];
  index: number;
  a: Point;
  b: Point;
  reach: number;
}

function shapesOf(level: LevelDefinition): Shape[] {
  return [
    ...(level.vents ?? []).map((v, index) => ({
      kind: 'vent' as const,
      index,
      a: v,
      b: v,
      reach: 2,
    })),
    ...(level.coils ?? []).map((c, index) => ({
      kind: 'coil' as const,
      index,
      a: c.a,
      b: c.b,
      reach: 1.1,
    })),
    ...(level.drips ?? []).map((d, index) => ({
      kind: 'drip' as const,
      index,
      a: d,
      b: d,
      reach: 1.6,
    })),
  ];
}

/** The level's walking grid, with its terrain, as the lint and the level viewer see it. */
export function levelNav(level: LevelDefinition): NavGrid {
  const walls = [
    ...level.obstacles,
    ...(level.gates ?? []),
    ...(level.water ?? []),
    ...(level.bridges ?? []).filter((bridge) => !bridge.built),
  ];
  const nav = new NavGrid(level.width, level.depth, walls);
  nav.setLedges(level.ledges ?? []);
  nav.setTerrain(heightFieldOf(level));
  return nav;
}

/**
 * Every treasure's way home to the Kiln, as the cells a haul walks (empty for one that cannot
 * get home with every gate shut and no bridge built).
 */
export function routesHome(level: LevelDefinition): { nav: NavGrid; routes: number[][] } {
  const nav = levelNav(level);
  const home = new FlowField(nav, true);
  home.compute(nav.cellIndexAt(level.kiln.x, level.kiln.z));
  const routes: number[][] = level.treasures.map((t) => {
    const cells: number[] = [];
    let cell = nav.cellIndexAt(t.x, t.z);
    for (let i = 0; i < 4000 && home.dist[cell] > 0 && Number.isFinite(home.dist[cell]); i++) {
      cells.push(cell);
      const cx = cell % nav.cols;
      const cz = Math.floor(cell / nav.cols);
      let next = cell;
      for (const [dx, dz] of NEIGHBORS) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= nav.cols || nz >= nav.rows) continue;
        const n = nz * nav.cols + nx;
        if (home.dist[n] < home.dist[next]) next = n;
      }
      if (next === cell) break;
      cell = next;
    }
    return cells;
  });
  return { nav, routes };
}

/** Checks every hazard on a level against the rule. */
export function checkHazards(level: LevelDefinition): HazardCheck[] {
  const shapes = shapesOf(level);
  if (shapes.length === 0) return [];
  const { nav, routes } = routesHome(level);
  const finds: Point[] = [...level.treasures, ...level.pods, ...(level.gates ?? [])];

  // Hazards close together work as one fixture (a curtain of drips, a furnace's flues): they
  // are judged together.
  const group = new Int32Array(shapes.length).fill(-1);
  let groups = 0;
  for (let i = 0; i < shapes.length; i++) {
    if (group[i] >= 0) continue;
    group[i] = groups;
    const stack = [i];
    while (stack.length > 0) {
      const a = shapes[stack.pop() as number];
      for (let j = 0; j < shapes.length; j++) {
        if (group[j] >= 0) continue;
        const b = shapes[j];
        const gap = Math.min(
          toSegment(b.a, a.a, a.b),
          toSegment(b.b, a.a, a.b),
          toSegment(a.a, b.a, b.b),
          toSegment(a.b, b.a, b.b),
        );
        if (gap <= a.reach + b.reach + 1.5) {
          group[j] = groups;
          stack.push(j);
        }
      }
    }
    groups++;
  }

  const verdicts: HazardPurpose[][] = [];
  for (let g = 0; g < groups; g++) {
    const members = shapes.filter((_, i) => group[i] === g);
    const near = (p: Point, extra: number) =>
      members.some((m) => toSegment(p, m.a, m.b) <= m.reach + extra);
    const purposes: HazardPurpose[] = [];
    if (finds.some((f) => near(f, REWARD_RADIUS))) purposes.push('reward');
    if (
      routes.some((cells) => cells.some((c) => near({ x: nav.centerX(c), z: nav.centerZ(c) }, 0.5)))
    )
      purposes.push('route');
    if (isChokepoint(nav, members)) purposes.push('choke');
    verdicts.push(purposes);
  }
  return shapes.map((shape, i) => ({
    kind: shape.kind,
    index: shape.index,
    at: shape.a,
    purposes: verdicts[group[i]],
  }));
}

/**
 * Whether a hazard closes a passage: with its ground taken out, the open ground in a ring just
 * round it falls into separate pieces that do not meet nearby.
 */
function isChokepoint(nav: NavGrid, members: readonly Shape[]): boolean {
  const xs = members.flatMap((m) => [m.a.x, m.b.x]);
  const zs = members.flatMap((m) => [m.a.z, m.b.z]);
  const mid = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    z: (Math.min(...zs) + Math.max(...zs)) / 2,
  };
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2;
  const cx0 = Math.floor(mid.x - nav.minX);
  const cz0 = Math.floor(mid.z - nav.minZ);
  const r = Math.ceil(WINDOW + span);
  const size = 2 * r + 1;
  const open = new Uint8Array(size * size);
  const ring: number[] = [];
  /** How far a point lies outside the fixture's reach (negative inside it). */
  const past = (p: Point): number =>
    Math.min(...members.map((m) => toSegment(p, m.a, m.b) - m.reach));
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      const cx = cx0 + dx;
      const cz = cz0 + dz;
      if (nav.isBlockedCell(cx, cz)) continue;
      const d = past({ x: nav.minX + cx + 0.5, z: nav.minZ + cz + 0.5 });
      if (d <= 0.5) continue;
      const local = (dz + r) * size + (dx + r);
      open[local] = 1;
      if (d <= 2.5) ring.push(local);
    }
  }
  if (ring.length === 0) return false;
  // Flood the open ground from each ring cell not yet reached; count the pieces the ring is in.
  const piece = new Int32Array(size * size).fill(-1);
  let pieces = 0;
  for (const start of ring) {
    if (piece[start] >= 0) continue;
    const queue = [start];
    piece[start] = pieces;
    while (queue.length > 0) {
      const cell = queue.pop() as number;
      const x = cell % size;
      const z = Math.floor(cell / size);
      for (const [dx, dz] of NEIGHBORS) {
        if (dx !== 0 && dz !== 0) continue;
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
        const n = nz * size + nx;
        // On terrain, ground joins only where it can be walked both ways (a cliff splits it).
        const gx = cx0 - r + x;
        const gz = cz0 - r + z;
        if (
          nav.terrain &&
          !(nav.canStep(gx, gz, dx, dz) && nav.canStep(gx + dx, gz + dz, -dx, -dz))
        )
          continue;
        if (open[n] && piece[n] < 0) {
          piece[n] = pieces;
          queue.push(n);
        }
      }
    }
    pieces++;
  }
  return pieces >= 2;
}
