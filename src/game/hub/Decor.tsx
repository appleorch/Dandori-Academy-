import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Object3D, type BufferGeometry, type InstancedMesh } from 'three';
import { useGameStore } from '../core/gameStore';
import { NavGrid, type Box, type Point } from '../navigation/NavGrid';
import { useModelParts } from '../rendering/models/modelParts';
import { HUB_DEPTH, HUB_WIDTH, PATHS, PLOTS, staticSolids } from './layout';

/** Distance from a point to a path run. */
function toRun(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = dx * dx + dz * dz;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len));
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const NONE: (Point & { s: number })[] = [];

/** Places for trees, bushes and flowers: open ground, clear of the paths and of each other. */
export function decorSpots(
  count: number,
  seed: number,
  clearance: number,
  pathGap: number,
): (Point & { s: number })[] {
  const nav = new NavGrid(HUB_WIDTH, HUB_DEPTH, staticSolids(), clearance);
  const rand = rng(seed);
  const out: (Point & { s: number })[] = [];
  for (let tries = 0; tries < count * 30 && out.length < count; tries++) {
    const p = { x: (rand() - 0.5) * (HUB_WIDTH - 6), z: -38 + rand() * (HUB_DEPTH / 2 + 36) };
    if (!nav.isWalkable(p.x, p.z)) continue;
    if (PATHS.some(([a, b]) => toRun(p, a, b) < pathGap)) continue;
    if (Math.hypot(p.x, p.z - 4) < 9) continue;
    // Keep each building's front clear: its garden, its signboard and the way to its door.
    if (
      Object.values(PLOTS).some(
        (b) =>
          Math.abs(p.x - b.x) < b.w / 2 + 2.6 &&
          p.z > b.z + b.d / 2 - 0.5 &&
          p.z < b.z + b.d / 2 + 4,
      )
    )
      continue;
    if (out.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < clearance * 1.6)) continue;
    out.push({ ...p, s: 0.7 + rand() * 0.6 });
  }
  return out;
}

/** Many copies of one shape, placed once. */
function Copies({
  spots,
  geometry,
  colour,
  y,
  scale,
  vary,
  model,
}: {
  spots: readonly (Point & { s: number })[];
  geometry?: React.ReactNode;
  colour?: string;
  y: number;
  scale: [number, number, number];
  vary?: readonly string[];
  /** A modelled part with its own colours, drawn instead of `geometry`. */
  model?: BufferGeometry;
}) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const dummy = new Object3D();
    const tint = new Color();
    spots.forEach((p, i) => {
      dummy.position.set(p.x, y * p.s, p.z);
      dummy.scale.set(scale[0] * p.s, scale[1] * p.s, scale[2] * p.s);
      dummy.rotation.y = p.x * 3.1 + p.z;
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (vary) m.setColorAt(i, tint.set(vary[i % vary.length]));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [spots, y, scale, vary, model]);
  if (spots.length === 0) return null;
  if (model) {
    return (
      <instancedMesh
        key={model.uuid}
        ref={mesh}
        args={[model, undefined, spots.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.9} flatShading />
      </instancedMesh>
    );
  }
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, spots.length]} castShadow receiveShadow>
      {geometry}
      <meshStandardMaterial color={vary ? '#ffffff' : colour} roughness={0.9} flatShading />
    </instancedMesh>
  );
}

/** The parts of hub-decor.glb the grounds use. */
export const HUB_DECOR_PARTS = [
  'bush',
  'bush-berry',
  'flowers-a',
  'flowers-b',
  'flowers-c',
  'lamp',
  'log',
  'mushrooms',
  'rock',
  'stone',
  'tree-fruit',
  'tree-pine',
  'tree-round',
  'tuft',
] as const;

const TREE_GREENS = ['#3f7a34', '#4f8a3a', '#2f6a2e', '#5a9a40'];
/** Light tints for modelled copies, so no two trees are quite the same green. */
const TINTS = ['#ffffff', '#e4f0d4', '#f6ffe2', '#dce6cc', '#fff6e0'];

/** Every `n`th of a list, starting at `k`. */
const every = <T,>(list: readonly T[], n: number, k: number): T[] =>
  list.filter((_, i) => i % n === k);

