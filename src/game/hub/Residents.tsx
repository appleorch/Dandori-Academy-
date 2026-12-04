import { useFrame } from '@react-three/fiber';
import { useRef, type MutableRefObject, type ReactNode } from 'react';
import type { Group, Mesh } from 'three';
import { Block, Post } from './BuildingMesh';
import { RESIDENTS, type ResidentId } from './layout';

/**
 * The people of the home base, each modelled after their portrait and with a habit of their own:
 *
 * - Tindle, the Emberling clockmaker: a round orange body, big eyes, the flame-leaf on a stalk,
 *   goggles up and a cog in hand that never stops turning. Bouncy; hops when the Warden comes.
 * - Proctor Ashwick: tall in a soot-grey coat with an orange tie, a flat cap, white moustache and
 *   brows. Paces a few steps up and back with hands behind, and stops to check a pocket watch.
 * - Headmaster Sprocket: round, in a plum coat, spectacles and a white moustache, a top hat with a
 *   ticking clock in its band and a sprig on top. Rocks on his heels and waves when you are near.
 *
 * Each turns to face the Warden when they come within talking distance.
 */

type Warden = MutableRefObject<{ x: number; z: number }>;

const turnToward = (from: number, to: number, share: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, share);

function Eyes({
  y,
  z,
  apart,
  size = 0.06,
  white = false,
}: {
  y: number;
  z: number;
  apart: number;
  size?: number;
  white?: boolean;
}) {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * apart, y, z]}>
          {white && (
            <mesh>
              <sphereGeometry args={[size * 2.1, 12, 8]} />
              <meshStandardMaterial color="#fff6dc" />
            </mesh>
          )}
          <mesh position={[0, 0, white ? size * 1.5 : 0]}>
            <sphereGeometry args={[size, 8, 6]} />
            <meshStandardMaterial color="#1c1410" />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Tindle: a big Emberling with goggles and a cog. */
function Tindle({ near }: { near: () => number }) {
  const body = useRef<Group>(null);
  const cog = useRef<Group>(null);
  const hopUntil = useRef(0);
  const greeted = useRef(-99);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (near() < 4.5 && t - greeted.current > 10) {
      greeted.current = t;
      hopUntil.current = t + 1.2;
    }
    if (body.current) {
      const hop = t < hopUntil.current ? Math.abs(Math.sin(t * 9)) * 0.35 : 0;
      body.current.position.y = hop + Math.abs(Math.sin(t * 3.2)) * 0.06;
      body.current.rotation.z = Math.sin(t * 1.7) * 0.06;
    }
    if (cog.current) cog.current.rotation.z = t * 2.4;
  });
  return (
    <group ref={body}>
      <mesh position={[0, 0.75, 0]} scale={[0.62, 0.78, 0.6]} castShadow>
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial color="#f0652c" roughness={0.7} />
      </mesh>
      <Eyes y={0.95} z={0.5} apart={0.22} size={0.07} white />
      {/* Goggles pushed up on the brow. */}
      <mesh position={[0, 1.22, 0.32]} rotation={[0.5, 0, 0]}>
        <torusGeometry args={[0.38, 0.05, 6, 20]} />
        <meshStandardMaterial color="#5a3a22" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.15, 1.3, 0.42]} rotation={[0.5, 0, 0]}>
          <cylinderGeometry args={[0.11, 0.11, 0.08, 12]} />
          <meshStandardMaterial color="#c9a040" metalness={0.5} roughness={0.35} />
        </mesh>
      ))}
      {/* The stalk and its flame-leaf. */}
      <Post at={[0, 1.45, 0]} radius={0.03} height={0.35} colour="#7a4a1c" />
      <mesh position={[0, 1.95, 0]} scale={[0.16, 0.26, 0.08]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ff9a2a" emissiveIntensity={0.6} />
      </mesh>
      {/* A cog held out in front, always turning. */}
      <group position={[0.5, 0.7, 0.45]}>
        <group ref={cog}>
          <mesh>
            <torusGeometry args={[0.16, 0.05, 6, 16]} />
            <meshStandardMaterial color="#c9a040" metalness={0.6} roughness={0.3} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => (
            <mesh
              key={i}
              position={[
                Math.cos((i / 8) * Math.PI * 2) * 0.22,
                Math.sin((i / 8) * Math.PI * 2) * 0.22,
                0,
              ]}
            >
              <boxGeometry args={[0.07, 0.07, 0.07]} />
              <meshStandardMaterial color="#c9a040" metalness={0.6} roughness={0.3} />
            </mesh>
          ))}
        </group>
      </group>
      {/* Little feet. */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.22, 0.06, 0.1]} scale={[0.14, 0.07, 0.2]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#b0401c" />
        </mesh>
      ))}
    </group>
  );
}

