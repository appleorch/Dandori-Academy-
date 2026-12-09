import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  type BufferGeometry,
  DoubleSide,
  RingGeometry,
  Color,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  type Sprite,
} from 'three';
import type { Entity } from '../core/ecs';
import { useGameStore } from '../core/gameStore';
import { PALETTE_SETS } from './palette';
import { HARD } from '../core/difficulty';
import { isDazed, isShielded } from '../enemies/combat';
import { flightHeight, isDormant, isOpen } from '../enemies/beasts';
import { useOverlayLayer } from './overlay';
import { TextSprite } from './TextSprite';
import { gameTextures } from './textures';
import { isRare, PALE_COAT_ODDS, PALE_KINDS } from './rareSights';
import { ENEMY, ENEMY_SPECS, type EnemyKind } from '../enemies/enemyKinds';
import type { Box } from '../navigation/NavGrid';
import type { Enemy } from '../simulation/components';
import type { Simulation } from '../simulation/Simulation';
import type { GateSpawn } from '../world/levelTypes';
import { heightAt } from '../world/heightMap';
import { useModelParts, type ModelParts } from './models/modelParts';

const BAR_WIDTH = 2.2;
/** Seconds a hit makes an enemy glow. */
const HIT_FLASH = 0.15;
/** The silver a pale coat (L12) is washed toward. */
const PALE_COAT = new Color('#dfe6f2');
/** A beast's glow on a dusk run (L8). */
const DUSK_GLOW = new Color('#7ad8ff');
const hsl = { h: 0, s: 0, l: 0 };
/** The hunting radius fades in when the Warden is this close to its edge. */
const AGGRO_HINT = 6;
const ALERT_TEXT = (): string => '!';

/** An arc around the enemy, `fraction` of the way round, used as the shake gauge. */
function gaugeGeometry(radius: number, fraction: number): RingGeometry {
  return new RingGeometry(
    radius - 0.15,
    radius,
    32,
    1,
    Math.PI / 2,
    Math.max(0.01, fraction) * Math.PI * 2,
  );
}
/** Seconds before a shake during which the enemy visibly shudders. */
const SHAKE_WARNING = 0.9;

/** Walking state shared by an enemy's legs: phase advances with distance travelled. */
export interface Gait {
  phase: number;
  /** 0 when standing still, 1 at a walk or faster. */
  stride: number;
}

interface LegProps {
  gait: Gait;
  x: number;
  z: number;
  length: number;
  radius: number;
  color: string;
  /** Phase offset, so legs move in a believable order. */
  offset: number;
  /**
   * A modelled leg (art/scripts/creatures.py) for a hip length of 1, hip at its origin and
   * foot at y = -1, in place of the plain capsule: scaled to `length`, coloured by its vertices.
   */
  geometry?: BufferGeometry;
  /** Turn the modelled leg round on the left side (x < 0): for legs that bend out to +X. */
  splayed?: boolean;
  /** The modelled leg's roughness. */
  roughness?: number;
}

/** A leg that swings from the hip as the creature walks. */
function Leg({
  gait,
  x,
  z,
  length,
  radius,
  color,
  offset,
  geometry,
  splayed = false,
  roughness = 0.6,
}: LegProps) {
  const hip = useRef<Group>(null);
  useFrame(() => {
    if (hip.current) hip.current.rotation.x = Math.sin(gait.phase + offset) * 0.55 * gait.stride;
  });
  return (
    <group ref={hip} position={[x, length, z]}>
      {geometry ? (
        <mesh
          geometry={geometry}
          scale={length}
          rotation={[0, splayed && x < 0 ? Math.PI : 0, 0]}
          castShadow
        >
          <meshStandardMaterial vertexColors roughness={roughness} />
        </mesh>
      ) : (
        <mesh position={[0, -length / 2, 0]} castShadow>
          <capsuleGeometry args={[radius, length - radius * 2, 4, 8]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}

interface EyeProps {
  x: number;
  y: number;
  z: number;
  size: number;
  glow?: string;
}

/** A round eye with a dark pupil, looking forward. */
function Eye({ x, y, z, size, glow }: EyeProps) {
  return (
    <group position={[x, y, z]}>
      <mesh>
        <sphereGeometry args={[size, 12, 10]} />
        <meshStandardMaterial
          color="#fff6dc"
          emissive={glow ?? '#000000'}
          emissiveIntensity={glow ? 0.6 : 0}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[0, 0, size * 0.75]}>
        <sphereGeometry args={[size * 0.5, 10, 8]} />
        <meshBasicMaterial color="#1c1410" />
      </mesh>
    </group>
  );
}

/** The parts of a modelled creature, when `model` has every one of `names`; otherwise null. */
function creatureParts<K extends string>(
  model: ModelParts | null,
  names: Record<K, string>,
): Record<K, BufferGeometry> | null {
  if (!model) return null;
  const parts = {} as Record<K, BufferGeometry>;
  for (const key of Object.keys(names) as K[]) {
    const part = model[names[key]];
    if (!part) return null;
    parts[key] = part;
  }
  return parts;
}

export const SKITTER_PARTS = {
  shell: 'skitter-shell',
  head: 'skitter-head',
  jaws: 'skitter-jaws',
  leg: 'skitter-leg',
} as const;

export const MOSSBACK_PARTS = {
  body: 'mossback-body',
  head: 'mossback-head',
  jaw: 'mossback-jaw',
  leg: 'mossback-leg',
} as const;

export const SPITTER_PARTS = { body: 'spitter-body', foot: 'spitter-foot' } as const;

export const RAMHORN_PARTS = {
  body: 'ramhorn-body',
  head: 'ramhorn-head',
  leg: 'ramhorn-leg',
} as const;

export const MOUND_PARTS = { heap: 'mound-heap' } as const;

export const GRAVELMAW_PARTS = { body: 'gravelmaw-body', head: 'gravelmaw-head' } as const;

export const BELLWETHER_PARTS = {
  body: 'bellwether-body',
  head: 'bellwether-head',
  bell: 'bellwether-bell',
  leg: 'bellwether-leg',
} as const;

export const SNUFFER_PARTS = { body: 'snuffer-body', leg: 'snuffer-leg' } as const;
export const MOTH_PARTS = { body: 'moth-body', wing: 'moth-wing' } as const;
export const GRUB_PARTS = { body: 'grub-body' } as const;
export const SHELLBACK_PARTS = { shell: 'shellback-shell', leg: 'shellback-leg' } as const;
export const SLUG_PARTS = { body: 'slug-body', mouth: 'slug-mouth' } as const;
export const NEWT_PARTS = { body: 'newt-body', head: 'newt-head', leg: 'newt-leg' } as const;
export const MIRELORD_PARTS = { crest: 'mirelord-crest' } as const;
export const HEDGEHOG_PARTS = { body: 'hedgehog-body', leg: 'hedgehog-leg' } as const;
export const MIMIC_PARTS = { stalk: 'mimic-stalk', cap: 'mimic-cap' } as const;
export const WASPNEST_PARTS = { body: 'waspnest-body' } as const;
export const SPARKWASP_PARTS = { body: 'sparkwasp-body' } as const;
export const GALEWING_PARTS = { body: 'galewing-body', wing: 'galewing-wing' } as const;
export const LANTERNROOT_PARTS = {
  stump: 'lanternroot-stump',
  lantern: 'lanternroot-lantern',
} as const;
export const ROOTKNOT_PARTS = { knot: 'rootknot-knot' } as const;
export const HOLLOWWARDEN_PARTS = {
  body: 'hollowwarden-body',
  face: 'hollowwarden-face',
  leg: 'hollowwarden-leg',
} as const;

/** Every modelled creature's parts, for the test that checks the shipped file has them. */
export const CREATURE_PARTS = [
  SKITTER_PARTS,
  MOSSBACK_PARTS,
  SPITTER_PARTS,
  RAMHORN_PARTS,
  MOUND_PARTS,
  GRAVELMAW_PARTS,
  BELLWETHER_PARTS,
  SNUFFER_PARTS,
  MOTH_PARTS,
  GRUB_PARTS,
  SHELLBACK_PARTS,
  SLUG_PARTS,
  NEWT_PARTS,
  MIRELORD_PARTS,
  HEDGEHOG_PARTS,
  MIMIC_PARTS,
  WASPNEST_PARTS,
  SPARKWASP_PARTS,
  GALEWING_PARTS,
  LANTERNROOT_PARTS,
  ROOTKNOT_PARTS,
  HOLLOWWARDEN_PARTS,
];

interface ModelledProps {
  geometry: BufferGeometry;
  r: number;
  /** Where it sits, in units of the radius. */
  at?: readonly [number, number, number];
  roughness?: number;
  metalness?: number;
  emissive?: string;
  glow?: number;
  shadow?: boolean;
}

/** A modelled part (creature-parts.glb) at a radius of `r`, coloured by its vertices. */
function Modelled({
  geometry,
  r,
  at = [0, 0, 0],
  roughness = 0.6,
  metalness = 0,
  emissive = '#000000',
  glow = 0,
  shadow = true,
}: ModelledProps) {
  return (
    <mesh
      geometry={geometry}
      scale={r}
      position={[at[0] * r, at[1] * r, at[2] * r]}
      castShadow={shadow}
    >
      <meshStandardMaterial
        vertexColors
        roughness={roughness}
        metalness={metalness}
        emissive={emissive}
        emissiveIntensity={glow}
      />
    </mesh>
  );
}

/**
 * A pair of modelled wings for the `wings` group the game flaps: each child turns by its
 * rotation.y, which these set up as a beat about the body's long axis, hinged at the body.
 */
function ModelledWings({
  geometry,
  r,
  wings,
  roughness = 0.9,
}: {
  geometry: BufferGeometry;
  r: number;
  wings: React.Ref<Group>;
  roughness?: number;
}) {
  return (
    <group ref={wings}>
      {[-1, 1].map((side) => (
        <group key={side} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh
            geometry={geometry}
            scale={[side * r, r, r]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          >
            <meshStandardMaterial vertexColors roughness={roughness} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const QUAD_LEGS: readonly (readonly [number, number, number])[] = [
  [-1, 0.55, 0],
  [1, 0.55, Math.PI],
  [-1, -0.55, Math.PI],
  [1, -0.55, 0],
];

/** Slow grazer: a mossy, tufted shell over a squat body, with a jaw that gapes before it bites. */
function MossbackBody({
  r,
  gait,
  jaw,
  model,
}: {
  r: number;
  gait: Gait;
  jaw: React.Ref<Group>;
  model: ModelParts | null;
}) {
  const { grass } = gameTextures();
  // The modelled mossback: lumpy moss with tufts and toadstools, brows, ears and toed feet.
  const parts = creatureParts(model, MOSSBACK_PARTS);
  if (parts) {
    return (
      <>
        {QUAD_LEGS.map(([side, along, offset]) => (
          <Leg
            key={`${side}:${along}`}
            gait={gait}
            x={side * r * 0.55}
            z={along * r}
            length={r * 0.5}
            radius={r * 0.17}
            color="#4a3a26"
            offset={offset}
            geometry={parts.leg}
            roughness={0.9}
          />
        ))}
        <mesh geometry={parts.body} scale={r} castShadow>
          <meshStandardMaterial vertexColors roughness={0.95} />
        </mesh>
        <group position={[0, r * 0.6, r * 1.0]}>
          <mesh geometry={parts.head} scale={r} castShadow>
            <meshStandardMaterial vertexColors roughness={0.85} />
          </mesh>
          <Eye x={-r * 0.24} y={r * 0.2} z={r * 0.3} size={r * 0.12} />
          <Eye x={r * 0.24} y={r * 0.2} z={r * 0.3} size={r * 0.12} />
          <group ref={jaw} position={[0, -r * 0.12, r * 0.15]}>
            <mesh geometry={parts.jaw} scale={r}>
              <meshStandardMaterial vertexColors roughness={0.8} />
            </mesh>
          </group>
        </group>
      </>
    );
  }
  return (
    <>
      {QUAD_LEGS.map(([side, along, offset]) => (
        <Leg
          key={`${side}:${along}`}
          gait={gait}
          x={side * r * 0.55}
          z={along * r}
          length={r * 0.5}
          radius={r * 0.17}
          color="#4a3a26"
          offset={offset}
        />
      ))}
      <mesh position={[0, r * 0.62, 0]} scale={[1, 0.62, 1.15]} castShadow>
        <sphereGeometry args={[r, 24, 16]} />
        <meshStandardMaterial color="#5a4630" roughness={0.9} />
      </mesh>
      <mesh position={[0, r * 0.9, -r * 0.1]} scale={[0.95, 0.62, 1.05]} castShadow>
        <icosahedronGeometry args={[r, 2]} />
        <meshStandardMaterial map={grass.color} color="#7fb04f" roughness={1} flatShading />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const angle = i * 2.4;
        const ring = 0.35 + (i % 3) * 0.15;
        return (
          <mesh
            key={i}
            position={[
              Math.sin(angle) * r * ring,
              r * (1.42 - ring * 0.4),
              Math.cos(angle) * r * ring - r * 0.1,
            ]}
            castShadow
          >
            <coneGeometry args={[r * 0.14, r * 0.38, 5]} />
            <meshStandardMaterial color={i % 2 ? '#4f8a3c' : '#6fa04a'} roughness={1} flatShading />
          </mesh>
        );
      })}
      <group position={[0, r * 0.6, r * 1.0]}>
        <mesh scale={[1, 0.8, 1]} castShadow>
          <sphereGeometry args={[r * 0.45, 16, 12]} />
          <meshStandardMaterial color="#6b5238" roughness={0.85} />
        </mesh>
        <Eye x={-r * 0.24} y={r * 0.2} z={r * 0.3} size={r * 0.12} />
        <Eye x={r * 0.24} y={r * 0.2} z={r * 0.3} size={r * 0.12} />
        <group ref={jaw} position={[0, -r * 0.12, r * 0.15]}>
          <mesh position={[0, -r * 0.05, r * 0.18]} scale={[1, 0.35, 1]}>
            <sphereGeometry args={[r * 0.32, 12, 8]} />
            <meshStandardMaterial color="#5a4030" roughness={0.9} />
          </mesh>
          {[-1, 0, 1].map((t) => (
            <mesh key={t} position={[t * r * 0.14, r * 0.04, r * 0.4]} rotation={[0, 0, Math.PI]}>
              <coneGeometry args={[r * 0.04, r * 0.12, 4]} />
              <meshStandardMaterial color="#f3ead6" />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
}

/** Long, low charger: shaggy back ridge, a single forward horn, long legs and a tufted tail. */
function RamhornBody({ r, gait, model }: { r: number; gait: Gait; model: ModelParts | null }) {
  // The modelled ramhorn: shaggy coat, mane and tail tuft, a ridged horn, ears and hooves.
  const parts = creatureParts(model, RAMHORN_PARTS);
  if (parts) {
    return (
      <>
        {QUAD_LEGS.map(([side, along, offset]) => (
          <Leg
            key={`${side}:${along}`}
            gait={gait}
            x={side * r * 0.5}
            z={along * r * 1.05}
            length={r * 0.62}
            radius={r * 0.14}
            color="#3e1f17"
            offset={offset}
            geometry={parts.leg}
            roughness={0.8}
          />
        ))}
        <mesh geometry={parts.body} scale={r} castShadow>
          <meshStandardMaterial vertexColors roughness={0.9} />
        </mesh>
        <group position={[0, r * 0.9, r * 1.0]}>
          <mesh geometry={parts.head} scale={r} castShadow>
            <meshStandardMaterial vertexColors roughness={0.7} />
          </mesh>
          <Eye x={-r * 0.3} y={r * 0.15} z={r * 0.4} size={r * 0.1} glow="#ff6a2a" />
          <Eye x={r * 0.3} y={r * 0.15} z={r * 0.4} size={r * 0.1} glow="#ff6a2a" />
        </group>
      </>
    );
  }
  return (
    <>
      {QUAD_LEGS.map(([side, along, offset]) => (
        <Leg
          key={`${side}:${along}`}
          gait={gait}
          x={side * r * 0.5}
          z={along * r * 1.05}
          length={r * 0.62}
          radius={r * 0.14}
          color="#3e1f17"
          offset={offset}
        />
      ))}
      <mesh position={[0, r * 0.85, -r * 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[r * 0.68, r * 1.05, 8, 16]} />
        <meshStandardMaterial color="#7a3b2e" roughness={0.85} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          position={[0, r * 1.5, r * (0.45 - i * 0.28)]}
          rotation={[-0.3, 0, 0]}
          castShadow
        >
          <coneGeometry args={[r * 0.14, r * 0.45, 5]} />
          <meshStandardMaterial color="#4a241c" roughness={1} flatShading />
        </mesh>
      ))}
      <group position={[0, r * 0.9, r * 1.0]}>
        <mesh castShadow>
          <sphereGeometry args={[r * 0.55, 16, 12]} />
          <meshStandardMaterial color="#8f4a38" roughness={0.85} />
        </mesh>
        <mesh position={[0, -r * 0.12, r * 0.42]} scale={[1, 0.75, 1]}>
          <sphereGeometry args={[r * 0.3, 12, 8]} />
          <meshStandardMaterial color="#b0705a" roughness={0.8} />
        </mesh>
        <mesh position={[0, r * 0.08, r * 0.65]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[r * 0.2, r * 1.1, 12]} />
          <meshStandardMaterial color="#f1e6cc" roughness={0.45} />
        </mesh>
        <Eye x={-r * 0.3} y={r * 0.15} z={r * 0.4} size={r * 0.1} glow="#ff6a2a" />
        <Eye x={r * 0.3} y={r * 0.15} z={r * 0.4} size={r * 0.1} glow="#ff6a2a" />
      </group>
      <mesh position={[0, r * 1.05, -r * 1.45]} rotation={[-0.9, 0, 0]}>
        <cylinderGeometry args={[r * 0.05, r * 0.07, r * 0.7, 6]} />
        <meshStandardMaterial color="#4a241c" />
      </mesh>
      <mesh position={[0, r * 0.82, -r * 1.75]}>
        <sphereGeometry args={[r * 0.15, 8, 6]} />
        <meshStandardMaterial color="#2a140f" roughness={1} flatShading />
      </mesh>
    </>
  );
}

/** Swollen, spotted bulb on wriggling feet, with eye stalks and a glowing spout. */
function SpitterBody({ r, gait, model }: { r: number; gait: Gait; model: ModelParts | null }) {
  const feet = useRef<Group>(null);
  // The modelled spitter: raised spots, soft ribs, a thick-lipped spout and curling feet. Its
  // glowing drop and eye stalks stay as they are.
  const parts = creatureParts(model, SPITTER_PARTS);
  useFrame(({ clock }) => {
    feet.current?.children.forEach((foot, i) => {
      foot.rotation.x = Math.sin(clock.elapsedTime * 6 + i * 1.3) * (0.15 + gait.stride * 0.35);
    });
  });
  return (
    <>
      <group ref={feet}>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const angle = (i / 6) * Math.PI * 2;
          return (
            <group
              key={i}
              position={[Math.sin(angle) * r * 0.6, r * 0.35, Math.cos(angle) * r * 0.6]}
              rotation={[0, angle, 0]}
            >
              {parts ? (
                <mesh
                  geometry={parts.foot}
                  scale={r}
                  position={[0, -r * 0.18, r * 0.1]}
                  rotation={[0.5, 0, 0]}
                >
                  <meshStandardMaterial vertexColors roughness={0.7} />
                </mesh>
              ) : (
                <mesh position={[0, -r * 0.18, r * 0.1]} rotation={[0.5, 0, 0]}>
                  <coneGeometry args={[r * 0.12, r * 0.5, 6]} />
                  <meshStandardMaterial color="#4a3266" roughness={0.8} />
                </mesh>
              )}
            </group>
          );
        })}
      </group>
      {parts ? (
        <mesh geometry={parts.body} scale={r} castShadow>
          <meshStandardMaterial vertexColors roughness={0.55} />
        </mesh>
      ) : (
        <>
          <mesh position={[0, r * 1.05, 0]} scale={[1, 1.15, 1]} castShadow>
            <sphereGeometry args={[r, 24, 18]} />
            <meshStandardMaterial color="#6b4a8a" roughness={0.6} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const angle = i * 2.2;
            const height = 0.7 + (i % 3) * 0.35;
            return (
              <mesh
                key={i}
                position={[Math.sin(angle) * r * 0.93, r * height, Math.cos(angle) * r * 0.93]}
              >
                <sphereGeometry args={[r * 0.11, 8, 6]} />
                <meshStandardMaterial color="#b89ad6" roughness={0.5} />
              </mesh>
            );
          })}
          <mesh position={[0, r * 1.95, r * 0.5]} rotation={[0.7, 0, 0]} castShadow>
            <cylinderGeometry args={[r * 0.34, r * 0.22, r * 0.9, 14, 1, true]} />
            <meshStandardMaterial color="#3d2a52" roughness={0.8} side={2} />
          </mesh>
        </>
      )}
      <mesh position={[0, r * 2.2, r * 0.7]}>
        <sphereGeometry args={[r * 0.2, 10, 8]} />
        <meshBasicMaterial color={[0.9, 1.6, 0.4]} toneMapped={false} />
      </mesh>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * r * 0.4, r * 1.6, r * 0.65]}
          rotation={[0.3, 0, side * -0.3]}
        >
          <mesh position={[0, r * 0.2, 0]}>
            <cylinderGeometry args={[r * 0.04, r * 0.05, r * 0.4, 6]} />
            <meshStandardMaterial color="#4a3266" />
          </mesh>
          <Eye x={0} y={r * 0.45} z={0} size={r * 0.14} glow="#b6e02a" />
        </group>
      ))}
    </>
  );
}

