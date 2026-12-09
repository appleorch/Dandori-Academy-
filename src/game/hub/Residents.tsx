import { useFrame } from '@react-three/fiber';
import { useRef, type MutableRefObject, type ReactNode } from 'react';
import type { Group, Mesh } from 'three';
import { audio } from '../audio/audioManager';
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
 * - Warden Quill, the rival (F1): lean, in a blue Warden's coat with a long red scarf and a quill in
 *   the hat. Strides briskly up and back by the notice board, tossing a pebble and catching it,
 *   and stops to read the battle boards.
 *
 * Each walks their own way (F1): Ashwick's measured beat, Tindle's hops round the spot, Sprocket's
 * waddle, Quill's quick strides. Each turns to face the Warden within talking distance, and says
 * hello aloud in their own voice.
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
      // Hopping round the spot in a little ring while nobody is near; still to talk.
      const roaming = near() > 6;
      const a = t * 0.45;
      const r = roaming ? 0.9 : 0;
      body.current.position.x += (Math.sin(a) * r - body.current.position.x) * 0.05;
      body.current.position.z += (Math.cos(a) * r - body.current.position.z) * 0.05;
      body.current.position.y =
        hop + Math.abs(Math.sin(t * (roaming ? 6.4 : 3.2))) * (roaming ? 0.14 : 0.06);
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
      // Rocking on his heels; with nobody near, a waddle side to side along his doorstep.
      body.current.rotation.x = Math.sin(t * 1.4) * 0.07;
      body.current.position.y = Math.max(0, Math.sin(t * 1.4)) * 0.04;
      const waddle = close ? 0 : 1;
      body.current.rotation.z = Math.sin(t * 4) * 0.12 * waddle;
      body.current.position.x +=
        (Math.sin(t * 0.3) * 1.2 * waddle - body.current.position.x) * 0.03;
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