/** Proctor Ashwick: tall, grey, cap and moustache; paces and checks his watch. */
function Ashwick({ near }: { near: () => number }) {
  const body = useRef<Group>(null);
  const arm = useRef<Group>(null);
  const pace = useRef({ x: 0, dir: 1, stop: 0, facing: 0 });
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const p = pace.current;
    const dt = Math.min(delta, 0.1);
    const g = body.current;
    if (!g) return;
    // Up and back along a short beat, stopping at each end to look at the watch.
    const talking = near() < 4.5;
    let watch = false;
    if (talking) {
      watch = false;
    } else if (p.stop > 0) {
      p.stop -= dt;
      watch = p.stop > 0.6;
    } else {
      p.x += p.dir * dt * 0.9;
      if (Math.abs(p.x) > 1.3) {
        p.x = Math.sign(p.x) * 1.3;
        p.dir = -p.dir;
        p.stop = 2.4;
      }
    }
    g.position.x = p.x;
    g.position.y = !talking && p.stop <= 0 ? Math.abs(Math.sin(t * 5.5)) * 0.04 : 0;
    if (arm.current)
      arm.current.rotation.x += ((watch ? -1.2 : 0) - arm.current.rotation.x) * dt * 6;
    // The heading is set by the parent when talking; while pacing he faces his way.
    g.rotation.y = talking
      ? 0
      : turnToward(g.rotation.y, p.stop > 0 ? 0 : (p.dir * Math.PI) / 2, dt * 5);
  });
  return (
    <group ref={body}>
      {/* Legs and long coat. */}
      {[-1, 1].map((side) => (
        <Post key={side} at={[side * 0.16, 0, 0]} radius={0.1} height={0.55} colour="#2a2830" />
      ))}
      <Post at={[0, 0.45, 0]} radius={0.46} top={0.34} height={1.05} colour="#55525e" />
      <Block at={[0, 1.2, 0.33]} size={[0.1, 0.32, 0.04]} colour="#ffb347" />
      {/* One hand behind his back, the other brings up the watch. */}
      <Post at={[-0.42, 0.95, -0.12]} radius={0.08} height={0.5} colour="#55525e" />
      <group ref={arm} position={[0.42, 1.4, 0]}>
        <Post at={[0, -0.5, 0]} radius={0.08} height={0.5} colour="#55525e" />
        <mesh position={[0, -0.55, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.04, 14]} />
          <meshStandardMaterial color="#e8c15a" metalness={0.6} roughness={0.3} />
        </mesh>
      </group>
      {/* Head, cap, brows and moustache. */}
      <mesh position={[0, 1.78, 0]} castShadow>
        <sphereGeometry args={[0.28, 14, 10]} />
        <meshStandardMaterial color="#e2b48c" />
      </mesh>
      <Eyes y={1.82} z={0.25} apart={0.1} size={0.035} />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * 0.11, 1.9, 0.25]}
          size={[0.13, 0.03, 0.03]}
          turn={side * 0.25}
          colour="#f2efe6"
        />
      ))}
      <mesh position={[0, 1.7, 0.26]} scale={[0.17, 0.05, 0.05]}>
        <sphereGeometry args={[1, 10, 6]} />
        <meshStandardMaterial color="#f2efe6" />
      </mesh>
      <mesh position={[0, 1.98, 0.04]} scale={[0.32, 0.1, 0.34]}>
        <sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#3c3a44" />
      </mesh>
      <Block at={[0, 1.99, 0.3]} size={[0.42, 0.04, 0.16]} colour="#2a2830" />
    </group>
  );
}