/** Plated burrowing grub. Its pale belly shows when it rears and while it lies winded. */
function GravelmawBody({
  r,
  belly,
  model,
}: {
  r: number;
  belly: React.Ref<MeshStandardMaterial>;
  model: ModelParts | null;
}) {
  // The modelled gravelmaw: faceted boulder segments with lichen, a heavy-browed head and curved
  // tusks. Its belly (which glows while it is open) and eyes stay as they are.
  const parts = creatureParts(model, GRAVELMAW_PARTS);
  return (
    <>
      {parts && (
        <>
          <mesh geometry={parts.body} scale={r} castShadow>
            <meshStandardMaterial vertexColors roughness={0.85} />
          </mesh>
          <mesh geometry={parts.head} scale={r} castShadow>
            <meshStandardMaterial vertexColors roughness={0.75} />
          </mesh>
        </>
      )}
      {!parts &&
        [-0.9, -0.3, 0.3, 0.9].map((along, i) => (
          <mesh key={along} position={[0, r * 0.62 - i * 0.04, along * r * 0.75]} castShadow>
            <sphereGeometry args={[r * (0.68 - Math.abs(along) * 0.12), 18, 12]} />
            <meshStandardMaterial color="#6c625a" roughness={0.8} flatShading />
          </mesh>
        ))}
      <mesh position={[0, r * 0.28, r * 0.15]} scale={[0.85, 0.35, 1.25]}>
        <sphereGeometry args={[r * 0.7, 16, 10]} />
        <meshStandardMaterial
          ref={belly}
          color="#e9d9b8"
          emissive="#ffcf7a"
          emissiveIntensity={0}
        />
      </mesh>
      {!parts && (
        <>
          <mesh position={[0, r * 0.62, r * 1.05]} castShadow>
            <sphereGeometry args={[r * 0.5, 16, 12]} />
            <meshStandardMaterial color="#544a42" roughness={0.75} flatShading />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * r * 0.25, r * 0.4, r * 1.48]}
              rotation={[1.2, 0, side * 0.4]}
            >
              <coneGeometry args={[r * 0.1, r * 0.45, 8]} />
              <meshStandardMaterial color="#f3ead6" roughness={0.4} />
            </mesh>
          ))}
        </>
      )}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.24, r * 0.8, r * 1.38]}>
          <sphereGeometry args={[r * 0.07, 8, 6]} />
          <meshStandardMaterial color="#ffe08a" emissive="#ff6a2a" emissiveIntensity={1.4} />
        </mesh>
      ))}
    </>
  );
}

/** Ribbed amber bulb on a twisted stalk. */
function LanternrootBody({ r, model }: { r: number; model: ModelParts | null }) {
  const parts = creatureParts(model, LANTERNROOT_PARTS);
  if (parts) {
    return (
      <>
        <Modelled geometry={parts.stump} r={r} roughness={1} />
        <Modelled geometry={parts.lantern} r={r} roughness={0.4} emissive="#ff8a1a" glow={0.6} />
      </>
    );
  }
  return (
    <>
      <mesh position={[0, r * 0.4, 0]} castShadow>
        <cylinderGeometry args={[r * 0.3, r * 0.55, r * 0.8, 10]} />
        <meshStandardMaterial color="#4a3524" roughness={1} />
      </mesh>
      <mesh position={[0, r * 1.25, 0]} scale={[1, 1.15, 1]} castShadow>
        <sphereGeometry args={[r * 0.75, 12, 16]} />
        <meshStandardMaterial
          color="#e3a03a"
          emissive="#ff8a1a"
          emissiveIntensity={0.6}
          roughness={0.4}
          flatShading
        />
      </mesh>
      <mesh position={[0, r * 2.05, 0]}>
        <coneGeometry args={[r * 0.22, r * 0.5, 8]} />
        <meshStandardMaterial color="#5b3a1e" roughness={0.9} />
      </mesh>
    </>
  );
}

/** A knot of root with a glowing core; a grey stump while withered. */
function KnotBody({ r, model }: { r: number; model: ModelParts | null }) {
  const parts = creatureParts(model, ROOTKNOT_PARTS);
  return (
    <>
      {parts ? (
        <Modelled geometry={parts.knot} r={r} roughness={0.9} />
      ) : (
        <mesh position={[0, r * 0.5, 0]} castShadow>
          <dodecahedronGeometry args={[r * 0.8, 0]} />
          <meshStandardMaterial color="#5b3a1e" roughness={0.9} flatShading />
        </mesh>
      )}
      <mesh position={[0, r * 0.95, 0]}>
        <sphereGeometry args={[r * 0.3, 10, 8]} />
        <meshBasicMaterial color={[2.2, 1.4, 0.4]} toneMapped={false} />
      </mesh>
    </>
  );
}

/** A towering, shaggy elder charger with a bronze bell hung between its horns. */
function BellwetherBody({
  r,
  bell,
  gait,
  model,
}: {
  r: number;
  bell: React.Ref<Group>;
  gait: Gait;
  model: ModelParts | null;
}) {
  // The modelled bellwether: curly wool and a collar, a long face with curled horns, a brass
  // bell with its clapper, and hooves. The bell still swings on its group; the eyes stay.
  const parts = creatureParts(model, BELLWETHER_PARTS);
  if (parts) {
    return (
      <>
        <mesh geometry={parts.body} scale={r} castShadow>
          <meshStandardMaterial vertexColors roughness={1} />
        </mesh>
        <mesh geometry={parts.head} scale={r} castShadow>
          <meshStandardMaterial vertexColors roughness={0.8} />
        </mesh>
        <group ref={bell} position={[0, r * 0.55, r * 1.35]}>
          <mesh geometry={parts.bell} scale={r} castShadow>
            <meshStandardMaterial vertexColors metalness={0.8} roughness={0.35} />
          </mesh>
        </group>
        {QUAD_LEGS.map(([side, along, offset]) => (
          <Leg
            key={`${side}:${along}`}
            gait={gait}
            x={side * r * 0.55}
            z={along * r * 0.95}
            length={r * 0.6}
            radius={r * 0.17}
            color="#3a2a22"
            offset={offset}
            geometry={parts.leg}
            roughness={0.8}
          />
        ))}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * r * 0.24, r * 1.05, r * 1.4]}>
            <sphereGeometry args={[r * 0.07, 8, 6]} />
            <meshStandardMaterial color="#ffe08a" emissive="#ff4a1a" emissiveIntensity={1.6} />
          </mesh>
        ))}
      </>
    );
  }
  return (
    <>
      <mesh position={[0, r * 0.9, -r * 0.15]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[r * 0.75, r * 1.2, 8, 16]} />
        <meshStandardMaterial color="#5a4a3e" roughness={1} flatShading />
      </mesh>
      <mesh position={[0, r * 0.95, r * 0.95]} castShadow>
        <sphereGeometry args={[r * 0.55, 14, 10]} />
        <meshStandardMaterial color="#4a3a30" roughness={0.95} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * r * 0.45, r * 1.35, r * 0.8]}
          rotation={[0.4, 0, side * 1.1]}
          castShadow
        >
          <torusGeometry args={[r * 0.38, r * 0.08, 8, 16, Math.PI * 1.2]} />
          <meshStandardMaterial color="#efe3c4" roughness={0.5} />
        </mesh>
      ))}
      <group ref={bell} position={[0, r * 0.55, r * 1.35]}>
        <mesh castShadow>
          <cylinderGeometry args={[r * 0.12, r * 0.24, r * 0.32, 14, 1, true]} />
          <meshStandardMaterial color="#b0782e" metalness={0.8} roughness={0.35} side={2} />
        </mesh>
      </group>
      {QUAD_LEGS.map(([side, along, offset]) => (
        <Leg
          key={`${side}:${along}`}
          gait={gait}
          x={side * r * 0.55}
          z={along * r * 0.95}
          length={r * 0.6}
          radius={r * 0.17}
          color="#3a2a22"
          offset={offset}
        />
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <mesh
          key={`fur${i}`}
          position={[(i % 2 ? 1 : -1) * r * 0.55, r * 0.75, r * (0.6 - i * 0.2)]}
          rotation={[0, 0, (i % 2 ? -1 : 1) * 0.5]}
          castShadow
        >
          <coneGeometry args={[r * 0.18, r * 0.6, 5]} />
          <meshStandardMaterial color="#6a5848" roughness={1} flatShading />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 0.24, r * 1.05, r * 1.4]}>
          <sphereGeometry args={[r * 0.07, 8, 6]} />
          <meshStandardMaterial color="#ffe08a" emissive="#ff4a1a" emissiveIntensity={1.6} />
        </mesh>
      ))}
    </>
  );
}

