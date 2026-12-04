import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import type { Group } from 'three';
import { ENEMY_SPECS, type EnemyKind } from '../enemies/enemyKinds';
import { CreatureStatue, type Gait } from '../rendering/EnemyMeshes';
import { Block, Post } from './BuildingMesh';
import { habitatLook } from './museum';

/**
 * The vault's habitats: a fenced pen for each kind of beast, dressed after its home section
 * (lawn, marsh with a pool, foundry floor, frost, autumn leaves), and the beasts beaten in the
 * story walking about in it, grazing, pausing and turning to look at the Warden going by.
 */

/** A small fixed scatter for a pen's dressing, the same every visit. */
function scatter(seed: number, count: number): [number, number][] {
  const out: [number, number][] = [];
  let s = seed * 9301 + 49297;
  const next = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < count; i++) out.push([next() - 0.5, next() - 0.5]);
  return out;
}

/**
 * A habitat, drawn with the room's furniture (it never moves): an oval of its home ground, a
 * little raised, edged with stones and low planting rather than a fence, and dressed inside after
 * its section: trees and tussocks, a pool with reeds, the foundry's pipes, frost crystals, fallen
 * leaves. Each one scattered from its own seed, so no two are alike.
 */
export function PenMesh({
  w,
  d,
  home,
  seed = 0,
}: {
  w: number;
  d: number;
  home: string;
  seed?: number;
}): ReactNode {
  const look = habitatLook(home);
  const rx = w / 2;
  const rz = d / 2;
  const edge = Math.max(10, Math.round((Math.PI * (rx + rz)) / 0.9));
  const stones = scatter(seed + 101, edge);
  const inside = scatter(seed + 7, 9).filter(([bx, bz]) => (bx * 2) ** 2 + (bz * 2) ** 2 < 0.7);
  const tree = home === 'quad' || home === 'wilds';
  return (
    <>
      {/* The ground: a raised oval of the home section's turf. */}
      <mesh position={[0, 0.1, 0]} scale={[rx, 1, rz]} receiveShadow>
        <cylinderGeometry args={[1, 1.04, 0.2, 40]} />
        <meshStandardMaterial color={look.floor} roughness={1} />
      </mesh>
      {look.water && (
        <mesh
          position={[rx * 0.3, 0.215, -rz * 0.15]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[rx * 0.38, rz * 0.42, 1]}
        >
          <circleGeometry args={[1, 24]} />
          <meshStandardMaterial color="#3f6f8a" roughness={0.15} metalness={0.1} />
        </mesh>
      )}
      {/* The edge: a ring of stones and tufts of planting, each its own size. */}
      {stones.map(([j, k], i) => {
        const a = (i / edge) * Math.PI * 2 + j * 0.2;
        const x = Math.cos(a) * (rx + 0.05);
        const z = Math.sin(a) * (rz + 0.05);
        return i % 3 === 2 ? (
          <mesh key={i} position={[x, 0.32, z]} scale={[0.35, 0.45 + k * 0.3, 0.35]}>
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={look.accent} roughness={1} flatShading />
          </mesh>
        ) : (
          <mesh
            key={i}
            position={[x, 0.2, z]}
            rotation={[j, a, k]}
            scale={[0.32 + k * 0.15, 0.24 + j * 0.1, 0.3]}
          >
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color="#8d8a80" roughness={1} flatShading />
          </mesh>
        );
      })}
      {/* Inside: something tall, and a few small things. */}
      {inside.map(([bx, bz], i) => {
        const x = bx * rx * 1.6;
        const z = bz * rz * 1.6;
        if (i === 0 && tree)
          return (
            <group key={i} position={[x, 0.2, z]}>
              <Post at={[0, 0, 0]} radius={0.12} height={1.4} colour="#6a4a2a" sides={6} />
              <mesh position={[0, 1.8, 0]} castShadow>
                <icosahedronGeometry args={[0.8, 0]} />
                <meshStandardMaterial color={look.accent} roughness={1} flatShading />
              </mesh>
            </group>
          );
        return i % 2 === 0 ? (
          <Block
            key={i}
            at={[x, 0.32, z]}
            size={[0.4 + (i % 3) * 0.2, 0.25 + (i % 2) * 0.25, 0.4]}
            colour={look.accent}
          />
        ) : (
          <Post
            key={i}
            at={[x, 0.2, z]}
            radius={0.15}
            top={0.02}
            height={0.45 + (i % 3) * 0.15}
            colour={look.accent}
            sides={5}
          />
        );
      })}
    </>
  );
}

