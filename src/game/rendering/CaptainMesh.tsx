import { useFrame } from '@react-three/fiber';
import { BUILDS, FERN_LOOK, type WardenIndex } from '../captain/wardens';
import { useModel } from './models/modelLibrary';
import { RiggedModel } from './models/RiggedModel';
import { useRef } from 'react';
import type { BufferGeometry, Group } from 'three';
import { useModelParts, type ModelParts } from './models/modelParts';
import { useGameStore } from '../core/gameStore';
import { wornOutfit, type HatStyle } from '../progression/outfits';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';

/** The Warden's modelled parts in warden-parts.glb (art/scripts/warden_parts.py). */
export const WARDEN_PARTS = [
  'warden-coat',
  'warden-trim',
  'warden-gear',
  'warden-tail',
  'warden-sleeve',
  'warden-glove',
  'warden-leg',
  'warden-head',
  'warden-hat',
  'warden-hatband',
] as const;

type WardenParts = Record<(typeof WARDEN_PARTS)[number], BufferGeometry>;

function wardenParts(model: ModelParts | null): WardenParts | null {
  if (!model) return null;
  for (const name of WARDEN_PARTS) if (!model[name]) return null;
  return model as WardenParts;
}

/**
 * One modelled part. `tint` is an outfit colour the part's light-grey paint is multiplied by
 * (the coat, the trim, the hat); parts with their own colours leave it white.
 */
function Part({
  geometry,
  tint = '#ffffff',
  roughness = 0.6,
  metalness = 0,
  position,
}: {
  geometry: BufferGeometry;
  tint?: string;
  roughness?: number;
  metalness?: number;
  position?: [number, number, number];
}) {
  return (
    <mesh geometry={geometry} position={position} castShadow>
      <meshStandardMaterial vertexColors color={tint} roughness={roughness} metalness={metalness} />
    </mesh>
  );
}

/** Radians of gait per unit walked. */
const STRIDE = 2.6;
const SPRING_K = 60;
const SPRING_D = 7;

interface Spring {
  x: number;
  v: number;
}

function stepSpring(spring: Spring, push: number, dt: number): void {
  spring.v += (-SPRING_K * spring.x - SPRING_D * spring.v + push) * dt;
  spring.x = Math.max(-0.6, Math.min(0.6, spring.x + spring.v * dt));
}

/**
 * The Warden, as a small rig in the outfit the player chose:
 *
 *   root ── hips ─┬─ legs (thigh, boot) ── stride with speed
 *                 └─ torso ─┬─ arms (sleeve, glove) ── swing against the legs
 *                           ├─ pack ── lamp on a sprung pole
 *                           ├─ coat tails ── flutter behind
 *                           └─ head ── glass dome, hat on a spring
 *
 * The body leans forward with speed and banks into turns. It blinks while invulnerable
 * after a hit.
 */
/** What the Warden's rig reads: where they stand and face, and whether they are blinking. */
export type WardenSource = Pick<Simulation, 'captainTransform' | 'level'> & {
  captainState: { invuln: number };
};

/**
 * A Warden. `who` says which (I8): the first wears the player's outfit; the second is Fern,
 * in her own coat and hood, taller and quicker on her feet. Left out, the first.
 */