/** A heap of soil with a glint of whatever is buried inside. It shrinks as it is dug. */
function MoundBody({ r, glint, model }: { r: number; glint: string; model: ModelParts | null }) {
  const { soil } = gameTextures();
  // The modelled mound: crumbly clodded earth, pebbles at its foot, roots poking out.
  const parts = creatureParts(model, MOUND_PARTS);
  if (parts) {
    return (
      <>
        <mesh geometry={parts.heap} scale={r} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={1} />
        </mesh>
        <mesh position={[r * 0.25, r * 0.55, r * 0.2]}>
          <octahedronGeometry args={[r * 0.16]} />
          <meshBasicMaterial color={glint} toneMapped={false} />
        </mesh>
      </>
    );
  }
  return (
    <>
      <mesh position={[0, 0, 0]} scale={[1, 0.6, 1]} castShadow receiveShadow>
        <sphereGeometry args={[r * 1.15, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial map={soil.color} bumpMap={soil.bump} bumpScale={3} roughness={1} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[Math.sin(i * 1.3) * r * 0.9, r * 0.1, Math.cos(i * 1.3) * r * 0.9]}
        >
          <dodecahedronGeometry args={[r * 0.14, 0]} />
          <meshStandardMaterial color="#8a7a66" roughness={1} flatShading />
        </mesh>
      ))}
      <mesh position={[r * 0.25, r * 0.55, r * 0.2]}>
        <octahedronGeometry args={[r * 0.16]} />
        <meshBasicMaterial color={glint} toneMapped={false} />
      </mesh>
    </>
  );
}

/** An arena pillar: a stone column, cracked once a charge has struck it. */
function PillarBody({ box, cracked }: { box: Box; cracked: boolean }) {
  return (
    <>
      <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[box.w * 0.45, box.w * 0.5, 3.2, 10]} />
        <meshStandardMaterial color="#a8a294" roughness={0.95} />
      </mesh>
      <mesh position={[0, 3.3, 0]} castShadow>
        <boxGeometry args={[box.w * 1.05, 0.25, box.d * 1.05]} />
        <meshStandardMaterial color="#8e887a" roughness={0.95} />
      </mesh>
      {cracked &&
        [0, 1, 2].map((i) => (
          <mesh
            key={i}
            position={[
              Math.sin(i * 2.1) * box.w * 0.46,
              1 + i * 0.6,
              Math.cos(i * 2.1) * box.w * 0.46,
            ]}
            rotation={[0, i * 2.1, i % 2 ? 0.8 : -0.8]}
          >
            <planeGeometry args={[0.08, 0.8]} />
            <meshBasicMaterial color="#2a2420" side={2} />
          </mesh>
        ))}
    </>
  );
}

/** A jam: a great cog wedged crooked in a belt's drive, its frame of iron round it. */
function JamBody({ box }: { box: Box }) {
  const radius = Math.min(Math.max(box.w, box.d) * 0.42, 3.2);
  const across = box.w >= box.d;
  return (
    <group rotation={[0, across ? 0 : Math.PI / 2, 0]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * Math.max(box.w, box.d) * 0.48, 1.4, 0]} castShadow>
          <boxGeometry args={[0.35, 2.8, 0.6]} />
          <meshStandardMaterial color="#3e3a36" roughness={0.6} metalness={0.5} />
        </mesh>
      ))}
      <group position={[0, radius * 0.9, 0]} rotation={[0, 0, 0.35]}>
        <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[radius, radius, 0.45, 18]} />
          <meshStandardMaterial color="#b5843a" roughness={0.45} metalness={0.7} />
        </mesh>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh
            key={i}
            position={[
              Math.cos((i / 10) * Math.PI * 2) * radius,
              Math.sin((i / 10) * Math.PI * 2) * radius,
              0,
            ]}
            rotation={[0, 0, (i / 10) * Math.PI * 2]}
            castShadow
          >
            <boxGeometry args={[0.55, 0.4, 0.45]} />
            <meshStandardMaterial color="#9a6e2e" roughness={0.5} metalness={0.7} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[radius * 0.25, radius * 0.25, 0.6, 10]} />
          <meshStandardMaterial color="#5a4a3a" roughness={0.7} metalness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * A fuse box: a brass cabinet on iron legs, its glass fuses fizzing, thick cables running off to
 * the spark lines it feeds. Break it open and those lines go dark.
 */
function FuseBody({ box }: { box: Box }) {
  const glow = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (glow.current)
      glow.current.opacity = 0.55 + 0.45 * Math.abs(Math.sin(clock.elapsedTime * 9));
  });
  const w = Math.max(box.w, box.d);
  const across = box.w >= box.d;
  return (
    <group rotation={[0, across ? 0 : Math.PI / 2, 0]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * w * 0.35, 0.5, 0]} castShadow>
          <boxGeometry args={[0.3, 1, 0.3]} />
          <meshStandardMaterial color="#3e3a36" roughness={0.6} metalness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 1.9, 0]} castShadow>
        <boxGeometry args={[w * 0.85, 1.9, Math.min(box.w, box.d) * 0.8 + 0.4]} />
        <meshStandardMaterial color="#b08a48" roughness={0.4} metalness={0.75} />
      </mesh>
      {[-0.3, 0, 0.3].map((t) => (
        <group key={t} position={[t * w * 0.8, 1.95, Math.min(box.w, box.d) * 0.4 + 0.22]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 0.12, 10]} />
            <meshStandardMaterial color="#5a4a3a" metalness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <sphereGeometry args={[0.15, 10, 8]} />
            <meshBasicMaterial
              ref={t === 0 ? glow : undefined}
              color="#fff27a"
              transparent
              opacity={0.8}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      {/* A warning stripe and the cables out of its top. */}
      <mesh position={[0, 2.95, 0]}>
        <boxGeometry args={[w * 0.9, 0.18, Math.min(box.w, box.d) * 0.8 + 0.5]} />
        <meshStandardMaterial color="#d8b020" roughness={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * w * 0.3, 3.3, 0]} rotation={[0, 0, side * 0.5]}>
          <cylinderGeometry args={[0.09, 0.09, 0.9, 6]} />
          <meshStandardMaterial color="#c8642a" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/** Buried treasure's tell: a faint star that glints over the mound every few seconds. */
function BuriedSparkle({ r, seed }: { r: number; seed: number }) {
  const star = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!star.current) return;
    // A glint about a third of a second long, every four seconds, each mound in its own time.
    const phase = (clock.elapsedTime + seed * 0.37) % 4;
    const glint = phase < 0.35 ? Math.sin((phase / 0.35) * Math.PI) : 0;
    star.current.visible = glint > 0.01;
    star.current.scale.setScalar(0.2 + glint);
    star.current.rotation.z = clock.elapsedTime * 2;
  });
  return (
    <mesh ref={star} position={[0, r * 0.9, 0]} visible={false}>
      <octahedronGeometry args={[r * 0.3, 0]} />
      <meshBasicMaterial color="#fff8d0" toneMapped={false} transparent opacity={0.9} />
    </mesh>
  );
}

/** The guided morning's fence: white pickets on two rails, opened by itself, never broken. */
function FenceBody({ box }: { box: Box }) {
  const long = box.w >= box.d;
  const length = long ? box.w : box.d;
  const posts = Math.max(2, Math.round(length / 1.6));
  return (
    <>
      {[0.45, 1.05].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <boxGeometry args={[long ? length : 0.14, 0.14, long ? 0.14 : length]} />
          <meshStandardMaterial color="#f2ead8" roughness={0.8} />
        </mesh>
      ))}
      {Array.from({ length: posts }, (_, i) => {
        const along = (i / (posts - 1) - 0.5) * length;
        return (
          <mesh key={i} position={[long ? along : 0, 0.7, long ? 0 : along]} castShadow>
            <boxGeometry args={[0.22, 1.4, 0.22]} />
            <meshStandardMaterial color="#fffaf0" roughness={0.8} />
          </mesh>
        );
      })}
    </>
  );
}

/** A wall of thorny bramble filling a gate's box. */
/** A weak stretch of wall: old brick like the rest, but for a crack running through it. */
function HiddenWallBody({ box }: { box: Box }) {
  const long = box.w >= box.d;
  const length = long ? box.w : box.d;
  return (
    <>
      <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[box.w, 2.5, box.d]} />
        <meshStandardMaterial color="#a8583a" roughness={0.9} />
      </mesh>
      {/* The crack: a dark zig-zag on both faces. */}
      {[-1, 1].map((side) =>
        [0, 1, 2, 3].map((i) => {
          const along = (i / 3 - 0.5) * length * 0.3;
          const y = 0.4 + i * 0.5;
          const off = side * ((long ? box.d : box.w) / 2 + 0.01);
          return (
            <mesh
              key={`${side}:${i}`}
              position={[long ? along : off, y, long ? off : along]}
              rotation={[0, long ? 0 : Math.PI / 2, i % 2 ? 0.7 : -0.7]}
            >
              <planeGeometry args={[0.08, 0.6]} />
              <meshBasicMaterial color="#2a1d14" side={2} />
            </mesh>
          );
        }),
      )}
    </>
  );
}

function GateBody({ box }: { box: Box }) {
  const stems = Math.max(3, Math.round(Math.max(box.w, box.d) * 1.6));
  const long = box.w >= box.d;
  return (
    <>
      {Array.from({ length: stems }, (_, i) => {
        const t = (i + 0.5) / stems - 0.5;
        const along = t * (long ? box.w : box.d);
        const tilt = Math.sin(i * 2.3) * 0.5;
        return (
          <mesh
            key={i}
            position={[long ? along : 0, 1, long ? 0 : along]}
            rotation={
              long ? [tilt, 0, Math.cos(i * 1.7) * 0.4] : [Math.cos(i * 1.7) * 0.4, 0, tilt]
            }
            castShadow
          >
            <torusGeometry args={[0.8, 0.12, 6, 14]} />
            <meshStandardMaterial color={i % 2 ? '#4a3a22' : '#5a6a2a'} roughness={0.9} />
          </mesh>
        );
      })}
      {Array.from({ length: stems * 2 }, (_, i) => {
        const t = ((i * 0.618) % 1) - 0.5;
        const along = t * (long ? box.w : box.d);
        const y = 0.4 + ((i * 0.37) % 1) * 1.5;
        return (
          <mesh
            key={`thorn${i}`}
            position={[
              long ? along : i % 2 ? 0.25 : -0.25,
              y,
              long ? (i % 2 ? 0.25 : -0.25) : along,
            ]}
            rotation={[i % 2 ? 1.2 : -1.2, 0, 0]}
          >
            <coneGeometry args={[0.05, 0.3, 4]} />
            <meshStandardMaterial color="#d9cfa8" />
          </mesh>
        );
      })}
    </>
  );
}

/**
 * A crystal gate: a wall of faceted crystal grown across an old doorway of the Academy,
 * glowing from inside, set in a frame of carved stone with a keystone over the top.
 */
function CrystalGateBody({ box }: { box: Box }) {
  const long = box.w >= box.d;
  const span = long ? box.w : box.d;
  const count = Math.max(4, Math.round(span * 1.4));
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count - 0.5;
        const along = t * span;
        const height = 1.4 + ((i * 0.618) % 1) * 1.6;
        const lean = Math.sin(i * 2.7) * 0.25;
        return (
          <mesh
            key={i}
            position={[
              long ? along : Math.sin(i) * 0.2,
              height / 2,
              long ? Math.sin(i) * 0.2 : along,
            ]}
            rotation={long ? [lean, i, 0] : [0, i, lean]}
            castShadow
          >
            <coneGeometry args={[0.32 + ((i * 0.37) % 1) * 0.2, height, 6]} />
            <meshPhysicalMaterial
              color={i % 3 ? '#a8e8ff' : '#d0b0ff'}
              emissive={i % 3 ? '#3ab8ff' : '#8a5aff'}
              emissiveIntensity={0.7}
              transparent
              opacity={0.82}
              roughness={0.05}
              clearcoat={1}
              flatShading
            />
          </mesh>
        );
      })}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[long ? side * (span / 2 + 0.3) : 0, 1.6, long ? 0 : side * (span / 2 + 0.3)]}
          castShadow
        >
          <boxGeometry args={[0.6, 3.2, 0.6]} />
          <meshStandardMaterial color="#d8ccb4" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 3.35, 0]} castShadow>
        <boxGeometry args={long ? [span + 1.2, 0.4, 0.7] : [0.7, 0.4, span + 1.2]} />
        <meshStandardMaterial color="#cfc2a8" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.6, 0]}>
        <octahedronGeometry args={[0.3]} />
        <meshBasicMaterial color={[2.2, 1.6, 0.6]} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 1.6, 0]} color="#7acaff" intensity={4} distance={6} decay={1.8} />
    </>
  );
}

/**
 * The Duskprowler (D2): a lean, low-slung hunter in slate-dark fur with a ridge of bristles down
 * its back, long legs, a long tail, pointed ears and amber eyes that glow; its jaw drops as it
 * winds up.
 */
function ProwlerBody({ r, gait, jaw }: { r: number; gait: Gait; jaw: React.Ref<Group> }) {
  return (
    <>
      {[-0.5, 0.5].flatMap((along, i) =>
        [-1, 1].map((side) => (
          <Leg
            key={`${along}:${side}`}
            gait={gait}
            x={side * r * 0.3}
            z={along * r}
            length={r * 0.62}
            radius={r * 0.12}
            color="#34343f"
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
          />
        )),
      )}
      <mesh position={[0, r * 0.9, 0]} scale={[r * 0.38, r * 0.36, r * 0.95]} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color="#3e3e4c" roughness={0.95} />
      </mesh>
      {[-0.5, -0.2, 0.1, 0.4].map((along) => (
        <mesh key={along} position={[0, r * 1.25, along * r]} rotation={[-0.3, 0, 0]}>
          <coneGeometry args={[r * 0.07, r * 0.28, 5]} />
          <meshStandardMaterial color="#1c1c24" roughness={1} />
        </mesh>
      ))}
      <group position={[0, r * 1.05, r * 0.95]}>
        <mesh scale={[r * 0.3, r * 0.27, r * 0.38]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#3e3e4c" roughness={0.95} />
        </mesh>
        <mesh position={[0, -r * 0.05, r * 0.36]} scale={[r * 0.17, r * 0.12, r * 0.22]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color="#4c4c5a" roughness={0.9} />
        </mesh>
        <group ref={jaw} position={[0, -r * 0.14, r * 0.2]}>
          <mesh position={[0, -r * 0.03, r * 0.18]} scale={[r * 0.14, r * 0.05, r * 0.2]}>
            <sphereGeometry args={[1, 10, 6]} />
            <meshStandardMaterial color="#2a2a34" roughness={0.9} />
          </mesh>
        </group>
        <Eye x={-r * 0.14} y={r * 0.08} z={r * 0.3} size={r * 0.07} glow="#ffb03a" />
        <Eye x={r * 0.14} y={r * 0.08} z={r * 0.3} size={r * 0.07} glow="#ffb03a" />
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * r * 0.16, r * 0.3, -r * 0.05]}
            rotation={[0, 0, side * -0.25]}
          >
            <coneGeometry args={[r * 0.08, r * 0.26, 4]} />
            <meshStandardMaterial color="#2a2a34" roughness={1} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, r * 0.95, -r * 1.35]} rotation={[-1.1, 0, 0]}>
        <cylinderGeometry args={[r * 0.04, r * 0.09, r * 1, 6]} />
        <meshStandardMaterial color="#2a2a34" roughness={1} />
      </mesh>
    </>
  );
}