/** One beast walking its pen: off to a spot, a pause to graze or look about, and off again. */
function Wanderer({
  kind,
  w,
  d,
  height,
  seed,
  watch,
}: {
  kind: EnemyKind;
  w: number;
  d: number;
  height: number;
  seed: number;
  /** The Warden's place, relative to the pen's middle: a beast close by turns to look. */
  watch: () => { x: number; z: number };
}) {
  const body = useRef<Group>(null);
  const gait = useMemo<Gait>(() => ({ phase: 0, stride: 0 }), []);
  const spec = ENEMY_SPECS[kind];
  const margin = Math.min(height * 0.6, Math.min(w, d) / 2 - 0.3);
  const state = useMemo(() => {
    const [sx, sz] = scatter(seed, 1)[0];
    return {
      x: sx * (w - 2 * margin) * 0.6,
      z: sz * (d - 2 * margin) * 0.6,
      tx: 0,
      tz: 0,
      wait: 1 + (seed % 3),
      facing: seed,
      rng: seed * 7919 + 1,
    };
  }, [seed, w, d, margin]);
  const speed = Math.max(0.6, Math.min(1.8, spec.speed * 0.45));
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.1);
    const s = state;
    const rand = () => {
      s.rng = (s.rng * 9301 + 49297) % 233280;
      return s.rng / 233280;
    };
    let moved = 0;
    if (s.wait > 0) {
      s.wait -= step;
      // Idle: a look toward the Warden when they come near the fence.
      const at = watch();
      if (Math.hypot(at.x - s.x, at.z - s.z) < 6) {
        const want = Math.atan2(at.x - s.x, at.z - s.z);
        let turn = want - s.facing;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        s.facing += turn * Math.min(1, step * 3);
      }
      if (s.wait <= 0) {
        // Somewhere else inside the oval.
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * 0.95;
        s.tx = Math.cos(a) * r * (w / 2 - margin);
        s.tz = Math.sin(a) * r * (d / 2 - margin);
      }
    } else {
      const dx = s.tx - s.x;
      const dz = s.tz - s.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.1) {
        s.wait = 1.5 + rand() * 3.5;
      } else {
        moved = Math.min(dist, speed * step);
        s.x += (dx / dist) * moved;
        s.z += (dz / dist) * moved;
        const want = Math.atan2(dx, dz);
        let turn = want - s.facing;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        s.facing += turn * Math.min(1, step * 6);
      }
    }
    const r = spec.radius || 1;
    gait.phase += moved * (5 / Math.max(0.6, r * (height / (r * 2))));
    gait.stride += ((moved > 0.001 ? 1 : 0) - gait.stride) * Math.min(1, step * 8);
    if (body.current) {
      body.current.position.set(s.x, 0.2, s.z);
      body.current.rotation.y = s.facing;
    }
  });
  return (
    <group ref={body}>
      <CreatureStatue kind={kind} height={height} walk={gait} />
    </group>
  );
}

/** The beasts living in one pen: as many as were beaten, up to a few; a boss alone. */
export function Habitat({
  kind,
  w,
  d,
  count,
  boss,
  watch,
}: {
  kind: EnemyKind;
  w: number;
  d: number;
  count: number;
  boss: boolean;
  watch: () => { x: number; z: number };
}) {
  const shown = boss ? Math.min(1, count) : Math.min(3, count);
  const height = boss ? 2.4 : 1.1;
  return (
    <>
      {Array.from({ length: shown }, (_, i) => (
        <Wanderer
          key={i}
          kind={kind}
          w={w}
          d={d}
          height={height}
          seed={i * 31 + kind.length * 7 + 3}
          watch={watch}
        />
      ))}
    </>
  );
}