export function CaptainMesh({ sim, who = 0 }: { sim: WardenSource; who?: WardenIndex }) {
  const root = useRef<Group>(null);
  const hips = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const head = useRef<Group>(null);
  const hat = useRef<Group>(null);
  const lamp = useRef<Group>(null);
  const tails = useRef<Group>(null);
  const legs = [useRef<Group>(null), useRef<Group>(null)];
  const arms = [useRef<Group>(null), useRef<Group>(null)];
  const state = useRef({
    x: sim.captainTransform.x,
    z: sim.captainTransform.z,
    facing: sim.captainTransform.facing,
    speed: 0,
    turn: 0,
    phase: 0,
    hat: { x: 0, v: 0 },
    lamp: { x: 0, v: 0 },
    tail: { x: 0, v: 0 },
  });
  const worn = useGameStore((store) => wornOutfit(store.save, store.settings.outfit));
  const look = who === 1 ? { ...worn, ...FERN_LOOK } : worn;
  const build = BUILDS[who];

  // A Warden model in src/assets/models/warden.glb replaces the built-in one.
  const model = useModel('warden');
  // The modelled parts, from medium graphics up: the game's own walk still drives them.
  const modelled = useGameStore((store) => store.settings.graphics !== 'low');
  const parts = wardenParts(useModelParts('warden-parts', modelled));
  const speedRef = useRef(0);

  useFrame(({ clock }, frameDelta) => {
    const node = root.current;
    if (!node) return;
    const dt = Math.min(0.05, Math.max(0.001, frameDelta));
    const s = state.current;
    const { x, z, facing } = sim.captainTransform;
    const moved = Math.hypot(x - s.x, z - s.z);
    const speed = moved > 2 ? 0 : moved / dt;
    const accel = (speed - s.speed) / dt;
    s.speed += (speed - s.speed) * Math.min(1, dt * 10);
    s.x = x;
    s.z = z;
    s.phase += s.speed * dt * STRIDE;
    const turnBy = Math.atan2(Math.sin(facing - s.facing), Math.cos(facing - s.facing));
    const turnStep = turnBy * Math.min(1, dt * 12);
    s.facing += turnStep;
    s.turn += (turnStep / dt - s.turn) * Math.min(1, dt * 8);
    const gait = Math.min(1, s.speed / 7);
    const time = clock.elapsedTime;

    node.position.set(x, heightAt(sim.level, x, z), z);
    node.rotation.set(0, s.facing, 0);
    node.scale.set(...build.scale);
    node.visible = Math.floor(sim.captainState.invuln * 12) % 2 === 0;
    speedRef.current = s.speed;
    if (!hips.current || !torso.current || !head.current) return;
    // Bob on each footfall; breathe when standing still.
    hips.current.position.y =
      0.42 +
      Math.abs(Math.sin(s.phase)) * 0.08 * gait * build.bounce +
      Math.sin(time * 2 * build.bounce) * 0.01 * (1 - gait);
    torso.current.rotation.set(
      0.05 + 0.18 * gait,
      Math.sin(s.phase) * 0.12 * gait,
      -s.turn * 0.05 * gait,
    );
    head.current.rotation.set(-0.12 * gait, 0, s.turn * 0.03);

    legs.forEach((leg, i) => {
      if (!leg.current) return;
      const swing = Math.sin(s.phase + i * Math.PI) * 0.75 * gait;
      leg.current.rotation.x = swing;
    });
    arms.forEach((arm, i) => {
      if (!arm.current) return;
      const swing = -Math.sin(s.phase + i * Math.PI) * 0.6 * gait;
      // The lantern hand rides a little higher, held out to light the way.
      arm.current.rotation.set(swing + (i === 1 ? -0.5 : 0), 0, (i === 0 ? 1 : -1) * 0.12);
    });

    // Springs: they lag behind changes in speed and swing out on turns.
    stepSpring(s.hat, -accel * 0.02 + s.turn * 0.4, dt);
    stepSpring(s.lamp, -accel * 0.03, dt);
    stepSpring(s.tail, -accel * 0.02, dt);
    if (hat.current) hat.current.rotation.set(s.hat.x * 0.5, 0, -s.turn * 0.02 + s.hat.x * 0.2);
    if (lamp.current) lamp.current.rotation.set(s.lamp.x + Math.sin(s.phase) * 0.1 * gait, 0, 0);
    if (tails.current) {
      tails.current.rotation.x =
        0.15 + 0.5 * gait + s.tail.x * 0.6 + Math.sin(time * 9) * 0.04 * gait;
    }
  });

  if (model) {
    return (
      <group ref={root}>
        <RiggedModel model={model} speed={speedRef} />
      </group>
    );
  }

  return (
    <group ref={root}>
      <group ref={hips} position={[0, 0.42, 0]}>
        {/* Legs: trousers and boots, swinging from the hip. */}
        {[-1, 1].map((side, i) => (
          <group key={side} ref={legs[i]} position={[side * 0.15, 0, 0]}>
            {parts ? (
              <Part geometry={parts['warden-leg']} roughness={0.7} />
            ) : (
              <>
                <mesh position={[0, -0.16, 0]} castShadow>
                  <capsuleGeometry args={[0.09, 0.18, 4, 10]} />
                  <meshStandardMaterial color="#3a3440" roughness={0.8} />
                </mesh>
                <mesh position={[0, -0.36, 0.05]} scale={[1, 0.7, 1.4]} castShadow>
                  <sphereGeometry args={[0.11, 12, 8]} />
                  <meshStandardMaterial color="#4a3020" roughness={0.6} />
                </mesh>
              </>
            )}
          </group>
        ))}
        <group ref={torso}>
          {parts ? (
            <>
              <Part geometry={parts['warden-coat']} tint={look.suit} roughness={0.6} />
              <Part
                geometry={parts['warden-trim']}
                tint={look.trim}
                roughness={0.35}
                metalness={0.5}
              />
              <Part geometry={parts['warden-gear']} roughness={0.7} />
            </>
          ) : (
            <>
              {/* Coat, belt and buckle. */}
              <mesh position={[0, 0.3, 0]} castShadow>
                <capsuleGeometry args={[0.3, 0.32, 8, 18]} />
                <meshStandardMaterial color={look.suit} roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.12, 0]}>
                <torusGeometry args={[0.31, 0.05, 8, 24]} />
                <meshStandardMaterial color={look.trim} metalness={0.6} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.12, 0.31]}>
                <boxGeometry args={[0.1, 0.08, 0.03]} />
                <meshStandardMaterial color="#e8d07a" metalness={0.8} roughness={0.25} />
              </mesh>
              {/* Brass buttons down the front. */}
              {[0.28, 0.42, 0.56].map((y) => (
                <mesh key={y} position={[0, y, 0.3]}>
                  <sphereGeometry args={[0.025, 8, 6]} />
                  <meshStandardMaterial color={look.trim} metalness={0.7} roughness={0.3} />
                </mesh>
              ))}
            </>
          )}
          {/* Coat tails flutter behind. */}
          <group ref={tails} position={[0, 0.12, -0.2]}>
            {parts && <Part geometry={parts['warden-tail']} tint={look.suit} roughness={0.65} />}
            {!parts &&
              [-1, 1].map((side) => (
                <mesh key={side} position={[side * 0.1, -0.16, -0.02]} castShadow>
                  <boxGeometry args={[0.16, 0.32, 0.03]} />
                  <meshStandardMaterial color={look.suit} roughness={0.6} />
                </mesh>
              ))}
          </group>
          {/* Arms: sleeves and gloves; the right hand holds the lantern. */}
          {[-1, 1].map((side, i) => (
            <group key={side} ref={arms[i]} position={[side * 0.36, 0.52, 0]}>
              {parts ? (
                <>
                  <Part geometry={parts['warden-sleeve']} tint={look.suit} roughness={0.6} />
                  <Part geometry={parts['warden-glove']} roughness={0.7} />
                </>
              ) : (
                <>
                  <mesh position={[0, -0.16, 0]} castShadow>
                    <capsuleGeometry args={[0.07, 0.2, 4, 8]} />
                    <meshStandardMaterial color={look.suit} roughness={0.55} />
                  </mesh>
                  <mesh position={[0, -0.34, 0.02]}>
                    <sphereGeometry args={[0.075, 10, 8]} />
                    <meshStandardMaterial color="#6a4a36" roughness={0.7} />
                  </mesh>
                </>
              )}
              {i === 1 && (
                <group position={[0, -0.46, 0.06]}>
                  <mesh>
                    <cylinderGeometry args={[0.06, 0.07, 0.14, 8]} />
                    <meshStandardMaterial color="#2a2a2a" metalness={0.5} roughness={0.4} />
                  </mesh>
                  <mesh position={[0, -0.02, 0]}>
                    <sphereGeometry args={[0.08, 12, 10]} />
                    <meshBasicMaterial color={look.lamp} toneMapped={false} />
                  </mesh>
                  <pointLight color={look.lamp} intensity={3} distance={5} decay={2} />
                </group>
              )}
            </group>
          ))}
          {look.cape && (
            <mesh position={[0, 0.3, -0.3]} rotation={[0.18, 0, 0]} castShadow>
              <boxGeometry args={[0.5, 0.62, 0.03]} />
              <meshStandardMaterial color={look.cape} roughness={0.8} />
            </mesh>
          )}
          {/* Pack with a lamp on a sprung pole. */}
          {!parts && (
            <>
              <mesh position={[0, 0.38, -0.32]} castShadow>
                <boxGeometry args={[0.42, 0.46, 0.22]} />
                <meshStandardMaterial color="#6b4a2e" roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.5, -0.44]}>
                <boxGeometry args={[0.3, 0.16, 0.04]} />
                <meshStandardMaterial color="#5a3a22" roughness={0.85} />
              </mesh>
            </>
          )}
          <group ref={lamp} position={[0.16, 0.6, -0.36]}>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.015, 0.02, 0.5, 6]} />
              <meshStandardMaterial color="#3a3a3a" metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.52, 0]}>
              <sphereGeometry args={[0.07, 10, 8]} />
              <meshBasicMaterial color={look.lamp} toneMapped={false} />
            </mesh>
          </group>
          {/* Head under a glass dome, with a wide-brimmed hat on a spring. */}
          <group ref={head} position={[0, 0.92, 0]}>
            {parts ? (
              <Part geometry={parts['warden-head']} roughness={0.6} />
            ) : (
              <>
                <mesh castShadow>
                  <sphereGeometry args={[0.25, 20, 16]} />
                  <meshStandardMaterial color="#f2d3b1" roughness={0.6} />
                </mesh>
                {[-1, 1].map((side) => (
                  <mesh key={side} position={[side * 0.085, 0.03, 0.22]}>
                    <sphereGeometry args={[0.035, 8, 6]} />
                    <meshBasicMaterial color="#1c1410" />
                  </mesh>
                ))}
                <mesh position={[0, -0.06, 0.24]} scale={[1, 0.5, 0.6]}>
                  <sphereGeometry args={[0.05, 8, 6]} />
                  <meshStandardMaterial color="#e2a888" roughness={0.6} />
                </mesh>
              </>
            )}
            <mesh>
              <sphereGeometry args={[0.36, 28, 20]} />
              <meshPhysicalMaterial
                color="#dff4ff"
                transparent
                opacity={0.22}
                roughness={0.05}
                clearcoat={1}
                envMapIntensity={2}
                depthWrite={false}
              />
            </mesh>
            <group ref={hat} position={[0, 0.36, 0]}>
              {parts && (look.hatStyle ?? 'brim') === 'brim' ? (
                <>
                  <Part geometry={parts['warden-hat']} tint={look.hat} roughness={0.7} />
                  <Part geometry={parts['warden-hatband']} tint={look.trim} roughness={0.5} />
                  <Sprig />
                </>
              ) : (
                <Hat style={look.hatStyle ?? 'brim'} hat={look.hat} trim={look.trim} />
              )}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