/**
 * The Lugbeetle (D2): a broad, low beetle with a deep teal shell worn flat on top like a cart bed,
 * a woven strap across it, six sturdy legs, a blunt head with stubby mandibles and two short
 * feelers.
 */
function LugbeetleBody({ r, gait }: { r: number; gait: Gait }) {
  return (
    <>
      {[-0.55, 0, 0.55].flatMap((along, i) =>
        [-1, 1].map((side) => (
          <Leg
            key={`${along}:${side}`}
            gait={gait}
            x={side * r * 0.62}
            z={along * r}
            length={r * 0.5}
            radius={r * 0.08}
            color="#1e2a28"
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
            splayed
          />
        )),
      )}
      <mesh position={[0, r * 0.62, 0]} scale={[r * 0.78, r * 0.38, r * 0.98]} castShadow>
        <sphereGeometry args={[1, 18, 12]} />
        <meshStandardMaterial color="#2f6a66" roughness={0.35} metalness={0.2} />
      </mesh>
      {/* The flat top it carries loads on: an oval bed set into the shell. */}
      <mesh position={[0, r * 0.88, -r * 0.03]} scale={[r * 0.58, r * 0.05, r * 0.78]}>
        <cylinderGeometry args={[1, 1, 1, 20]} />
        <meshStandardMaterial color="#3e807a" roughness={0.5} />
      </mesh>
      <mesh position={[0, r * 0.62, 0]} scale={[r * 0.79, r * 0.39, r * 0.04]}>
        <sphereGeometry args={[1, 16, 6]} />
        <meshStandardMaterial color="#1a3a38" roughness={0.6} />
      </mesh>
      {[-0.3, 0.3].map((z) => (
        <mesh key={z} position={[0, r * 0.9, z * r]} scale={[r * 1.12, r * 0.05, r * 0.12]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#b08a4e" roughness={0.95} />
        </mesh>
      ))}
      <group position={[0, r * 0.55, r * 0.95]}>
        <mesh scale={[r * 0.38, r * 0.26, r * 0.3]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#1e2a28" roughness={0.5} />
        </mesh>
        <Eye x={-r * 0.2} y={r * 0.08} z={r * 0.2} size={r * 0.07} />
        <Eye x={r * 0.2} y={r * 0.08} z={r * 0.2} size={r * 0.07} />
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * r * 0.12, -r * 0.06, r * 0.32]}
            rotation={[Math.PI / 2, 0, side * 0.5]}
          >
            <coneGeometry args={[r * 0.05, r * 0.2, 6]} />
            <meshStandardMaterial color="#4a3a2a" roughness={0.6} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh
            key={`f${side}`}
            position={[side * r * 0.16, r * 0.25, r * 0.3]}
            rotation={[0.9, 0, side * -0.5]}
          >
            <cylinderGeometry args={[r * 0.015, r * 0.015, r * 0.45, 4]} />
            <meshStandardMaterial color="#1e2a28" />
          </mesh>
        ))}
      </group>
    </>
  );
}

/**
 * The Glowbumble (D2): a round, fuzzy pollinator, honey-gold with soft brown bands and a tail that
 * glows like a Glowcap, on a blur of four small wings, with a bob as it hums.
 */
function BumbleBody({ r }: { r: number }) {
  const body = useRef<Group>(null);
  const wings = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (body.current) body.current.position.y = Math.sin(t * 3) * r * 0.12;
    if (wings.current)
      wings.current.children.forEach((wing, i) => {
        wing.rotation.z = (i % 2 === 0 ? 1 : -1) * (0.3 + Math.sin(t * 40) * 0.35);
      });
  });
  return (
    <group ref={body}>
      <mesh position={[0, r * 0.7, 0]} scale={[r * 0.6, r * 0.55, r * 0.72]} castShadow>
        <sphereGeometry args={[1, 18, 14]} />
        <meshStandardMaterial color="#e8b43a" roughness={1} />
      </mesh>
      {[-0.15, 0.2].map((z) => (
        <mesh key={z} position={[0, r * 0.7, z * r]} scale={[r * 0.61, r * 0.56, r * 0.12]}>
          <sphereGeometry args={[1, 16, 8]} />
          <meshStandardMaterial color="#5a3a22" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, r * 0.65, -r * 0.6]}>
        <sphereGeometry args={[r * 0.3, 14, 10]} />
        <meshStandardMaterial color="#d8ff9a" emissive="#b8f070" emissiveIntensity={1.2} />
      </mesh>
      <group position={[0, r * 0.78, r * 0.62]}>
        <mesh scale={[r * 0.34, r * 0.32, r * 0.28]}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#5a3a22" roughness={1} />
        </mesh>
        <Eye x={-r * 0.15} y={r * 0.06} z={r * 0.2} size={r * 0.09} />
        <Eye x={r * 0.15} y={r * 0.06} z={r * 0.2} size={r * 0.09} />
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * r * 0.12, r * 0.38, r * 0.12]}
            rotation={[0.5, 0, side * -0.4]}
          >
            <cylinderGeometry args={[r * 0.015, r * 0.015, r * 0.35, 4]} />
            <meshStandardMaterial color="#3a2a1a" />
          </mesh>
        ))}
      </group>
      <group ref={wings} position={[0, r * 1.15, r * 0.05]}>
        {[-1, 1].flatMap((side) =>
          [0.15, -0.2].map((z) => (
            <mesh
              key={`${side}${z}`}
              position={[side * r * 0.35, 0, z * r]}
              scale={[r * 0.45, r * 0.03, r * 0.22]}
            >
              <sphereGeometry args={[1, 10, 6]} />
              <meshStandardMaterial color="#eef8ff" transparent opacity={0.55} roughness={0.2} />
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}

/**
 * The Mossgrazer (D2): a big, mild, long-legged grazer with a shaggy russet coat, a back grown
 * over with moss and little ferns, a broad pale muzzle and two short, curling horns. Its head
 * dips to the grass while it grazes.
 */
/**
 * The Icebuck (C6): a great frost-white stag, shaggy at the neck, with antlers of clear ice that
 * catch the light, and breath that hangs in front of it.
 */
function IcebuckBody({ r, gait }: { r: number; gait: Gait }) {
  const breath = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!breath.current) return;
    const t = (clock.elapsedTime * 0.6) % 1;
    breath.current.scale.setScalar(r * (0.12 + t * 0.25));
    (breath.current.material as MeshStandardMaterial).opacity = 0.35 * (1 - t);
  });
  const tines: [number, number, number][] = [
    [0.2, 0.55, 0.1],
    [0.35, 0.85, -0.05],
    [0.5, 1.1, 0.12],
    [0.28, 1.15, -0.2],
  ];
  return (
    <>
      {[-0.55, 0.55].flatMap((along, i) =>
        [-1, 1].map((side) => (
          <Leg
            key={`${along}:${side}`}
            gait={gait}
            x={side * r * 0.36}
            z={along * r}
            length={r * 0.8}
            radius={r * 0.1}
            color="#6a6a74"
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
          />
        )),
      )}
      <mesh position={[0, r * 1.15, 0]} scale={[r * 0.55, r * 0.52, r * 1.05]} castShadow>
        <sphereGeometry args={[1, 18, 14]} />
        <meshStandardMaterial color="#e8eef4" roughness={1} />
      </mesh>
      {/* The shaggy ruff at its neck. */}
      <mesh position={[0, r * 1.25, r * 0.75]} scale={[r * 0.5, r * 0.55, r * 0.4]} castShadow>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#d4dce6" roughness={1} flatShading />
      </mesh>
      <group position={[0, r * 1.55, r * 1.05]}>
        <mesh position={[0, 0, r * 0.25]} scale={[r * 0.26, r * 0.28, r * 0.5]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#f0f4f8" roughness={0.9} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={`eye${side}`} position={[side * r * 0.17, r * 0.08, r * 0.45]}>
            <sphereGeometry args={[r * 0.055, 8, 6]} />
            <meshStandardMaterial color="#cfefff" emissive="#4ab0ff" emissiveIntensity={1.4} />
          </mesh>
        ))}
        {/* Antlers of clear ice. */}
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * r * 0.15, r * 0.2, r * 0.05]}
            rotation={[0, 0, -side * 0.5]}
          >
            <mesh position={[0, r * 0.6, 0]}>
              <cylinderGeometry args={[r * 0.04, r * 0.07, r * 1.2, 6]} />
              <meshStandardMaterial
                color="#cdeeff"
                emissive="#5ab8f0"
                emissiveIntensity={0.35}
                transparent
                opacity={0.85}
                roughness={0.1}
              />
            </mesh>
            {tines.map(([x, y, z], i) => (
              <mesh
                key={i}
                position={[side * x * r * 0.4, y * r, z * r]}
                rotation={[z, 0, -side * 0.8]}
              >
                <coneGeometry args={[r * 0.04, r * 0.4, 5]} />
                <meshStandardMaterial
                  color="#e0f6ff"
                  emissive="#5ab8f0"
                  emissiveIntensity={0.35}
                  transparent
                  opacity={0.85}
                  roughness={0.1}
                />
              </mesh>
            ))}
          </group>
        ))}
        <mesh ref={breath} position={[0, -r * 0.05, r * 0.95]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
}

/**
 * The Gargoyle (C6): a hunched stone grotesque off the roof's gutters, wings folded, horns back,
 * a jaw that hangs open. It sits as still as the masonry until someone comes close.
 */
function GargoyleBody({ r, gait }: { r: number; gait: Gait }) {
  const stone = '#8a8478';
  const dark = '#5e5a52';
  return (
    <>
      {[-1, 1].flatMap((side) =>
        [-0.35, 0.35].map((along, i) => (
          <Leg
            key={`${side}:${along}`}
            gait={gait}
            x={side * r * 0.42}
            z={along * r}
            length={r * 0.45}
            radius={r * 0.14}
            color={dark}
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
          />
        )),
      )}
      {/* The hunched body, leaning forward. */}
      <mesh
        position={[0, r * 0.85, 0]}
        rotation={[0.45, 0, 0]}
        scale={[r * 0.6, r * 0.65, r * 0.55]}
        castShadow
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={stone} roughness={1} flatShading />
      </mesh>
      {/* Folded wings, standing up behind the shoulders. */}
      {[-1, 1].map((side) => (
        <mesh
          key={`wing${side}`}
          position={[side * r * 0.45, r * 1.25, -r * 0.35]}
          rotation={[-0.3, side * 0.35, side * 0.25]}
          castShadow
        >
          <coneGeometry args={[r * 0.38, r * 1.1, 4]} />
          <meshStandardMaterial color={dark} roughness={1} flatShading />
        </mesh>
      ))}
      <group position={[0, r * 1.3, r * 0.5]}>
        <mesh scale={[r * 0.36, r * 0.32, r * 0.38]} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={stone} roughness={1} flatShading />
        </mesh>
        {/* The open jaw, and the eyes deep in the stone. */}
        <mesh
          position={[0, -r * 0.22, r * 0.22]}
          rotation={[0.5, 0, 0]}
          scale={[r * 0.26, r * 0.08, r * 0.24]}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={dark} roughness={1} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={`eye${side}`} position={[side * r * 0.14, r * 0.06, r * 0.32]}>
            <sphereGeometry args={[r * 0.05, 8, 6]} />
            <meshStandardMaterial color="#ffd27a" emissive="#ff9a2a" emissiveIntensity={1.2} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh
            key={`horn${side}`}
            position={[side * r * 0.2, r * 0.3, -r * 0.05]}
            rotation={[-0.8, 0, side * 0.4]}
          >
            <coneGeometry args={[r * 0.07, r * 0.4, 5]} />
            <meshStandardMaterial color={dark} roughness={0.9} flatShading />
          </mesh>
        ))}
      </group>
    </>
  );
}

function GrazerBody({ r, gait }: { r: number; gait: Gait }) {
  const head = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!head.current) return;
    // Head down to graze when standing; up and alert on the move.
    const grazing = gait.stride < 0.2 ? 0.55 + Math.sin(clock.elapsedTime * 1.3) * 0.08 : 0;
    head.current.rotation.x += (grazing - head.current.rotation.x) * 0.08;
  });
  return (
    <>
      {[-0.5, 0.5].flatMap((along, i) =>
        [-1, 1].map((side) => (
          <Leg
            key={`${along}:${side}`}
            gait={gait}
            x={side * r * 0.38}
            z={along * r}
            length={r * 0.75}
            radius={r * 0.09}
            color="#4a3428"
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
          />
        )),
      )}
      <mesh position={[0, r * 1.05, 0]} scale={[r * 0.55, r * 0.5, r * 0.95]} castShadow>
        <sphereGeometry args={[1, 18, 14]} />
        <meshStandardMaterial color="#8a5a3a" roughness={1} />
      </mesh>
      {/* Moss grown over its back in clumps of different greens. */}
      {(
        [
          [0, 1.38, -0.1, 0.42, '#5f8a3e'],
          [-0.22, 1.3, 0.35, 0.28, '#6f9a44'],
          [0.24, 1.32, 0.2, 0.26, '#4f7a36'],
          [0.18, 1.3, -0.5, 0.3, '#6f9a44'],
          [-0.2, 1.32, -0.45, 0.27, '#557f3a'],
          [0.02, 1.28, 0.6, 0.22, '#7aa84a'],
        ] as const
      ).map(([x, y, z, size, color], i) => (
        <mesh
          key={i}
          position={[x * r, y * r, z * r]}
          scale={[size * r, size * r * 0.55, size * r]}
        >
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={color} roughness={1} flatShading />
        </mesh>
      ))}
      {[-0.4, 0, 0.35].map((along, i) => (
        <mesh
          key={along}
          position={[(i - 1) * r * 0.12, r * 1.55, along * r]}
          rotation={[0.2 * (i - 1), 0, 0.3 * (1 - i)]}
        >
          <coneGeometry args={[r * 0.1, r * 0.42, 5]} />
          <meshStandardMaterial color="#8ab854" roughness={0.9} />
        </mesh>
      ))}
      <group ref={head} position={[0, r * 1.2, r * 0.9]}>
        <mesh position={[0, 0, r * 0.25]} scale={[r * 0.3, r * 0.3, r * 0.45]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#8a5a3a" roughness={1} />
        </mesh>
        <mesh position={[0, -r * 0.08, r * 0.62]} scale={[r * 0.24, r * 0.2, r * 0.2]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color="#e0cdb0" roughness={0.9} />
        </mesh>
        <Eye x={-r * 0.2} y={r * 0.1} z={r * 0.45} size={r * 0.06} />
        <Eye x={r * 0.2} y={r * 0.1} z={r * 0.45} size={r * 0.06} />
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * r * 0.2, r * 0.3, r * 0.2]}
            rotation={[-0.6, 0, side * -0.7]}
          >
            <torusGeometry args={[r * 0.1, r * 0.035, 6, 10, Math.PI * 1.2]} />
            <meshStandardMaterial color="#d8c8a0" roughness={0.6} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh
            key={`ear${side}`}
            position={[side * r * 0.32, r * 0.15, r * 0.12]}
            rotation={[0, 0, side * -1.1]}
            scale={[r * 0.07, r * 0.16, r * 0.04]}
          >
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial color="#6a4430" roughness={1} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, r * 1.1, -r * 0.95]} rotation={[0.5, 0, 0]}>
        <cylinderGeometry args={[r * 0.04, r * 0.08, r * 0.5, 6]} />
        <meshStandardMaterial color="#6a4430" roughness={1} />
      </mesh>
    </>
  );
}