/** Warden Quill, the rival: blue coat, red scarf, a quill in the hat; strides and tosses a pebble. */
function Quill({ near }: { near: () => number }) {
  const body = useRef<Group>(null);
  const pebble = useRef<Mesh>(null);
  const tossArm = useRef<Group>(null);
  const legs = useRef<Group[]>([]);
  const scarf = useRef<Group>(null);
  const pace = useRef({ x: 0, dir: 1, stop: 0 });
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.1);
    const g = body.current;
    if (!g) return;
    const p = pace.current;
    const talking = near() < 4.5;
    let walking = false;
    if (!talking) {
      if (p.stop > 0) p.stop -= dt;
      else {
        walking = true;
        p.x += p.dir * dt * 1.8;
        if (Math.abs(p.x) > 1.6) {
          p.x = Math.sign(p.x) * 1.6;
          p.dir = -p.dir;
          // At one end, a long look at the boards; at the other, barely a pause.
          p.stop = p.dir > 0 ? 3 : 0.5;
        }
      }
    }
    g.position.x = p.x;
    g.position.y = walking ? Math.abs(Math.sin(t * 9)) * 0.05 : 0;
    // Faces the way they stride; stopped, towards the notice board behind them to the north-west.
    const heading = talking ? 0 : walking ? (p.dir * Math.PI) / 2 : Math.PI * 1.25;
    g.rotation.y = turnToward(g.rotation.y, heading, dt * 7);
    legs.current.forEach((leg, i) => {
      leg.rotation.x = walking ? Math.sin(t * 9 + i * Math.PI) * 0.5 : 0;
    });
    // The pebble goes up and comes down, once every second and a bit.
    const toss = (t * 0.8) % 1;
    if (pebble.current) pebble.current.position.y = 1.45 + Math.sin(toss * Math.PI) * 0.7;
    if (tossArm.current) tossArm.current.rotation.x = -0.9 - Math.max(0, 0.25 - toss) * 2;
    if (scarf.current)
      scarf.current.rotation.x = 0.25 + (walking ? 0.5 : 0) + Math.sin(t * 6) * 0.08;
  });
  return (
    <group ref={body}>
      {[-1, 1].map((side, i) => (
        <group
          key={side}
          position={[side * 0.13, 0.62, 0]}
          ref={(node) => {
            if (node) legs.current[i] = node;
          }}
        >
          <Post at={[0, -0.62, 0]} radius={0.08} height={0.62} colour="#232a36" />
        </group>
      ))}
      {/* A fitted blue Warden's coat, belted, with a brass whistle on a cord. */}
      <Post at={[0, 0.55, 0]} radius={0.34} top={0.27} height={0.95} colour="#3a6a9a" />
      <Post at={[0, 0.86, 0]} radius={0.31} height={0.08} colour="#2a2018" />
      <mesh position={[0.1, 1.15, 0.29]} rotation={[0.3, 0, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.12, 8]} />
        <meshStandardMaterial color="#e8c15a" metalness={0.6} roughness={0.3} />
      </mesh>
      {/* The other hand on the hip; this one tosses the pebble. */}
      <Post at={[-0.38, 0.85, 0]} radius={0.07} height={0.5} colour="#3a6a9a" />
      <group ref={tossArm} position={[0.36, 1.35, 0]}>
        <Post at={[0, -0.45, 0]} radius={0.07} height={0.45} colour="#3a6a9a" />
      </group>
      <mesh ref={pebble} position={[0.36, 1.45, 0.42]}>
        <sphereGeometry args={[0.06, 8, 6]} />
        <meshStandardMaterial color="#9a9488" />
      </mesh>
      {/* The long red scarf, an end blowing out behind. */}
      <Post at={[0, 1.38, 0]} radius={0.2} height={0.1} colour="#c84a3a" />
      <group ref={scarf} position={[0.1, 1.42, -0.18]}>
        <Block at={[0, -0.3, -0.04]} size={[0.12, 0.6, 0.04]} colour="#c84a3a" />
      </group>
      {/* Head, sharp brows, dark hair, a narrow brimmed hat with a quill. */}
      <mesh position={[0, 1.72, 0]} castShadow>
        <sphereGeometry args={[0.24, 14, 10]} />
        <meshStandardMaterial color="#d9a47c" />
      </mesh>
      <Eyes y={1.75} z={0.21} apart={0.09} size={0.032} />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * 0.09, 1.82, 0.22]}
          size={[0.1, 0.025, 0.03]}
          turn={-side * 0.35}
          colour="#2a1c14"
        />
      ))}
      <mesh position={[0, 1.78, -0.05]} scale={[0.26, 0.2, 0.26]}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshStandardMaterial color="#2a1c14" />
      </mesh>
      <Post at={[0, 1.9, 0]} radius={0.34} height={0.03} colour="#1e2a3a" />
      <Post at={[0, 1.92, 0]} radius={0.2} top={0.17} height={0.22} colour="#1e2a3a" />
      <mesh position={[-0.16, 2.12, -0.04]} rotation={[0.2, 0, 0.55]} scale={[0.05, 0.34, 0.02]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#f4f0e8" />
      </mesh>
    </group>
  );
}

/** What each says aloud on seeing the Warden (heard as their voice, not read). */
const GREETINGS: Record<ResidentId, string> = {
  tindle: 'Warden! Warden, come and look at this!',
  ashwick: 'Warden. Good.',
  sprocket: 'Ah, Warden! Splendid, splendid timing!',
  quill: 'You again. Fine.',
};

const FIGURES: Record<ResidentId, (props: { near: () => number }) => ReactNode> = {
  tindle: Tindle,
  ashwick: Ashwick,
  sprocket: Sprocket,
  quill: Quill,
};

/** A resident at their spot, turning to face the Warden. */
export function Resident({ id, warden }: { id: ResidentId; warden: Warden }) {
  const facing = useRef<Group>(null);
  const spot = RESIDENTS[id];
  const near = () => Math.hypot(warden.current.x - spot.x, warden.current.z - spot.z);
  const greeted = useRef({ at: -99, near: false });
  useFrame(({ clock }, delta) => {
    const node = facing.current;
    if (!node) return;
    // Hello, aloud, on coming up to them: once, and not again for a while.
    const close = near() < 4.5;
    const g = greeted.current;
    if (close && !g.near && clock.elapsedTime - g.at > 25) {
      g.at = clock.elapsedTime;
      audio.speak(id, GREETINGS[id]);
    }
    g.near = close;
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