/** The Warden's hat, in the outfit's shape: a wide brim and cone, a top hat, a cap, a crown,
 * a beret or a hood. Each keeps the botanical sprig. */
function Hat({ style, hat, trim }: { style: HatStyle; hat: string; trim: string }) {
  const material = <meshStandardMaterial color={hat} roughness={0.7} />;
  const band = <meshStandardMaterial color={trim} roughness={0.5} />;
  return (
    <>
      {style === 'brim' && (
        <>
          <mesh castShadow>
            <cylinderGeometry args={[0.62, 0.62, 0.04, 28]} />
            {material}
          </mesh>
          <mesh position={[0, 0.14, 0]} castShadow>
            <coneGeometry args={[0.32, 0.36, 24]} />
            {material}
          </mesh>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.3, 0.32, 0.07, 24]} />
            {band}
          </mesh>
        </>
      )}
      {style === 'top' && (
        <>
          <mesh castShadow>
            <cylinderGeometry args={[0.42, 0.42, 0.04, 24]} />
            {material}
          </mesh>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.28, 0.42, 24]} />
            {material}
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.285, 0.29, 0.07, 24]} />
            {band}
          </mesh>
        </>
      )}
      {style === 'cap' && (
        <>
          <mesh position={[0, 0.02, 0]} scale={[1, 0.55, 1]} castShadow>
            <sphereGeometry args={[0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            {material}
          </mesh>
          <mesh position={[0, 0.0, 0.3]} rotation={[0.15, 0, 0]}>
            <boxGeometry args={[0.36, 0.03, 0.26]} />
            {band}
          </mesh>
        </>
      )}
      {style === 'crown' && (
        <>
          <mesh position={[0, 0.08, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.3, 0.16, 20, 1, true]} />
            <meshStandardMaterial color={trim} metalness={0.6} roughness={0.3} side={2} />
          </mesh>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh
              key={i}
              position={[
                Math.sin((i / 6) * Math.PI * 2) * 0.3,
                0.2,
                Math.cos((i / 6) * Math.PI * 2) * 0.3,
              ]}
            >
              <coneGeometry args={[0.05, 0.12, 6]} />
              <meshStandardMaterial color={trim} metalness={0.6} roughness={0.3} />
            </mesh>
          ))}
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.05, 20]} />
            {material}
          </mesh>
        </>
      )}
      {style === 'beret' && (
        <>
          <mesh position={[0.06, 0.05, 0]} rotation={[0, 0, -0.25]} scale={[1, 0.35, 1]} castShadow>
            <sphereGeometry args={[0.38, 20, 12]} />
            {material}
          </mesh>
          <mesh position={[0.08, 0.17, 0]}>
            <sphereGeometry args={[0.04, 8, 6]} />
            {band}
          </mesh>
        </>
      )}
      {style === 'hood' && (
        <mesh position={[0, -0.12, -0.04]} scale={[1, 1.1, 1.05]} castShadow>
          <sphereGeometry args={[0.4, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          {material}
        </mesh>
      )}
      <Sprig />
    </>
  );
}

/** A sprig in the hatband: this is a botanical academy. */
function Sprig() {
  return (
    <mesh position={[0.26, 0.12, 0.12]} rotation={[0, 0, -0.6]} scale={[1, 0.25, 0.5]}>
      <sphereGeometry args={[0.1, 8, 6]} />
      <meshStandardMaterial color="#6ab04a" roughness={0.6} />
    </mesh>
  );
}