/** Stepping stones along both edges of every path, a little uneven. */
function edgeStones(): (Point & { s: number })[] {
  const nav = new NavGrid(HUB_WIDTH, HUB_DEPTH, staticSolids(), 0.3);
  const rand = rng(53);
  const out: (Point & { s: number })[] = [];
  for (const [a, b] of PATHS) {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const nx = -(b.z - a.z) / len;
    const nz = (b.x - a.x) / len;
    for (let d = 0.8; d < len; d += 1.3 + rand() * 0.9) {
      for (const side of [-1, 1]) {
        if (rand() < 0.5) continue;
        const off = side * (1.35 + rand() * 0.25);
        const t = (d + (rand() - 0.5) * 0.4) / len;
        const p = { x: a.x + (b.x - a.x) * t + nx * off, z: a.z + (b.z - a.z) * t + nz * off };
        if (!nav.isWalkable(p.x, p.z)) continue;
        if (PATHS.some(([c, e]) => toRun(p, c, e) < 1.25)) continue;
        out.push({ ...p, s: 0.5 + rand() * 0.35 });
      }
    }
  }
  return out;
}
const FLOWER = ['#ff7aa8', '#ffd040', '#b07aff', '#ff9a3a', '#ffffff', '#7ab8ff'];

/**
 * The grounds' trees, bushes, flowerbeds, lamp posts and paths: so the base feels lived in. All
 * placed once, the same every visit.
 */
/**
 * The scenery's spots without those under a building set down somewhere new (I2) or before its
 * door: the grounds clear themselves round it.
 */
function useClear<T extends Point>(spots: T[], clear: readonly Box[]): T[] {
  const key = clear.map((b) => `${b.x},${b.z},${b.w},${b.d}`).join(';');
  return useMemo(
    () =>
      clear.length === 0
        ? spots
        : spots.filter(
            (p) =>
              !clear.some(
                (b) => Math.abs(p.x - b.x) < b.w / 2 + 1.5 && Math.abs(p.z - b.z) < b.d / 2 + 1.5,
              ),
          ),
    // The key stands for the boxes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spots, key],
  );
}

