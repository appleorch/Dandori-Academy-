import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import { NavGrid, type Point } from '../navigation/NavGrid';
import { HUB_DEPTH, HUB_WIDTH, PATHS, staticSolids } from './layout';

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
}: {
  spots: readonly (Point & { s: number })[];
  geometry: React.ReactNode;
  colour: string;
  y: number;
  scale: [number, number, number];
  vary?: readonly string[];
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
  }, [spots, y, scale, vary]);
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, spots.length]} castShadow receiveShadow>
      {geometry}
      <meshStandardMaterial color={vary ? '#ffffff' : colour} roughness={0.9} flatShading />
    </instancedMesh>
  );
}

const TREE_GREENS = ['#3f7a34', '#4f8a3a', '#2f6a2e', '#5a9a40'];
const FLOWER = ['#ff7aa8', '#ffd040', '#b07aff', '#ff9a3a', '#ffffff', '#7ab8ff'];

/**
 * The grounds' trees, bushes, flowerbeds, lamp posts and paths: so the base feels lived in. All
 * placed once, the same every visit.
 */
export function Decor() {
  const trees = useMemo(() => decorSpots(70, 11, 2.2, 4), []);
  const bushes = useMemo(() => decorSpots(90, 23, 1.2, 2.6), []);
  const flowers = useMemo(() => decorSpots(220, 37, 0.6, 1.8), []);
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
