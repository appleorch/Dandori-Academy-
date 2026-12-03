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

/** The pen itself, drawn with the room's furniture (it never moves). */
export function PenMesh({ w, d, home }: { w: number; d: number; home: string }): ReactNode {
  const look = habitatLook(home);
  const rail = '#8a6a42';
  const posts: [number, number][] = [];
  const along = (len: number) => Math.max(2, Math.round(len / 1.6));
  for (let i = 0; i <= along(w); i++) {
    const x = -w / 2 + (w * i) / along(w);
    posts.push([x, -d / 2], [x, d / 2]);
  }
  for (let i = 1; i < along(d); i++) {
    const z = -d / 2 + (d * i) / along(d);
    posts.push([-w / 2, z], [w / 2, z]);
  }
  const bits = scatter(Math.round(w * 13 + d * 7 + home.length), 7);
  return (
    <>
      <Block at={[0, 0.04, 0]} size={[w, 0.08, d]} colour={look.floor} />
      {look.water && (
        <mesh position={[w * 0.22, 0.09, -d * 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[Math.min(w, d) * 0.28, 20]} />
          <meshStandardMaterial color="#3f6f8a" roughness={0.15} metalness={0.1} />
        </mesh>
      )}
      {bits.map(([bx, bz], i) =>
        i % 2 === 0 ? (
          <Block
            key={i}
            at={[bx * (w - 1.2), 0.2, bz * (d - 1.2)]}
            size={[0.5 + (i % 3) * 0.2, 0.3 + (i % 2) * 0.2, 0.45]}
            colour={look.accent}
          />
        ) : (
          <Post
            key={i}
            at={[bx * (w - 1.2), 0.08, bz * (d - 1.2)]}
            radius={0.18}
            top={0.02}
            height={0.5}
            colour={look.accent}
            sides={5}
          />
        ),
      )}
      {posts.map(([x, z], i) => (
        <Post key={`p${i}`} at={[x, 0, z]} radius={0.06} height={1} colour={rail} sides={6} />
      ))}
      {[0.45, 0.85].map((y) => (
        <group key={y}>
          <Block at={[0, y, -d / 2]} size={[w, 0.06, 0.06]} colour={rail} />
          <Block at={[0, y, d / 2]} size={[w, 0.06, 0.06]} colour={rail} />
          <Block at={[-w / 2, y, 0]} size={[0.06, 0.06, d]} colour={rail} />
          <Block at={[w / 2, y, 0]} size={[0.06, 0.06, d]} colour={rail} />
        </group>
      ))}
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
      x: sx * (w - 2 * margin),
      z: sz * (d - 2 * margin),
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
        s.tx = (rand() - 0.5) * (w - 2 * margin);
        s.tz = (rand() - 0.5) * (d - 2 * margin);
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
      body.current.position.set(s.x, 0.08, s.z);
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