export function Decor({ clear = [] }: { clear?: readonly Box[] }) {
  const modelled = useGameStore((state) => state.settings.graphics !== 'low');
  const model = useModelParts('hub-decor', modelled);
  const trees = useClear(
    useMemo(() => decorSpots(70, 11, 2.2, 4), []),
    clear,
  );
  const bushes = useClear(
    useMemo(() => decorSpots(90, 23, 1.2, 2.6), []),
    clear,
  );
  const flowers = useClear(
    useMemo(() => decorSpots(220, 37, 0.6, 1.8), []),
    clear,
  );
  const lamps = useMemo(
    () =>
      PATHS.flatMap(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const n = Math.floor(len / 14);
        return Array.from({ length: n }, (_, i) => {
          const t = (i + 0.5) / n;
          const nx = -(b.z - a.z) / len;
          const nz = (b.x - a.x) / len;
          return { x: a.x + (b.x - a.x) * t + nx * 2.2, z: a.z + (b.z - a.z) * t + nz * 2.2, s: 1 };
        });
      }).filter((p) => new NavGrid(HUB_WIDTH, HUB_DEPTH, staticSolids(), 0.8).isWalkable(p.x, p.z)),
    [],
  );
  const all = useMemo(
    () =>
      model
        ? {
            tufts: decorSpots(520, 61, 0.45, 1.6),
            rocks: decorSpots(26, 71, 1.4, 2.4),
            mushrooms: decorSpots(34, 83, 0.8, 2.0),
            logs: decorSpots(9, 97, 2.0, 3.0),
            stones: edgeStones(),
          }
        : null,
    [model],
  );
  const tufts = useClear(all?.tufts ?? NONE, clear);
  const rocks = useClear(all?.rocks ?? NONE, clear);
  const mushrooms = useClear(all?.mushrooms ?? NONE, clear);
  const logs = useClear(all?.logs ?? NONE, clear);
  const extras = all ? { ...all, tufts, rocks, mushrooms, logs } : null;
  const paths = PATHS.map(([a, b], i) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    return (
      <mesh
        key={i}
        position={[(a.x + b.x) / 2, 0.035, (a.z + b.z) / 2]}
        rotation={[-Math.PI / 2, 0, -Math.atan2(b.z - a.z, b.x - a.x)]}
        receiveShadow
      >
        <planeGeometry args={[len + 2.4, 2.4]} />
        <meshStandardMaterial color="#c8aa78" roughness={1} />
      </mesh>
    );
  });
  if (model && extras) {
    const part = (name: (typeof HUB_DECOR_PARTS)[number]) => model[name];
    return (
      <group>
        {paths}
        <Copies
          spots={every(trees, 5, 0)}
          model={part('tree-round')}
          y={0}
          scale={[1, 1, 1]}
          vary={TINTS}
        />
        <Copies
          spots={every(trees, 5, 1)}
          model={part('tree-round')}
          y={0}
          scale={[1, 1, 1]}
          vary={TINTS}
        />
        <Copies
          spots={every(trees, 5, 2)}
          model={part('tree-pine')}
          y={0}
          scale={[1, 1.1, 1]}
          vary={TINTS}
        />
        <Copies
          spots={every(trees, 5, 3)}
          model={part('tree-pine')}
          y={0}
          scale={[1, 1.1, 1]}
          vary={TINTS}
        />
        <Copies
          spots={every(trees, 5, 4)}
          model={part('tree-fruit')}
          y={0}
          scale={[1, 1, 1]}
          vary={TINTS}
        />
        <Copies
          spots={every(bushes, 3, 0)}
          model={part('bush-berry')}
          y={0}
          scale={[1, 1, 1]}
          vary={TINTS}
        />
        <Copies
          spots={bushes.filter((_, i) => i % 3 !== 0)}
          model={part('bush')}
          y={0}
          scale={[1, 1, 1]}
          vary={TINTS}
        />
        <Copies
          spots={every(flowers, 4, 0)}
          model={part('flowers-a')}
          y={0}
          scale={[1.8, 1.8, 1.8]}
        />
        <Copies
          spots={every(flowers, 4, 1)}
          model={part('flowers-b')}
          y={0}
          scale={[1.8, 1.8, 1.8]}
        />
        <Copies
          spots={every(flowers, 4, 2)}
          model={part('flowers-c')}
          y={0}
          scale={[1.8, 1.8, 1.8]}
        />
        <Copies
          spots={extras.tufts}
          model={part('tuft')}
          y={0}
          scale={[1.6, 1.6, 1.6]}
          vary={TINTS}
        />
        <Copies spots={extras.rocks} model={part('rock')} y={0} scale={[1.2, 1.2, 1.2]} />
        <Copies spots={extras.mushrooms} model={part('mushrooms')} y={0} scale={[1.1, 1.1, 1.1]} />
        <Copies spots={extras.logs} model={part('log')} y={0} scale={[1, 1, 1]} />
        <Copies spots={extras.stones} model={part('stone')} y={0} scale={[1, 1, 1]} />
        <Copies spots={lamps} model={part('lamp')} y={0} scale={[1, 1, 1]} />
      </group>
    );
  }
  return (
    <group>
      {PATHS.map(([a, b], i) => {
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        return (
          <mesh
            key={i}
            position={[(a.x + b.x) / 2, 0.035, (a.z + b.z) / 2]}
            rotation={[-Math.PI / 2, 0, -Math.atan2(b.z - a.z, b.x - a.x)]}
            receiveShadow
          >
            <planeGeometry args={[len + 2.4, 2.4]} />
            <meshStandardMaterial color="#c8aa78" roughness={1} />
          </mesh>
        );
      })}
      <Copies
        spots={trees}
        geometry={<cylinderGeometry args={[0.18, 0.28, 2.4, 6]} />}
        colour="#6a4a2a"
        y={1.2}
        scale={[1, 1, 1]}
      />
      <Copies
        spots={trees}
        geometry={<coneGeometry args={[1.7, 3.6, 7]} />}
        colour="#3f7a34"
        y={3.6}
        scale={[1, 1, 1]}
        vary={TREE_GREENS}
      />
      <Copies
        spots={bushes}
        geometry={<sphereGeometry args={[0.8, 8, 6]} />}
        colour="#4f8a3a"
        y={0.45}
        scale={[1, 0.75, 1]}
        vary={TREE_GREENS}
      />
      <Copies
        spots={flowers}
        geometry={<sphereGeometry args={[0.16, 6, 4]} />}
        colour="#ffd040"
        y={0.3}
        scale={[1, 1, 1]}
        vary={FLOWER}
      />
      <Copies
        spots={lamps}
        geometry={<cylinderGeometry args={[0.07, 0.09, 2.6, 6]} />}
        colour="#3a2c1e"
        y={1.3}
        scale={[1, 1, 1]}
      />
      <Copies
        spots={lamps}
        geometry={<boxGeometry args={[0.38, 0.42, 0.38]} />}
        colour="#fff0b0"
        y={2.75}
        scale={[1, 1, 1]}
        vary={['#fff0b0']}
      />
    </group>
  );
}