/**
 * The Snatchwhisker (D2): a quick, long-tailed scavenger, grey-brown with a pale belly, round
 * ears, a dark bandit's mask over bright eyes, and long whiskers.
 */
function SnatcherBody({ r, gait }: { r: number; gait: Gait }) {
  const tail = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (tail.current) tail.current.rotation.y = Math.sin(clock.elapsedTime * 3 + gait.phase) * 0.35;
  });
  return (
    <>
      {[-0.45, 0.45].flatMap((along, i) =>
        [-1, 1].map((side) => (
          <Leg
            key={`${along}:${side}`}
            gait={gait}
            x={side * r * 0.42}
            z={along * r}
            length={r * 0.42}
            radius={r * 0.1}
            color="#5a4a3e"
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
          />
        )),
      )}
      <mesh position={[0, r * 0.75, 0]} scale={[r * 0.62, r * 0.5, r * 0.95]} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color="#8a7a6a" roughness={0.9} />
      </mesh>
      <mesh position={[0, r * 0.55, r * 0.1]} scale={[r * 0.48, r * 0.3, r * 0.75]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color="#e8dcc8" roughness={0.95} />
      </mesh>
      <group position={[0, r * 0.95, r * 0.95]}>
        <mesh scale={[r * 0.42, r * 0.36, r * 0.5]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#8a7a6a" roughness={0.9} />
        </mesh>
        <mesh position={[0, r * 0.06, r * 0.2]} scale={[r * 0.4, r * 0.12, r * 0.3]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color="#2a2420" roughness={0.8} />
        </mesh>
        <Eye x={-r * 0.16} y={r * 0.08} z={r * 0.36} size={r * 0.08} glow="#ffd84a" />
        <Eye x={r * 0.16} y={r * 0.08} z={r * 0.36} size={r * 0.08} glow="#ffd84a" />
        <mesh position={[0, -r * 0.04, r * 0.5]}>
          <sphereGeometry args={[r * 0.07, 8, 6]} />
          <meshStandardMaterial color="#d87a8a" roughness={0.6} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * r * 0.26, r * 0.34, -r * 0.05]}
            rotation={[0, 0, side * -0.3]}
          >
            <cylinderGeometry args={[r * 0.17, r * 0.17, r * 0.05, 14]} />
            <meshStandardMaterial color="#c89a8a" roughness={0.8} />
          </mesh>
        ))}
        {[-1, 1].flatMap((side) =>
          [-0.05, 0.05].map((tilt) => (
            <mesh
              key={`${side}${tilt}`}
              position={[side * r * 0.25, -r * 0.02, r * 0.45]}
              rotation={[0, side * 0.3, Math.PI / 2 + tilt * 4]}
            >
              <cylinderGeometry args={[r * 0.006, r * 0.006, r * 0.5, 3]} />
              <meshBasicMaterial color="#f4ecd8" />
            </mesh>
          )),
        )}
      </group>
      <group ref={tail} position={[0, r * 0.7, -r * 0.9]}>
        <mesh position={[0, r * 0.1, -r * 0.6]} rotation={[-1.2, 0, 0]}>
          <cylinderGeometry args={[r * 0.05, r * 0.11, r * 1.3, 8]} />
          <meshStandardMaterial color="#6a5a4a" roughness={0.9} />
        </mesh>
      </group>
    </>
  );
}

/** Cave vermin: a low, glossy carapace on six quick legs, with eyes that shine in the dark. */
function SkitterBody({
  r,
  gait,
  jaw,
  model,
}: {
  r: number;
  gait: Gait;
  jaw: React.Ref<Group>;
  model: ModelParts | null;
}) {
  // The modelled skitter (art/scripts/creatures.py): plated shell, feelers and hooked jaws, built
  // at a radius of 1 in the same frames as the shapes below, which it replaces part for part.
  const parts = creatureParts(model, SKITTER_PARTS);
  if (parts) {
    return (
      <>
        {[-0.6, 0, 0.6].flatMap((along, i) =>
          [-1, 1].map((side) => (
            <Leg
              key={`${along}:${side}`}
              gait={gait}
              x={side * r * 0.75}
              z={along * r}
              length={r * 0.55}
              radius={r * 0.09}
              color="#2a2030"
              offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
              geometry={parts.leg}
              splayed
            />
          )),
        )}
        <mesh geometry={parts.shell} scale={r} castShadow>
          <meshStandardMaterial vertexColors roughness={0.32} metalness={0.3} />
        </mesh>
        <group position={[0, r * 0.55, r * 0.95]}>
          <mesh geometry={parts.head} scale={r} castShadow>
            <meshStandardMaterial vertexColors roughness={0.4} metalness={0.2} />
          </mesh>
          <Eye x={-r * 0.2} y={r * 0.16} z={r * 0.28} size={r * 0.13} glow="#c8ff5a" />
          <Eye x={r * 0.2} y={r * 0.16} z={r * 0.28} size={r * 0.13} glow="#c8ff5a" />
          <group ref={jaw} position={[0, -r * 0.1, r * 0.3]}>
            <mesh geometry={parts.jaws} scale={r}>
              <meshStandardMaterial vertexColors roughness={0.4} />
            </mesh>
          </group>
        </group>
      </>
    );
  }
  return (
    <>
      {[-0.6, 0, 0.6].flatMap((along, i) =>
        [-1, 1].map((side) => (
          <Leg
            key={`${along}:${side}`}
            gait={gait}
            x={side * r * 0.75}
            z={along * r}
            length={r * 0.55}
            radius={r * 0.09}
            color="#2a2030"
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
          />
        )),
      )}
      <mesh position={[0, r * 0.6, -r * 0.1]} scale={[1, 0.5, 1.3]} castShadow>
        <sphereGeometry args={[r * 0.85, 18, 12]} />
        <meshStandardMaterial color="#3d2f4a" roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh position={[0, r * 0.78, -r * 0.2]} scale={[0.7, 0.3, 1]}>
        <sphereGeometry args={[r * 0.8, 14, 10]} />
        <meshStandardMaterial color="#5a4470" roughness={0.3} metalness={0.3} />
      </mesh>
      <group position={[0, r * 0.55, r * 0.95]}>
        <mesh castShadow>
          <sphereGeometry args={[r * 0.42, 14, 10]} />
          <meshStandardMaterial color="#2f2438" roughness={0.5} />
        </mesh>
        <Eye x={-r * 0.2} y={r * 0.16} z={r * 0.28} size={r * 0.13} glow="#c8ff5a" />
        <Eye x={r * 0.2} y={r * 0.16} z={r * 0.28} size={r * 0.13} glow="#c8ff5a" />
        <group ref={jaw} position={[0, -r * 0.1, r * 0.3]}>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * r * 0.16, 0, r * 0.14]}
              rotation={[1.5, 0, side * 0.5]}
            >
              <coneGeometry args={[r * 0.07, r * 0.4, 6]} />
              <meshStandardMaterial color="#e8dcc0" roughness={0.4} />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
}

/**
 * The Snuffer: a huge, pale, eyeless cave-dweller with a frill of gills and a mouth far
 * too wide. Its belly shows while it lies winded.
 */
function SnufferBody({
  r,
  gait,
  belly,
  model,
}: {
  r: number;
  gait: Gait;
  belly: React.Ref<MeshStandardMaterial>;
  model: ModelParts | null;
}) {
  const parts = creatureParts(model, SNUFFER_PARTS);
  const feelers = [-1, 1].flatMap((side) =>
    [0, 1, 2].map((i) => (
      <mesh
        key={`${side}:${i}`}
        position={[side * r * (0.62 + i * 0.07), r * (0.18 + i * 0.16), -r * 0.12]}
        rotation={[0, 0, -side * (1.1 - i * 0.3)]}
      >
        <coneGeometry args={[r * 0.07, r * 0.5, 6]} />
        <meshStandardMaterial
          color="#f09ab0"
          emissive="#ff5a8a"
          emissiveIntensity={0.5}
          roughness={0.5}
        />
      </mesh>
    )),
  );
  const bellyGlow = (
    <mesh position={[0, r * 0.26, -r * 0.25]} scale={[0.72, 0.28, 1.35]}>
      <sphereGeometry args={[r * 0.7, 16, 10]} />
      <meshStandardMaterial ref={belly} color="#f6e4e2" emissive="#ff9a7a" emissiveIntensity={0} />
    </mesh>
  );
  if (parts) {
    // The modelled snuffer: one velvety body and head; its glowing feelers and belly stay.
    return (
      <>
        {QUAD_LEGS.map(([side, along, offset]) => (
          <Leg
            key={`${side}:${along}`}
            gait={gait}
            x={side * r * 0.62}
            z={along * r * 0.9}
            length={r * 0.38}
            radius={r * 0.14}
            color="#cfc2cc"
            offset={offset}
            geometry={parts.leg}
            roughness={0.8}
          />
        ))}
        <Modelled geometry={parts.body} r={r} roughness={0.7} />
        {bellyGlow}
        <group position={[0, r * 0.58, r * 0.85]}>{feelers}</group>
      </>
    );
  }
  return (
    <>
      {QUAD_LEGS.map(([side, along, offset]) => (
        <Leg
          key={`${side}:${along}`}
          gait={gait}
          x={side * r * 0.62}
          z={along * r * 0.9}
          length={r * 0.38}
          radius={r * 0.14}
          color="#cfc2cc"
          offset={offset}
        />
      ))}
      {[-1.1, -0.5, 0.1].map((along, i) => (
        <mesh key={along} position={[0, r * 0.55, along * r * 0.8]} castShadow>
          <sphereGeometry args={[r * (0.5 + i * 0.1), 20, 14]} />
          <meshStandardMaterial color="#ded3dc" roughness={0.45} />
        </mesh>
      ))}
      <mesh position={[0, r * 0.4, -r * 1.5]} rotation={[-1.35, 0, 0]} castShadow>
        <coneGeometry args={[r * 0.3, r * 1.1, 10]} />
        <meshStandardMaterial color="#d2c5cf" roughness={0.5} />
      </mesh>
      <mesh position={[0, r * 0.22, -r * 0.2]} scale={[0.85, 0.3, 1.5]}>
        <sphereGeometry args={[r * 0.7, 16, 10]} />
        <meshStandardMaterial
          ref={belly}
          color="#f6e4e2"
          emissive="#ff9a7a"
          emissiveIntensity={0}
        />
      </mesh>
      <group position={[0, r * 0.58, r * 0.85]}>
        <mesh scale={[1.25, 0.8, 1]} castShadow>
          <sphereGeometry args={[r * 0.6, 20, 14]} />
          <meshStandardMaterial color="#e6dbe2" roughness={0.4} />
        </mesh>
        <mesh position={[0, -r * 0.16, r * 0.3]} scale={[1.2, 0.22, 0.8]}>
          <sphereGeometry args={[r * 0.5, 16, 8]} />
          <meshStandardMaterial color="#5a2636" roughness={0.6} />
        </mesh>
        {[-2, -1, 0, 1, 2].map((t) => (
          <mesh key={t} position={[t * r * 0.2, -r * 0.08, r * 0.58]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[r * 0.05, r * 0.16, 5]} />
            <meshStandardMaterial color="#fff6e6" roughness={0.3} />
          </mesh>
        ))}
        {[-1, 1].flatMap((side) =>
          [0, 1, 2].map((i) => (
            <mesh
              key={`${side}:${i}`}
              position={[side * r * (0.62 + i * 0.07), r * (0.18 + i * 0.16), -r * 0.12]}
              rotation={[0, 0, -side * (1.1 - i * 0.3)]}
            >
              <coneGeometry args={[r * 0.07, r * 0.5, 6]} />
              <meshStandardMaterial
                color="#f09ab0"
                emissive="#ff5a8a"
                emissiveIntensity={0.5}
                roughness={0.5}
              />
            </mesh>
          )),
        )}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * r * 0.16, r * 0.12, r * 0.55]}>
            <sphereGeometry args={[r * 0.04, 6, 6]} />
            <meshBasicMaterial color="#3a2030" />
          </mesh>
        ))}
      </group>
    </>
  );
}

// ---- The eight beasts with rules of their own (see enemies/beasts.ts) ----

function MothBody({
  r,
  wings,
  model,
}: {
  r: number;
  wings: React.Ref<Group>;
  model: ModelParts | null;
}) {
  const parts = creatureParts(model, MOTH_PARTS);
  if (parts) {
    return (
      <>
        <Modelled geometry={parts.body} r={r} roughness={0.9} />
        <ModelledWings geometry={parts.wing} r={r} wings={wings} />
        <Eye x={-r * 0.14} y={r * 0.12} z={r * 0.6} size={r * 0.12} glow="#ff7a3a" />
        <Eye x={r * 0.14} y={r * 0.12} z={r * 0.6} size={r * 0.12} glow="#ff7a3a" />
      </>
    );
  }
  return (
    <>
      <mesh position={[0, 0, 0]} scale={[0.5, 0.5, 1.3]} castShadow>
        <sphereGeometry args={[r * 0.5, 14, 10]} />
        <meshStandardMaterial color="#d8c08a" roughness={0.9} />
      </mesh>
      <group ref={wings}>
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            name={side < 0 ? 'left' : 'right'}
            position={[side * r * 0.75, 0, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[r * 0.75, 12]} />
            <meshStandardMaterial color="#cdb47e" roughness={0.95} side={DoubleSide} />
          </mesh>
        ))}
      </group>
      <Eye x={-r * 0.14} y={r * 0.12} z={r * 0.6} size={r * 0.12} glow="#ff7a3a" />
      <Eye x={r * 0.14} y={r * 0.12} z={r * 0.6} size={r * 0.12} glow="#ff7a3a" />
    </>
  );
}