/** Headmaster Sprocket: round, plum coat, spectacles, a top hat with a ticking clock. */
function Sprocket({ near }: { near: () => number }) {
  const body = useRef<Group>(null);
  const hand = useRef<Mesh>(null);
  const waving = useRef<Group>(null);
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const close = near() < 5;
    if (body.current) {
      // Rocking on his heels.
      body.current.rotation.x = Math.sin(t * 1.4) * 0.07;
      body.current.position.y = Math.max(0, Math.sin(t * 1.4)) * 0.04;
    }
    if (hand.current) hand.current.rotation.z = -Math.floor(t) * ((Math.PI * 2) / 12);
    if (waving.current) {
      const want = close ? -2.4 + Math.sin(t * 8) * 0.35 : -0.2;
      waving.current.rotation.z += (want - waving.current.rotation.z) * Math.min(1, delta * 6);
    }
  });
  return (
    <group ref={body}>
      {[-1, 1].map((side) => (
        <Post key={side} at={[side * 0.17, 0, 0]} radius={0.1} height={0.4} colour="#1c1824" />
      ))}
      <mesh position={[0, 0.85, 0]} scale={[0.55, 0.6, 0.5]} castShadow>
        <sphereGeometry args={[1, 18, 12]} />
        <meshStandardMaterial color="#5a2a3a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.2, 0.36]} rotation={[0.4, 0, 0]}>
        <coneGeometry args={[0.12, 0.2, 3]} />
        <meshStandardMaterial color="#fff6dc" />
      </mesh>
      {/* The waving arm, and the other at his side. */}
      <group ref={waving} position={[0.5, 1.15, 0]}>
        <Post at={[0, -0.5, 0]} radius={0.08} height={0.5} colour="#5a2a3a" />
      </group>
      <Post at={[-0.52, 0.65, 0]} radius={0.08} height={0.5} colour="#5a2a3a" />
      {/* Head, spectacles, moustache. */}
      <mesh position={[0, 1.65, 0]} castShadow>
        <sphereGeometry args={[0.3, 14, 10]} />
        <meshStandardMaterial color="#f2c6a0" />
      </mesh>
      <Eyes y={1.7} z={0.28} apart={0.11} size={0.035} />
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.11, 1.7, 0.29]}>
          <torusGeometry args={[0.075, 0.015, 6, 16]} />
          <meshStandardMaterial color="#c89a48" metalness={0.5} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 1.57, 0.27]} scale={[0.2, 0.06, 0.06]}>
        <sphereGeometry args={[1, 10, 6]} />
        <meshStandardMaterial color="#f4f0e8" />
      </mesh>
      {/* The top hat: brim, crown, band and clock, and the sprig. */}
      <Post at={[0, 1.9, 0]} radius={0.4} height={0.04} colour="#1c1824" />
      <Post at={[0, 1.93, 0]} radius={0.24} height={0.6} colour="#221c2c" />
      <Post at={[0, 2.0, 0]} radius={0.245} height={0.12} colour="#8a2a3a" />
      <mesh position={[0, 2.3, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.03, 18]} />
        <meshStandardMaterial color="#f4e8c8" />
      </mesh>
      <mesh ref={hand} position={[0, 2.3, 0.26]}>
        <boxGeometry args={[0.015, 0.1, 0.01]} />
        <meshStandardMaterial color="#2a1c14" />
      </mesh>
      <mesh position={[0.08, 2.6, 0]} rotation={[0, 0, -0.6]} scale={[0.14, 0.06, 0.05]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#6ab04a" />
      </mesh>
    </group>
  );
}

const FIGURES: Record<ResidentId, (props: { near: () => number }) => ReactNode> = {
  tindle: Tindle,
  ashwick: Ashwick,
  sprocket: Sprocket,
};

/** A resident at their spot, turning to face the Warden. */
export function Resident({ id, warden }: { id: ResidentId; warden: Warden }) {
  const facing = useRef<Group>(null);
  const spot = RESIDENTS[id];
  const near = () => Math.hypot(warden.current.x - spot.x, warden.current.z - spot.z);
  useFrame((_, delta) => {
    const node = facing.current;
    if (!node) return;
    // Within talking distance they turn to the Warden; otherwise back to the way they face.
    const want = near() < 7 ? Math.atan2(warden.current.x - spot.x, warden.current.z - spot.z) : 0;
    node.rotation.y = turnToward(node.rotation.y, want, Math.min(1, delta * 4));
  });
  const Figure = FIGURES[id];
  return (
    <group position={[spot.x, 0, spot.z]}>
      <group ref={facing}>
        <Figure near={near} />
      </group>
    </group>
  );
}
