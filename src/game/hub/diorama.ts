import { sectionCompletion, switchSection, type CampaignState } from '../campaign/campaign';
import { sectionById } from '../campaign/sections';
import type { Box, Point } from '../navigation/NavGrid';
import { heightAt } from '../world/heightMap';

/** How many height samples the diorama's ground takes along its longer side. */
export const DIORAMA_SAMPLES = 64;

/** Where to look round a sample for a hollow, in grid steps. */
const NEAR: readonly (readonly [number, number])[] = [
  [-0.4, 0],
  [0.4, 0],
  [0, -0.4],
  [0, 0.4],
];

/** A lake on the diorama: its box, its floor (lowest ground under it) and its surface now. */
export interface DioramaLake extends Box {
  surface: number;
  /** Lowered for good by a sluice broken open. */
  drained: boolean;
  /** Grid points (indexes into `heights`) where the ground lies under the water. */
  cells: number[];
}

export interface DioramaBelt extends Box {
  dx: number;
  dz: number;
  running: boolean;
}

/**
 * A section as a tabletop model on the globe (E5): its ground, its water at today's level, its
 * belts running or jammed, its beacons lit or cold, and the parts of the Clock still out there.
 * The more of it is found, the more it comes back to life (`life`, 0 to 1).
 */
export interface Diorama {
  id: string;
  theme: string;
  width: number;
  depth: number;
  /** Ground heights on a grid of `cols` × `rows`, row by row from -z to +z. */
  cols: number;
  rows: number;
  heights: number[];
  walls: Box[];
  /** Flat water that is not a lake (rivers): an unbuilt bridge is water too. */
  water: Box[];
  bridges: (Box & { built: boolean })[];
  lakes: DioramaLake[];
  belts: DioramaBelt[];
  beacons: (Point & { lit: boolean })[];
  kiln: Point;
  /** Parts of the Clock still out in the field. */
  partsOut: Point[];
  life: number;
}

/** The record of a section as the story has it, whether the expedition is there or not. */
function viewOf(state: CampaignState, id: string): CampaignState {
  return id === state.section ? state : switchSection(state, id);
}

/** The diorama of a section, or null if there is no such section. */
export function dioramaOf(state: CampaignState, id: string): Diorama | null {
  const section = sectionById(id);
  if (!section) return null;
  const view = viewOf(state, id);
  const level = section.level;
  const done = new Set(view.done);
  const gates = level.gates ?? [];

  const step = Math.max(level.width, level.depth) / DIORAMA_SAMPLES;
  const cols = Math.max(2, Math.round(level.width / step) + 1);
  const rows = Math.max(2, Math.round(level.depth / step) + 1);
  const xAt = (c: number) => -level.width / 2 + (c / (cols - 1)) * level.width;
  const zAt = (r: number) => -level.depth / 2 + (r / (rows - 1)) * level.depth;

  const surfaces = (level.lakes ?? []).map((_, index) => {
    const sluice = gates.findIndex(
      (gate, i) => gate.drains?.lake === index && done.has(`gate:${i}`),
    );
    return sluice >= 0 ? gates[sluice].drains?.to : undefined;
  });
  const inBox = (box: Box, x: number, z: number) =>
    Math.abs(x - box.x) <= box.w / 2 && Math.abs(z - box.z) <= box.d / 2;

  const heights: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = xAt(c);
      const z = zAt(r);
      let h = heightAt(level, x, z);
      // Under a lake the hollows are what matter: the lowest ground near the sample, so a pond
      // narrower than the grid still shows.
      if ((level.lakes ?? []).some((lake) => inBox(lake, x, z))) {
        for (const [ox, oz] of NEAR) h = Math.min(h, heightAt(level, x + ox * step, z + oz * step));
      }
      heights.push(h);
    }
  }

  const lakes = (level.lakes ?? []).map((lake, index): DioramaLake => {
    const to = surfaces[index];
    const surface = to ?? lake.surface;
    const cells: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (inBox(lake, xAt(c), zAt(r)) && heights[r * cols + c] < surface)
          cells.push(r * cols + c);
      }
    }
    return {
      x: lake.x,
      z: lake.z,
      w: lake.w,
      d: lake.d,
      surface,
      drained: to !== undefined,
      cells,
    };
  });

  const belts = (level.conveyors ?? []).map((belt, index): DioramaBelt => ({
    x: belt.x,
    z: belt.z,
    w: belt.w,
    d: belt.d,
    dx: belt.dx,
    dz: belt.dz,
    running:
      !belt.stopped ||
      gates.some((gate, i) => gate.starts?.includes(index) === true && done.has(`gate:${i}`)),
  }));

  const parts = new Set(section.parts.filter((part) => view.parts[part] === undefined));
  const partsOut = level.treasures
    .filter((treasure) => parts.has(treasure.id) && !done.has(`treasure:${treasure.id}`))
    .map((treasure) => ({ x: treasure.x, z: treasure.z }));

  return {
    id,
    theme: level.theme ?? 'meadow',
    width: level.width,
    depth: level.depth,
    cols,
    rows,
    heights,
    walls: level.obstacles.map(({ x, z, w, d }) => ({ x, z, w, d })),
    water: [...(level.water ?? [])],
    bridges: (level.bridges ?? []).map(({ x, z, w, d }, index) => ({
      x,
      z,
      w,
      d,
      built: done.has(`bridge:${index}`),
    })),
    lakes,
    belts,
    beacons: (level.beacons ?? []).map((beacon, index) => ({
      x: beacon.x,
      z: beacon.z,
      lit: done.has(`beacon:${index}`),
    })),
    kiln: { ...level.kiln },
    partsOut,
    life: sectionCompletion(state, id),
  };
}