function GrubBody({ r, model }: { r: number; model: ModelParts | null }) {
  const parts = creatureParts(model, GRUB_PARTS);
  if (parts) return <Modelled geometry={parts.body} r={r} roughness={0.65} />;
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, r * (0.45 - i * 0.05), -i * r * 0.55]} castShadow>
          <sphereGeometry args={[r * (0.6 - i * 0.1), 14, 10]} />
          <meshStandardMaterial color={i === 0 ? '#e8c9a8' : '#d9b48e'} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, r * 0.45, r * 0.5]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r * 0.22, r * 0.07, 6, 12]} />
        <meshStandardMaterial color="#5a2a2a" roughness={0.6} />
      </mesh>
    </>
  );
}

function ShellbackBody({ r, gait, model }: { r: number; gait: Gait; model: ModelParts | null }) {
  const parts = creatureParts(model, SHELLBACK_PARTS);
  if (parts) {
    return (
      <>
        {[-0.5, 0, 0.5].flatMap((along, i) =>
          [-1, 1].map((side) => (
            <Leg
              key={`${along}:${side}`}
              gait={gait}
              x={side * r * 0.7}
              z={along * r}
              length={r * 0.45}
              radius={r * 0.08}
              color="#1e2a20"
              offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
              geometry={parts.leg}
              splayed
              roughness={0.4}
            />
          )),
        )}
        <Modelled geometry={parts.shell} r={r} roughness={0.25} metalness={0.4} />
        <Eye x={-r * 0.22} y={r * 0.45} z={r * 1.0} size={r * 0.11} glow="#ffd04a" />
        <Eye x={r * 0.22} y={r * 0.45} z={r * 1.0} size={r * 0.11} glow="#ffd04a" />
      </>
    );
  }
  return (
    <>
      {[-0.5, 0, 0.5].flatMap((along, i) =>
        [-1, 1].map((side) => (
          <Leg
            key={`${along}:${side}`}
            gait={gait}
            x={side * r * 0.7}
            z={along * r}
            length={r * 0.45}
            radius={r * 0.08}
            color="#1e2a20"
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
          />
        )),
      )}
      {/* The underside, soft and pale: what a flip lays open. */}
      <mesh position={[0, r * 0.32, 0]} scale={[1, 0.3, 1.25]}>
        <sphereGeometry args={[r * 0.8, 16, 10]} />
        <meshStandardMaterial color="#e6c86a" roughness={0.6} />
      </mesh>
      <mesh position={[0, r * 0.5, 0]} scale={[1, 0.55, 1.3]} castShadow>
        <sphereGeometry args={[r * 0.85, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#2e5a3a" roughness={0.25} metalness={0.45} />
      </mesh>
      <Eye x={-r * 0.22} y={r * 0.45} z={r * 1.0} size={r * 0.11} glow="#ffd04a" />
      <Eye x={r * 0.22} y={r * 0.45} z={r * 1.0} size={r * 0.11} glow="#ffd04a" />
    </>
  );
}

function SlugBody({
  r,
  jaw,
  model,
}: {
  r: number;
  jaw: React.Ref<Group>;
  model: ModelParts | null;
}) {
  const parts = creatureParts(model, SLUG_PARTS);
  if (parts) {
    return (
      <>
        <Modelled geometry={parts.body} r={r} roughness={0.3} />
        <group ref={jaw} position={[0, r * 0.25, r * 1.1]}>
          <Modelled geometry={parts.mouth} r={r} roughness={0.5} />
        </group>
      </>
    );
  }
  return (
    <>
      <mesh position={[0, r * 0.35, 0]} scale={[0.8, 0.45, 1.5]} castShadow>
        <sphereGeometry args={[r * 0.8, 18, 12]} />
        <meshStandardMaterial color="#9a7ab8" roughness={0.3} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * r * 0.2, r * 0.75, r * 0.9]}
          rotation={[0.5, 0, side * 0.3]}
        >
          <cylinderGeometry args={[r * 0.04, r * 0.06, r * 0.5, 6]} />
          <meshStandardMaterial color="#7a5a98" roughness={0.4} />
        </mesh>
      ))}
      <group ref={jaw} position={[0, r * 0.25, r * 1.1]}>
        <mesh scale={[1, 0.4, 0.6]}>
          <sphereGeometry args={[r * 0.3, 12, 8]} />
          <meshStandardMaterial color="#4a2a5a" roughness={0.5} />
        </mesh>
      </group>
    </>
  );
}

function NewtBody({
  r,
  gait,
  jaw,
  model,
}: {
  r: number;
  gait: Gait;
  jaw: React.Ref<Group>;
  model: ModelParts | null;
}) {
  const parts = creatureParts(model, NEWT_PARTS);
  if (parts) {
    return (
      <>
        {[-0.4, 0.4].flatMap((along, i) =>
          [-1, 1].map((side) => (
            <Leg
              key={`${along}:${side}`}
              gait={gait}
              x={side * r * 0.55}
              z={along * r}
              length={r * 0.3}
              radius={r * 0.08}
              color="#2a5a52"
              offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
              geometry={parts.leg}
              roughness={0.35}
            />
          )),
        )}
        <Modelled geometry={parts.body} r={r} roughness={0.3} />
        <group ref={jaw} position={[0, r * 0.32, r * 1.1]}>
          <Modelled geometry={parts.head} r={r} roughness={0.3} />
        </group>
        <Eye x={-r * 0.2} y={r * 0.5} z={r * 0.95} size={r * 0.1} glow="#fff07a" />
        <Eye x={r * 0.2} y={r * 0.5} z={r * 0.95} size={r * 0.1} glow="#fff07a" />
      </>
    );
  }
  return (
    <>
      {[-0.4, 0.4].flatMap((along, i) =>
        [-1, 1].map((side) => (
          <Leg
            key={`${along}:${side}`}
            gait={gait}
            x={side * r * 0.55}
            z={along * r}
            length={r * 0.3}
            radius={r * 0.08}
            color="#2a5a52"
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
          />
        )),
      )}
      <mesh position={[0, r * 0.3, 0]} scale={[0.6, 0.4, 1.6]} castShadow>
        <sphereGeometry args={[r * 0.75, 16, 10]} />
        <meshStandardMaterial color="#3a8a78" roughness={0.3} />
      </mesh>
      <mesh position={[0, r * 0.25, -r * 1.3]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[r * 0.22, r * 1, 8]} />
        <meshStandardMaterial color="#2f7466" roughness={0.3} />
      </mesh>
      <mesh position={[0, r * 0.52, 0]} scale={[0.1, 0.5, 1.3]}>
        <sphereGeometry args={[r * 0.6, 8, 6]} />
        <meshStandardMaterial color="#e86a3a" roughness={0.5} />
      </mesh>
      <group ref={jaw} position={[0, r * 0.32, r * 1.1]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[r * 0.25, r * 0.6, 8]} />
          <meshStandardMaterial color="#357e6e" roughness={0.3} />
        </mesh>
      </group>
      <Eye x={-r * 0.2} y={r * 0.5} z={r * 0.95} size={r * 0.1} glow="#fff07a" />
      <Eye x={r * 0.2} y={r * 0.5} z={r * 0.95} size={r * 0.1} glow="#fff07a" />
    </>
  );
}

function HedgehogBody({ r, gait, model }: { r: number; gait: Gait; model: ModelParts | null }) {
  const parts = creatureParts(model, HEDGEHOG_PARTS);
  const spines = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2;
        const up = 0.35 + (i % 3) * 0.25;
        return { a, up };
      }),
    [],
  );
  if (parts) {
    return (
      <>
        {[-0.4, 0.4].flatMap((along, i) =>
          [-1, 1].map((side) => (
            <Leg
              key={`${along}:${side}`}
              gait={gait}
              x={side * r * 0.5}
              z={along * r}
              length={r * 0.3}
              radius={r * 0.08}
              color="#5a4030"
              offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
              geometry={parts.leg}
              roughness={0.8}
            />
          )),
        )}
        <Modelled geometry={parts.body} r={r} roughness={0.75} />
        <Eye x={-r * 0.16} y={r * 0.6} z={r * 0.68} size={r * 0.08} glow="#2a1d14" />
        <Eye x={r * 0.16} y={r * 0.6} z={r * 0.68} size={r * 0.08} glow="#2a1d14" />
      </>
    );
  }
  return (
    <>
      {[-0.4, 0.4].flatMap((along, i) =>
        [-1, 1].map((side) => (
          <Leg
            key={`${along}:${side}`}
            gait={gait}
            x={side * r * 0.5}
            z={along * r}
            length={r * 0.3}
            radius={r * 0.08}
            color="#5a4030"
            offset={(i + (side > 0 ? 1 : 0)) * Math.PI}
          />
        )),
      )}
      <mesh position={[0, r * 0.55, 0]} castShadow>
        <sphereGeometry args={[r * 0.7, 16, 12]} />
        <meshStandardMaterial color="#7a5a40" roughness={0.8} />
      </mesh>
      {spines.map(({ a, up }, i) => (
        <mesh
          key={i}
          position={[
            Math.sin(a) * r * 0.55,
            r * (0.55 + up * 0.5),
            Math.cos(a) * r * 0.55 - r * 0.1,
          ]}
          rotation={[Math.cos(a) * (1.4 - up), 0, -Math.sin(a) * (1.4 - up)]}
        >
          <coneGeometry args={[r * 0.06, r * 0.55, 5]} />
          <meshStandardMaterial color="#e8d8b0" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, r * 0.45, r * 0.7]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[r * 0.22, r * 0.45, 8]} />
        <meshStandardMaterial color="#c8a888" roughness={0.6} />
      </mesh>
      <Eye x={-r * 0.16} y={r * 0.6} z={r * 0.68} size={r * 0.08} glow="#2a1d14" />
      <Eye x={r * 0.16} y={r * 0.6} z={r * 0.68} size={r * 0.08} glow="#2a1d14" />
    </>
  );
}

function MimicBody({
  r,
  jaw,
  model,
}: {
  r: number;
  jaw: React.Ref<Group>;
  model: ModelParts | null;
}) {
  const parts = creatureParts(model, MIMIC_PARTS);
  if (parts) {
    return (
      <>
        <Modelled geometry={parts.stalk} r={r} roughness={0.7} />
        <group ref={jaw} position={[0, r * 0.8, 0]}>
          {/* The tell: the cap glows a touch redder than a real Glowcap's. */}
          <Modelled geometry={parts.cap} r={r} roughness={0.4} emissive="#c8a040" glow={0.5} />
        </group>
      </>
    );
  }
  return (
    <>
      <mesh position={[0, r * 0.4, 0]}>
        <cylinderGeometry args={[r * 0.2, r * 0.28, r * 0.8, 10]} />
        <meshStandardMaterial color="#efe4c8" roughness={0.7} />
      </mesh>
      <group ref={jaw} position={[0, r * 0.8, 0]}>
        {/* The tell: the cap glows a touch redder than a real Glowcap's. */}
        <mesh scale={[1, 0.55, 1]} castShadow>
          <sphereGeometry args={[r * 0.7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial
            color="#9adf6a"
            emissive="#c8a040"
            emissiveIntensity={0.7}
            roughness={0.4}
          />
        </mesh>
      </group>
    </>
  );
}

function WaspNestBody({ r, model }: { r: number; model: ModelParts | null }) {
  const parts = creatureParts(model, WASPNEST_PARTS);
  if (parts) return <Modelled geometry={parts.body} r={r} roughness={1} />;
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, r * (0.4 + i * 0.4), 0]} castShadow>
          <sphereGeometry args={[r * (0.75 - Math.abs(i - 1.2) * 0.15), 14, 8]} />
          <meshStandardMaterial color={i % 2 ? '#cbb89a' : '#b8a482'} roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, r * 0.7, r * 0.62]}>
        <circleGeometry args={[r * 0.2, 10]} />
        <meshBasicMaterial color="#2a1d14" />
      </mesh>
    </>
  );
}

function SparkWaspBody({
  r,
  wings,
  model,
}: {
  r: number;
  wings: React.Ref<Group>;
  model: ModelParts | null;
}) {
  const parts = creatureParts(model, SPARKWASP_PARTS);
  if (parts) {
    // The modelled wasp's striped body; its see-through wings stay as they are.
    return (
      <>
        <Modelled geometry={parts.body} r={r} roughness={0.45} emissive="#ffb000" glow={0.15} />
        <group ref={wings}>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * r * 0.4, r * 0.2, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <circleGeometry args={[r * 0.38, 8]} />
              <meshBasicMaterial color="#e8f4ff" transparent opacity={0.6} side={DoubleSide} />
            </mesh>
          ))}
        </group>
      </>
    );
  }
  return (
    <>
      <mesh scale={[0.6, 0.6, 1.4]} castShadow>
        <sphereGeometry args={[r * 0.5, 10, 8]} />
        <meshStandardMaterial color="#f0c83a" emissive="#ffb000" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 0, -r * 0.35]} scale={[0.62, 0.62, 0.3]}>
        <sphereGeometry args={[r * 0.5, 10, 8]} />
        <meshStandardMaterial color="#2a1d14" />
      </mesh>
      <group ref={wings}>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * r * 0.4, r * 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[r * 0.38, 8]} />
            <meshBasicMaterial color="#e8f4ff" transparent opacity={0.6} side={DoubleSide} />
          </mesh>
        ))}
      </group>
    </>
  );
}

/** Boss: broad dusk-coloured wings with eye-spots, a furred body and a crest of feelers. */
function GalewingBody({
  r,
  wings,
  model,
}: {
  r: number;
  wings: React.Ref<Group>;
  model: ModelParts | null;
}) {
  const parts = creatureParts(model, GALEWING_PARTS);
  if (parts) {
    return (
      <>
        <Modelled geometry={parts.body} r={r} roughness={0.9} />
        <ModelledWings geometry={parts.wing} r={r} wings={wings} />
        <Eye x={-r * 0.12} y={r * 0.1} z={r * 0.62} size={r * 0.09} glow="#ff6a3a" />
        <Eye x={r * 0.12} y={r * 0.1} z={r * 0.62} size={r * 0.09} glow="#ff6a3a" />
      </>
    );
  }
  return (
    <>
      <mesh scale={[0.55, 0.5, 1.4]} castShadow>
        <sphereGeometry args={[r * 0.5, 16, 12]} />
        <meshStandardMaterial color="#5a4a6a" roughness={0.9} />
      </mesh>
      <group ref={wings}>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * r * 0.85, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
              <circleGeometry args={[r * 0.85, 16]} />
              <meshStandardMaterial color="#7a5a9a" roughness={0.9} side={DoubleSide} />
            </mesh>
            <mesh position={[side * r * 1.0, 0.02, -r * 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[r * 0.25, 12]} />
              <meshBasicMaterial color="#ffcf6a" side={DoubleSide} />
            </mesh>
          </group>
        ))}
      </group>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * r * 0.12, r * 0.2, r * 0.75]}
          rotation={[0.9, 0, side * 0.4]}
        >
          <cylinderGeometry args={[r * 0.015, r * 0.02, r * 0.6, 4]} />
          <meshStandardMaterial color="#3a2a4a" />
        </mesh>
      ))}
      <Eye x={-r * 0.12} y={r * 0.1} z={r * 0.62} size={r * 0.09} glow="#ff6a3a" />
      <Eye x={r * 0.12} y={r * 0.1} z={r * 0.62} size={r * 0.09} glow="#ff6a3a" />
    </>
  );
}

/** Boss: a huge pike-jawed newt with a gilded crest, wearing the pond's weed. */
function MirelordBody({
  r,
  gait,
  jaw,
  model,
}: {
  r: number;
  gait: Gait;
  jaw: React.Ref<Group>;
  model: ModelParts | null;
}) {
  const parts = creatureParts(model, MIRELORD_PARTS);
  if (parts) {
    return (
      <>
        <NewtBody r={r} gait={gait} jaw={jaw} model={model} />
        <Modelled geometry={parts.crest} r={r} roughness={0.35} metalness={0.4} />
      </>
    );
  }
  return (
    <>
      <NewtBody r={r} gait={gait} jaw={jaw} model={model} />
      {[-0.5, 0, 0.5].map((along, i) => (
        <mesh key={i} position={[0, r * 0.75, along * r]} rotation={[0, 0, 0]}>
          <coneGeometry args={[r * 0.12, r * 0.45, 6]} />
          <meshStandardMaterial color="#d8b04a" metalness={0.5} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[r * 0.3, r * 0.5, -r * 0.3]} rotation={[0.3, 0.4, 1.2]}>
        <torusGeometry args={[r * 0.35, r * 0.05, 6, 12, Math.PI]} />
        <meshStandardMaterial color="#4a7a3a" roughness={0.9} />
      </mesh>
    </>
  );
}

/**
 * Final boss: the Academy's old clockwork Warden, grown huge and wound wrong. A brass body on
 * two legs, a clock face for a head with its hands spinning, and a glowing heart that shows
 * when it is open.
 */
function HollowWardenBody({
  r,
  gait,
  belly,
  model,
}: {
  r: number;
  gait: Gait;
  belly: React.Ref<MeshStandardMaterial>;
  model: ModelParts | null;
}) {
  const hands = useRef<Group>(null);
  const parts = creatureParts(model, HOLLOWWARDEN_PARTS);
  useFrame(({ clock }) => {
    if (hands.current) hands.current.rotation.z = -clock.elapsedTime * 3;
  });
  return (
    <>
      {[-1, 1].map((side, i) => (
        <Leg
          key={side}
          gait={gait}
          x={side * r * 0.35}
          z={0}
          length={r * 0.9}
          radius={r * 0.14}
          color="#6a4a2a"
          offset={i * Math.PI}
          geometry={parts?.leg}
          roughness={0.35}
        />
      ))}
      {parts ? (
        <Modelled geometry={parts.body} r={r} roughness={0.35} metalness={0.55} />
      ) : (
        <>
          <mesh position={[0, r * 1.5, 0]} castShadow>
            <cylinderGeometry args={[r * 0.5, r * 0.62, r * 1.3, 12]} />
            <meshStandardMaterial color="#b8863a" metalness={0.7} roughness={0.3} />
          </mesh>
        </>
      )}
      <mesh position={[0, r * 1.55, r * (parts ? 0.56 : 0.5)]}>
        <sphereGeometry args={[r * 0.2, 14, 10]} />
        <meshStandardMaterial
          ref={belly}
          color="#ffcf6a"
          emissive="#ff8a2a"
          emissiveIntensity={0}
        />
      </mesh>
      {!parts &&
        [-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * r * 0.75, r * 1.5, 0]}
            rotation={[0, 0, side * 0.3]}
            castShadow
          >
            <cylinderGeometry args={[r * 0.12, r * 0.1, r * 1.1, 8]} />
            <meshStandardMaterial color="#8a6a3a" metalness={0.6} roughness={0.35} />
          </mesh>
        ))}
      <group position={[0, r * 2.45, 0]}>
        {parts ? (
          <Modelled geometry={parts.face} r={r} roughness={0.45} metalness={0.2} />
        ) : (
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[r * 0.5, r * 0.5, r * 0.25, 24]} />
            <meshStandardMaterial color="#efe4c8" roughness={0.5} />
          </mesh>
        )}
        <group ref={hands} position={[0, 0, r * (parts ? 0.15 : 0.14)]}>
          <mesh position={[0, r * 0.18, 0]}>
            <boxGeometry args={[r * 0.04, r * 0.36, r * 0.02]} />
            <meshStandardMaterial color="#2a1d14" />
          </mesh>
          <mesh position={[r * 0.12, 0, 0]}>
            <boxGeometry args={[r * 0.24, r * 0.04, r * 0.02]} />
            <meshStandardMaterial color="#2a1d14" />
          </mesh>
        </group>
      </group>
    </>
  );
}

interface EnemyMeshProps {
  sim: Simulation;
  entity: Entity;
  enemy: Enemy;
  /** The modelled creatures' parts (creature-parts.glb), or null for the built-in shapes. */
  model: ModelParts | null;
}

const BAR_HEIGHT: Record<EnemyKind, number> = {
  mossback: 2.4,
  ramhorn: 2.4,
  spitter: 2.6,
  gate: 0,
  mound: 1.2,
  gravelmaw: 2,
  lanternroot: 2.6,
  rootknot: 1.6,
  bellwether: 2.6,
  icebuck: 3.4,
  gargoyle: 2.4,
  skitter: 1.3,
  snatcher: 1.4,
  grazer: 2.6,
  bumble: 2.6,
  lugbeetle: 2.2,
  prowler: 2.2,
  snuffer: 2.4,
  moth: 2.6,
  grub: 1.6,
  shellback: 1.8,
  slug: 1.6,
  newt: 1.4,
  hedgehog: 1.6,
  mimic: 1.4,
  waspnest: 2.6,
  sparkwasp: 1.6,
  galewing: 4.6,
  mirelord: 3,
  hollowwarden: 5.4,
};

/**
 * One enemy. Every attack is telegraphed: a biter rears back, a charger paws the
 * ground and paints its charge lane, a spitter swells, a slammer rears over its
 * ring, and all of them shudder just before shaking attackers off. Bosses glow
 * where it hurts while they are open to full damage.
 */
function EnemyMesh({ sim, entity, enemy, model: creatures }: EnemyMeshProps) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  const bar = useRef<Sprite>(null);
  const barGroup = useRef<Group>(null);
  const lane = useRef<Mesh>(null);
  const shield = useRef<Mesh>(null);
  const belly = useRef<MeshStandardMaterial>(null);
  const bell = useRef<Group>(null);
  const r = enemy.radius;
  const spec = ENEMY_SPECS[enemy.kind];
  const chargeLength = spec.chargeSpeed * spec.chargeTime;
  const windup = spec.windup * (sim.hard ? HARD.windup : 1);
  const showHealth = useGameStore((state) => state.settings.healthBars);
  const danger = useGameStore((state) => PALETTE_SETS[state.settings.palette].hazards.danger);
  const gait = useMemo<Gait>(() => ({ phase: 0, stride: 0 }), []);
  const jaw = useRef<Group>(null);
  const wings = useRef<Group>(null);
  const ripple = useRef<Mesh>(null);
  const biteZone = useRef<Mesh>(null);
  const aggroRing = useRef<Mesh>(null);
  const alertIcon = useRef<Group>(null);
  const dazed = useRef<Group>(null);
  const shakeGauge = useRef<Mesh>(null);
  const tether = useRef<Mesh>(null);
  const last = useRef<{ x: number; z: number; hp: number } | null>(null);
  const flash = useRef(0);
  const tinted = useRef<{ material: MeshStandardMaterial; emissive: Color; intensity: number }[]>(
    [],
  );
  useOverlayLayer(barGroup);

  // Remember every body material's own glow, so a hit flash can be undone exactly. Again when
  // the modelled parts arrive (or go), since they bring their own materials.
  // A beast in a pale coat (L12) is washed toward silver; its eyes and glows keep their colour.
  const pale = PALE_KINDS.has(enemy.kind) && isRare(sim, entity, PALE_COAT_ODDS);
  // On a dusk run (L8) every beast glows faintly, so it reads in the low light.
  const dusk = sim.level.dusk === true;
  useLayoutEffect(() => {
    tinted.current = [];
    body.current?.traverse((object) => {
      const material = (object as Mesh).material as MeshStandardMaterial | undefined;
      if (material?.isMeshStandardMaterial) {
        if (pale && material.emissive.getHSL(hsl).l < 0.1 && !material.userData.pale) {
          material.userData.pale = true;
          material.color.lerp(PALE_COAT, material.vertexColors ? 0.25 : 0.7);
          material.emissive.copy(PALE_COAT);
          material.emissiveIntensity = material.vertexColors ? 0.35 : 0.18;
        } else if (dusk && material.emissive.getHSL(hsl).l < 0.1 && !material.userData.dusk) {
          material.userData.dusk = true;
          material.emissive.copy(DUSK_GLOW);
          material.emissiveIntensity = material.vertexColors ? 0.45 : 0.3;
        }
        tinted.current.push({
          material,
          emissive: material.emissive.clone(),
          intensity: material.emissiveIntensity,
        });
      }
    });
  }, [creatures, pale, dusk]);

  useFrame(({ clock }, delta) => {
    const node = group.current;
    const model = body.current;
    const transform = sim.transforms.get(entity);
    if (!node || !model || !bar.current || !barGroup.current) return;
    node.visible = transform !== undefined;
    if (!transform) return;
    const time = clock.elapsedTime;
    const previous = last.current;
    const moved = previous ? Math.hypot(transform.x - previous.x, transform.z - previous.z) : 0;
    if (previous && enemy.hp < previous.hp - 0.5) flash.current = HIT_FLASH;
    last.current = { x: transform.x, z: transform.z, hp: enemy.hp };
    gait.phase += moved * (5 / Math.max(0.6, r));
    gait.stride += ((moved > 0.004 ? 1 : 0) - gait.stride) * Math.min(1, delta * 8);
    node.position.set(transform.x, heightAt(sim.level, transform.x, transform.z), transform.z);
    model.rotation.set(0, enemy.shape ? 0 : transform.facing, 0);
    model.position.set(0, 0, 0);
    model.scale.setScalar(1);

    const windingUp = enemy.state === 'windup';
    const winded = enemy.state === 'recover';
    if (spec.attack === 'bite') {
      model.rotation.x = windingUp ? -0.4 : 0;
      if (jaw.current)
        jaw.current.rotation.x = windingUp ? 0.55 : Math.max(0, Math.sin(time * 1.3)) * 0.08;
    } else if (spec.attack === 'charge') {
      if (windingUp) model.position.y = Math.abs(Math.sin(time * 18)) * 0.12;
      if (winded) model.scale.y = 0.92 + Math.sin(time * 9) * 0.05;
      if (bell.current)
        bell.current.rotation.x = windingUp ? Math.sin(time * 22) * 0.6 : Math.sin(time * 2) * 0.1;
    } else if (spec.attack === 'slam') {
      const progress = windingUp ? 1 - enemy.timer / windup : 0;
      model.rotation.x = windingUp ? -0.9 * progress : winded ? 0.15 : 0;
      model.position.y = windingUp ? progress * 1.2 : 0;
      if (winded) model.rotation.z = 0.5 + Math.sin(time * 4) * 0.05;
    } else if (spec.attack === 'spit' && windingUp) {
      model.scale.setScalar(1 + (1 - enemy.timer / windup) * 0.3);
    }
    if (enemy.kind === 'mound')
      model.scale.set(1, 0.35 + 0.65 * Math.max(0, enemy.hp / enemy.maxHp), 1);
    if (enemy.kind === 'rootknot') {
      const withered = enemy.hp <= 0;
      model.scale.setScalar(withered ? 0.45 : 1);
      model.rotation.z = withered ? 0.6 : 0;
    }
    // Beasts with rules of their own show their state.
    const lift = flightHeight(enemy);
    if (lift > 0) {
      model.position.y += lift + Math.sin(time * 3 + entity) * 0.12;
      if (wings.current) {
        const flap = Math.sin(time * (enemy.kind === 'sparkwasp' ? 60 : 14)) * 0.7;
        wings.current.children.forEach((wing, i) => (wing.rotation.y = (i === 0 ? 1 : -1) * flap));
      }
    }
    if (enemy.kind === 'grub') {
      // Underground: only a ripple of earth shows, quickening as it winds up to erupt.
      const under = !isOpen(enemy);
      model.visible = !under;
      if (ripple.current) {
        ripple.current.visible = under;
        const pulse = windingUp
          ? 1 + Math.abs(Math.sin(time * 14)) * 0.5
          : 1 + Math.sin(time * 4) * 0.1;
        ripple.current.scale.setScalar(pulse);
      }
    }
    if (enemy.kind === 'shellback' && isOpen(enemy)) {
      // On its back, legs waving.
      model.rotation.z = Math.PI;
      model.position.y = r * 1.1 + Math.sin(time * 6) * 0.04;
    }
    if (enemy.kind === 'hedgehog' && isOpen(enemy)) model.scale.set(1.05, 0.8, 0.8);
    if (isDormant(enemy)) {
      // Asleep, or keeping still in disguise: slow breathing, and for a mimic now and then a twitch.
      model.rotation.x = 0;
      model.scale.y *= 1 + Math.sin(time * 1.2) * 0.04;
      if (enemy.kind === 'mimic' && Math.sin(time * 0.9 + entity) > 0.97)
        model.rotation.z = Math.sin(time * 40) * 0.12;
    }
    if (belly.current) belly.current.emissiveIntensity = winded ? 1 + Math.sin(time * 8) * 0.5 : 0;
    if (shield.current) {
      shield.current.visible = isShielded(sim, entity, enemy);
      shield.current.rotation.y = time * 0.4;
    }
    const aboutToShake =
      enemy.latched.length > 0 && enemy.shake > spec.shakeInterval - SHAKE_WARNING;
    const jitter = enemy.latched.length === 0 ? 0 : aboutToShake ? 0.14 : 0.03;
    model.position.x += Math.sin(time * 40) * jitter;

    // Hit flash: every body part glows warm white for a moment.
    flash.current = Math.max(0, flash.current - delta);
    for (const { material, emissive, intensity } of tinted.current) {
      if (flash.current > 0) {
        material.emissive.setRGB(1, 0.85, 0.7);
        material.emissiveIntensity = (flash.current / HIT_FLASH) * 0.9;
      } else if (material.emissiveIntensity !== intensity && material !== belly.current) {
        material.emissive.copy(emissive);
        material.emissiveIntensity = intensity;
      }
    }

    // Danger cues: the bite zone, the hunting radius near the Warden, and an alert icon.
    if (biteZone.current) {
      biteZone.current.visible = windingUp && spec.attack === 'bite';
      biteZone.current.position.set(
        Math.sin(transform.facing) * r,
        0.08,
        Math.cos(transform.facing) * r,
      );
      (biteZone.current.material as MeshBasicMaterial).opacity =
        0.25 + Math.abs(Math.sin(time * 14)) * 0.3;
    }
    if (aggroRing.current) {
      const captain = sim.captainTransform;
      const gap = Math.hypot(captain.x - transform.x, captain.z - transform.z) - spec.aggroRange;
      const show = spec.aggroRange > 0 && gap < AGGRO_HINT && enemy.hp > 0;
      aggroRing.current.visible = show;
      (aggroRing.current.material as MeshBasicMaterial).opacity = show
        ? Math.min(0.45, 0.45 * (1 - gap / AGGRO_HINT))
        : 0;
    }
    if (alertIcon.current) {
      alertIcon.current.visible =
        enemy.alert && enemy.hp > 0 && spec.attack !== 'none' && enemy.state !== 'recover';
      alertIcon.current.scale.setScalar(
        windingUp ? 1.15 + Math.abs(Math.sin(time * 16)) * 0.35 : 1,
      );
    }

    // Staggered (L4): stars circle its head while it stands open to a thrown blow.
    if (dazed.current) {
      const reeling = enemy.hp > 0 && isDazed(enemy);
      dazed.current.visible = reeling;
      if (reeling) dazed.current.rotation.y = time * 5;
    }

    // Shake gauge: fills while workers cling on, red in the last second before the shake.
    if (shakeGauge.current) {
      const filling = enemy.latched.length > 0 && Number.isFinite(spec.shakeInterval);
      shakeGauge.current.visible = filling;
      if (filling) {
        const fraction = Math.min(1, enemy.shake / spec.shakeInterval);
        shakeGauge.current.geometry.dispose();
        shakeGauge.current.geometry = gaugeGeometry(r + 0.5, fraction);
        (shakeGauge.current.material as MeshBasicMaterial).color.set(
          enemy.shake > spec.shakeInterval - SHAKE_WARNING ? '#ff3a2a' : '#ffe9a0',
        );
      }
    }
    // Tether from a hunting enemy to what it is after.
    if (tether.current) {
      const hunting = enemy.alert && enemy.state !== 'recover' && spec.attack !== 'none';
      tether.current.visible = hunting;
      if (hunting) {
        const dx = enemy.targetX - transform.x;
        const dz = enemy.targetZ - transform.z;
        const length = Math.hypot(dx, dz);
        tether.current.position.set(dx / 2, 0.09, dz / 2);
        tether.current.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz) + Math.PI);
        tether.current.scale.set(1, Math.max(0.01, length), 1);
      }
    }

    const health = Math.max(0, enemy.hp / enemy.maxHp);
    barGroup.current.visible = showHealth && !spec.boss && health < 1 && health > 0;
    bar.current.scale.set(BAR_WIDTH * health, 0.22, 1);

    if (lane.current) {
      // The lane lies in a ground-plane group whose local +y is world -z.
      lane.current.visible = windingUp;
      lane.current.rotation.z = Math.atan2(-enemy.aimX, -enemy.aimZ);
      lane.current.position.set(
        (enemy.aimX * chargeLength) / 2,
        (-enemy.aimZ * chargeLength) / 2,
        0,
      );
      (lane.current.material as MeshBasicMaterial).opacity =
        0.2 + Math.abs(Math.sin(time * 10)) * 0.2;
    }
  });

  return (
    <group ref={group}>
      <group ref={body}>
        {enemy.kind === 'mossback' && (
          <MossbackBody r={r} gait={gait} jaw={jaw} model={creatures} />
        )}
        {enemy.kind === 'ramhorn' && <RamhornBody r={r} gait={gait} model={creatures} />}
        {enemy.kind === 'spitter' && <SpitterBody r={r} gait={gait} model={creatures} />}
        {enemy.kind === 'gravelmaw' && <GravelmawBody r={r} belly={belly} model={creatures} />}
        {enemy.kind === 'lanternroot' && <LanternrootBody r={r} model={creatures} />}
        {enemy.kind === 'rootknot' && <KnotBody r={r} model={creatures} />}
        {enemy.kind === 'bellwether' && (
          <BellwetherBody r={r} bell={bell} gait={gait} model={creatures} />
        )}
        {enemy.kind === 'icebuck' && <IcebuckBody r={r} gait={gait} />}
        {enemy.kind === 'gargoyle' && <GargoyleBody r={r} gait={gait} />}
        {enemy.kind === 'skitter' && <SkitterBody r={r} gait={gait} jaw={jaw} model={creatures} />}
        {enemy.kind === 'snatcher' && <SnatcherBody r={r} gait={gait} />}
        {enemy.kind === 'grazer' && <GrazerBody r={r} gait={gait} />}
        {enemy.kind === 'bumble' && <BumbleBody r={r} />}
        {enemy.kind === 'lugbeetle' && <LugbeetleBody r={r} gait={gait} />}
        {enemy.kind === 'prowler' && <ProwlerBody r={r} gait={gait} jaw={jaw} />}
        {enemy.kind === 'snuffer' && (
          <SnufferBody r={r} gait={gait} belly={belly} model={creatures} />
        )}
        {enemy.kind === 'moth' && <MothBody r={r} wings={wings} model={creatures} />}
        {enemy.kind === 'grub' && <GrubBody r={r} model={creatures} />}
        {enemy.kind === 'shellback' && <ShellbackBody r={r} gait={gait} model={creatures} />}
        {enemy.kind === 'slug' && <SlugBody r={r} jaw={jaw} model={creatures} />}
        {enemy.kind === 'newt' && <NewtBody r={r} gait={gait} jaw={jaw} model={creatures} />}
        {enemy.kind === 'hedgehog' && <HedgehogBody r={r} gait={gait} model={creatures} />}
        {enemy.kind === 'mimic' && <MimicBody r={r} jaw={jaw} model={creatures} />}
        {enemy.kind === 'waspnest' && <WaspNestBody r={r} model={creatures} />}
        {enemy.kind === 'sparkwasp' && <SparkWaspBody r={r} wings={wings} model={creatures} />}
        {enemy.kind === 'galewing' && <GalewingBody r={r} wings={wings} model={creatures} />}
        {enemy.kind === 'mirelord' && (
          <MirelordBody r={r} gait={gait} jaw={jaw} model={creatures} />
        )}
        {enemy.kind === 'hollowwarden' && (
          <HollowWardenBody r={r} gait={gait} belly={belly} model={creatures} />
        )}
        {enemy.shape &&
          ((enemy.shape as GateSpawn).style === 'crystal' ? (
            <CrystalGateBody box={enemy.shape} />
          ) : (enemy.shape as GateSpawn).style === 'jam' ? (
            <JamBody box={enemy.shape} />
          ) : (enemy.shape as GateSpawn).style === 'fuse' ? (
            <FuseBody box={enemy.shape} />
          ) : (enemy.shape as GateSpawn).style === 'pillar' ? (
            <PillarBody box={enemy.shape} cracked={enemy.hp < enemy.maxHp} />
          ) : (enemy.shape as GateSpawn).style === 'fence' ||
            (enemy.shape as GateSpawn).style === 'sluice' ? (
            <FenceBody box={enemy.shape} />
          ) : (enemy.shape as GateSpawn).style === 'hidden' ? (
            <HiddenWallBody box={enemy.shape} />
          ) : (
            <GateBody box={enemy.shape} />
          ))}
        {enemy.kind === 'mound' && (
          <MoundBody
            r={r}
            model={creatures}
            glint={
              enemy.reveals === 'sap' ? '#ffb02e' : enemy.reveals === 'pod' ? '#ff6a2a' : '#ffe08a'
            }
          />
        )}
        {enemy.buried && <BuriedSparkle r={r} seed={enemy.homeX + enemy.homeZ} />}
      </group>
      {enemy.kind === 'grub' && (
        <mesh ref={ripple} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
          <ringGeometry args={[r * 0.5, r * 1.1, 20]} />
          <meshStandardMaterial color="#6a4a2a" roughness={1} transparent opacity={0.8} />
        </mesh>
      )}
      {enemy.kind === 'lanternroot' && (
        <mesh ref={shield} position={[0, r * 1.2, 0]}>
          <icosahedronGeometry args={[r * 1.35, 2]} />
          <meshStandardMaterial
            color="#ffcf6a"
            emissive="#ff9a2a"
            emissiveIntensity={0.6}
            transparent
            opacity={0.22}
            wireframe
            depthWrite={false}
          />
        </mesh>
      )}
      {enemy.kind === 'snuffer' && (
        // The dark it wears: a shroud that only shows outside a beacon's glow.
        <mesh ref={shield} position={[0, r * 0.7, 0]} scale={[1, 0.7, 1.2]}>
          <icosahedronGeometry args={[r * 1.5, 2]} />
          <meshBasicMaterial color="#1a1030" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      )}
      {spec.attack === 'charge' && (
        <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
          <mesh ref={lane} visible={false}>
            <planeGeometry args={[r * 2, chargeLength]} />
            <meshBasicMaterial
              color={danger}
              transparent
              opacity={0.28}
              depthTest={false}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
      <mesh ref={biteZone} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <circleGeometry args={[ENEMY.biteRange, 32]} />
        <meshBasicMaterial
          color="#ff3a2a"
          transparent
          opacity={0.4}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      {spec.aggroRange > 0 && (
        <mesh
          ref={aggroRing}
          position={[0, 0.05, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[spec.aggroRange - 0.12, spec.aggroRange, 64]} />
          <meshBasicMaterial
            color="#ffb347"
            transparent
            opacity={0.3}
            depthTest={false}
            depthWrite={false}
          />
        </mesh>
      )}
      <mesh
        ref={shakeGauge}
        position={[0, 0.07, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[r + 0.35, r + 0.5, 32]} />
        <meshBasicMaterial
          color="#ffe9a0"
          transparent
          opacity={0.85}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={tether} visible={false}>
        <planeGeometry args={[0.08, 1]} />
        <meshBasicMaterial
          color={danger}
          transparent
          opacity={0.55}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <group ref={dazed} position={[0, r * BAR_HEIGHT[enemy.kind] + 0.4, 0]} visible={false}>
        {[0, 1, 2].map((star) => (
          <mesh
            key={star}
            position={[
              Math.sin((star * Math.PI * 2) / 3) * (r * 0.6 + 0.3),
              0,
              Math.cos((star * Math.PI * 2) / 3) * (r * 0.6 + 0.3),
            ]}
          >
            <octahedronGeometry args={[0.24, 0]} />
            <meshBasicMaterial color="#ffe27a" toneMapped={false} />
          </mesh>
        ))}
      </group>
      <group ref={alertIcon} position={[0, r * BAR_HEIGHT[enemy.kind] + 2, 0]} visible={false}>
        <TextSprite y={0} getText={ALERT_TEXT} color={danger} />
      </group>
      <group ref={barGroup} position={[0, r * BAR_HEIGHT[enemy.kind] + 1, 0]}>
        <sprite scale={[BAR_WIDTH + 0.12, 0.34, 1]}>
          <spriteMaterial color="#1c1410" depthTest={false} depthWrite={false} toneMapped={false} />
        </sprite>
        <sprite ref={bar} renderOrder={1}>
          <spriteMaterial color="#e5533d" depthTest={false} depthWrite={false} toneMapped={false} />
        </sprite>
      </group>
    </group>
  );
}

export function EnemyMeshes({ sim }: { sim: Simulation }) {
  useGameStore((state) => state.entityVersion);
  // The modelled creatures (art/scripts/creatures.py) from medium graphics up: a field holds a
  // handful of enemies, not a hundred, so they cost far less than the Sproutlings.
  const lowGraphics = useGameStore((state) => state.settings.graphics === 'low');
  const model = useModelParts('creature-parts', !lowGraphics);
  return (
    <>
      {[...sim.enemies.entries()].map(([entity, enemy]) => (
        <EnemyMesh key={entity} sim={sim} entity={entity} enemy={enemy} model={model} />
      ))}
    </>
  );
}

/**
 * A beast standing still, for the vault's hall of beasts: its body as in the field, at rest,
 * sized so the biggest boss and the smallest grub both sit well on a pedestal.
 */
export function CreatureStatue({
  kind,
  height = 1.4,
  walk,
}: {
  kind: EnemyKind;
  height?: number;
  /** A gait to move the legs by (a beast walking its habitat); still when absent. */
  walk?: Gait;
}) {
  const lowGraphics = useGameStore((state) => state.settings.graphics === 'low');
  const creatures = useModelParts('creature-parts', !lowGraphics);
  const belly = useRef<MeshStandardMaterial>(null);
  const bell = useRef<Group>(null);
  const jaw = useRef<Group>(null);
  const wings = useRef<Group>(null);
  const still = useMemo<Gait>(() => ({ phase: 0, stride: 0 }), []);
  const gait = walk ?? still;
  const r = ENEMY_SPECS[kind].radius || 1;
  const scale = height / (r * 2);
  return (
    <group scale={scale}>
      {kind === 'mossback' && <MossbackBody r={r} gait={gait} jaw={jaw} model={creatures} />}
      {kind === 'ramhorn' && <RamhornBody r={r} gait={gait} model={creatures} />}
      {kind === 'spitter' && <SpitterBody r={r} gait={gait} model={creatures} />}
      {kind === 'gravelmaw' && <GravelmawBody r={r} belly={belly} model={creatures} />}
      {kind === 'lanternroot' && <LanternrootBody r={r} model={creatures} />}
      {kind === 'bellwether' && <BellwetherBody r={r} bell={bell} gait={gait} model={creatures} />}
      {kind === 'icebuck' && <IcebuckBody r={r} gait={gait} />}
      {kind === 'gargoyle' && <GargoyleBody r={r} gait={gait} />}
      {kind === 'skitter' && <SkitterBody r={r} gait={gait} jaw={jaw} model={creatures} />}
      {kind === 'snatcher' && <SnatcherBody r={r} gait={gait} />}
      {kind === 'grazer' && <GrazerBody r={r} gait={gait} />}
      {kind === 'bumble' && <BumbleBody r={r} />}
      {kind === 'lugbeetle' && <LugbeetleBody r={r} gait={gait} />}
      {kind === 'prowler' && <ProwlerBody r={r} gait={gait} jaw={jaw} />}
      {kind === 'snuffer' && <SnufferBody r={r} gait={gait} belly={belly} model={creatures} />}
      {kind === 'moth' && <MothBody r={r} wings={wings} model={creatures} />}
      {kind === 'grub' && <GrubBody r={r} model={creatures} />}
      {kind === 'shellback' && <ShellbackBody r={r} gait={gait} model={creatures} />}
      {kind === 'slug' && <SlugBody r={r} jaw={jaw} model={creatures} />}
      {kind === 'newt' && <NewtBody r={r} gait={gait} jaw={jaw} model={creatures} />}
      {kind === 'hedgehog' && <HedgehogBody r={r} gait={gait} model={creatures} />}
      {kind === 'mimic' && <MimicBody r={r} jaw={jaw} model={creatures} />}
      {kind === 'waspnest' && <WaspNestBody r={r} model={creatures} />}
      {kind === 'sparkwasp' && <SparkWaspBody r={r} wings={wings} model={creatures} />}
      {kind === 'galewing' && <GalewingBody r={r} wings={wings} model={creatures} />}
      {kind === 'mirelord' && <MirelordBody r={r} gait={gait} jaw={jaw} model={creatures} />}
      {kind === 'hollowwarden' && (
        <HollowWardenBody r={r} gait={gait} belly={belly} model={creatures} />
      )}
    </group>
  );
}
