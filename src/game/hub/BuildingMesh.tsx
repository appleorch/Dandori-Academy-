import { useFrame } from '@react-three/fiber';
import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Shape,
  type BufferGeometry,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from 'three';
import { audio } from '../audio/audioManager';
import { craneSwing, hammerSwing, revealPop, SITE_RISE, siteRise } from './buildingSite';
import { useGameStore } from '../core/gameStore';
import { useModelParts, type ModelParts } from '../rendering/models/modelParts';
import { BUILDINGS, rankName, type BuildingId } from '../campaign/homeBase';
import {
  BoatShed,
  BrambleDome,
  Forge,
  Glasshouse,
  Keep,
  MossHouse,
  Pagoda,
  Signboard,
  SparkTower,
} from './Silhouettes';
import type { Plot, PlotLook } from './layout';

/**
 * The home base's buildings, drawn from simple shapes by what stands on each plot: a run-down
 * ruin, a cleared lot with stakes and a sign, a building site in scaffolding, or the building at
 * its level. Each level shows: a second storey, a chimney, a turret and flag, a gilded vane, and
 * each building's own yard things (seed trays, troughs, straw beasts, sacks) grow in number.
 */

type V3 = readonly [number, number, number];

/**
 * The modelled pieces (art/scripts/home_parts.py: windows, doors, roofs, chimneys, lanterns) and
 * the ruins' masonry (garden-props), from medium graphics up; empty for the plain shapes.
 */
interface Pieces {
  home: ModelParts | null;
  garden: ModelParts | null;
}
const PiecesContext = createContext<Pieces>({ home: null, garden: null });

function usePiece(name: string, from: keyof Pieces = 'home'): BufferGeometry | undefined {
  return useContext(PiecesContext)[from]?.[name];
}

/** A plain box. */
export function Block({
  at,
  size,
  colour,
  turn = 0,
  emissive,
  model,
  modelScale,
}: {
  at: V3;
  size: V3;
  colour: string;
  turn?: number;
  emissive?: string;
  /** A modelled piece to draw in place of the box: unit-sized, or sized by `modelScale`. */
  model?: BufferGeometry;
  modelScale?: V3;
}) {
  const material = (
    <meshStandardMaterial
      vertexColors={model !== undefined}
      color={colour}
      roughness={0.85}
      emissive={emissive ?? '#000000'}
      emissiveIntensity={emissive ? 0.9 : 0}
    />
  );
  return model ? (
    <mesh
      geometry={model}
      position={at as [number, number, number]}
      rotation={[0, turn, 0]}
      scale={(modelScale ?? size) as [number, number, number]}
      castShadow
      receiveShadow
    >
      {material}
    </mesh>
  ) : (
    <mesh
      position={at as [number, number, number]}
      rotation={[0, turn, 0]}
      castShadow
      receiveShadow
    >
      <boxGeometry args={size as [number, number, number]} />
      {material}
    </mesh>
  );
}

/** An upright cylinder (or cone, with a narrower top). */
export function Post({
  at,
  radius,
  height,
  colour,
  top,
  sides = 10,
}: {
  at: V3;
  radius: number;
  height: number;
  colour: string;
  top?: number;
  sides?: number;
}) {
  return (
    <mesh position={[at[0], at[1] + height / 2, at[2]]} castShadow receiveShadow>
      <cylinderGeometry args={[top ?? radius, radius, height, sides]} />
      <meshStandardMaterial color={colour} roughness={0.85} />
    </mesh>
  );
}

/**
 * A gable roof along the building's width (x): a triangular prism with its ridge up, sitting on
 * `at` (the top of the walls), `d` deep and `rise` high.
 */
function Gable({
  at,
  w,
  d,
  rise,
  colour,
}: {
  at: V3;
  w: number;
  d: number;
  rise: number;
  colour: string;
}) {
  const half = d / 2;
  const length = Math.hypot(half, rise) + 0.25;
  const angle = Math.atan2(rise, half);
  // The modelled panel is tiled with its eave at +z: the far side's is mirrored to match.
  const tiles = usePiece('bld-roof');
  return (
    <group position={at as [number, number, number]}>
      {[1, -1].map((side) =>
        tiles ? (
          <mesh
            key={side}
            geometry={tiles}
            position={[0, rise / 2, (side * half) / 2]}
            rotation={[side * angle, 0, 0]}
            scale={[w, 1, side * length]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial vertexColors color={colour} roughness={0.8} />
          </mesh>
        ) : (
          <mesh
            key={side}
            position={[0, rise / 2, (side * half) / 2]}
            rotation={[side * angle, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[w, 0.18, length]} />
            <meshStandardMaterial color={colour} roughness={0.8} />
          </mesh>
        ),
      )}
      {/* The gable ends: triangles of wall under the roof. */}
      {[1, -1].map((side) => (
        <mesh
          key={`end${side}`}
          position={[(side * (w - 0.7)) / 2, 0, 0]}
          rotation={[0, side * (Math.PI / 2), 0]}
        >
          <shapeGeometry args={[gableShape(half, rise)]} />
          <meshStandardMaterial color="#e8d8b8" side={2} />
        </mesh>
      ))}
    </group>
  );
}

const shapes = new Map<string, Shape>();
function gableShape(half: number, rise: number): Shape {
  const key = `${half}:${rise}`;
  let shape = shapes.get(key);
  if (!shape) {
    shape = new Shape();
    shape.moveTo(-half, 0);
    shape.lineTo(half, 0);
    shape.lineTo(0, rise);
    shape.closePath();
    shapes.set(key, shape);
  }
  return shape;
}

/** What each building is drawn as: wall and trim colours, its shape, and its yard things. */
interface Style {
  wall: string;
  trim: string;
  /** Long and low (bunks, sheds), tall (halls), or an open yard with a small hut. */
  shape:
    | 'cottage'
    | 'long'
    | 'hall'
    | 'yard'
    | 'stall'
    | 'kiln'
    | 'shed'
    | 'glasshouse'
    | 'mound'
    | 'forge'
    | 'pagoda'
    | 'keep'
    | 'tower'
    | 'bramble'
    | 'boat';
}

interface SilhouetteProps {
  w: number;
  d: number;
  level: number;
  wall: string;
  trim: string;
  roof: string;
}
/** The buildings drawn as their own shapes rather than houses (see Silhouettes.tsx). */
const SILHOUETTES: Partial<Record<Style['shape'], (props: SilhouetteProps) => ReactNode>> = {
  glasshouse: Glasshouse,
  mound: MossHouse,
  forge: Forge,
  pagoda: Pagoda,
  keep: Keep,
  tower: SparkTower,
  bramble: BrambleDome,
  boat: BoatShed,
};

const STYLES: Record<BuildingId, Style> = {
  bunkhouse: { wall: '#e8d4b0', trim: '#7a5232', shape: 'long' },
  nursery: { wall: '#f0e2c4', trim: '#6a8a3a', shape: 'glasshouse' },
  nectarGarden: { wall: '#f4e0d0', trim: '#c86a8a', shape: 'yard' },
  restWard: { wall: '#e0e8d8', trim: '#3f6a3a', shape: 'mound' },
  drillYard: { wall: '#d8c8a8', trim: '#8a5a3a', shape: 'yard' },
  sparringRing: { wall: '#d8c0a0', trim: '#a04a2a', shape: 'yard' },
  carryYard: { wall: '#dccab0', trim: '#6a5a4a', shape: 'yard' },
  emberHall: { wall: '#c8584a', trim: '#ffb070', shape: 'forge' },
  dewHall: { wall: '#e8eef4', trim: '#3a7ae0', shape: 'pagoda' },
  stoneHall: { wall: '#8a8a92', trim: '#c9a040', shape: 'keep' },
  sparkHall: { wall: '#e8d8a0', trim: '#c87a3a', shape: 'tower' },
  thornHall: { wall: '#5a3a7a', trim: '#9ad36a', shape: 'bramble' },
  thornKiln: { wall: '#5f8a4a', trim: '#c8ff7a', shape: 'kiln' },
  tradingPost: { wall: '#f0e0c0', trim: '#c8432f', shape: 'stall' },
  shipHold: { wall: '#a07a52', trim: '#4a3426', shape: 'boat' },
};

/** Kind colours for the halls' banners and the Sproutling shapes. */
export const KIND_TINT: Record<string, string> = {
  ember: '#d8402a',
  dew: '#3a7ae0',
  stone: '#8a8a96',
  spark: '#f0d020',
  thorn: '#6a3a9a',
};

/** The house itself, at a level: storeys, chimney, turret, flag and vane as it rises. */
function House({
  w,
  d,
  level,
  style,
  roof,
  roofTrim,
}: {
  w: number;
  d: number;
  level: number;
  style: Style;
  roof: string;
  roofTrim: string;
}) {
  const storey = style.shape === 'hall' ? 3.2 : 2.4;
  const one: V3 = [1, 1, 1];
  const frame = usePiece('bld-window-frame');
  const glass = usePiece('bld-window-glass');
  const door = usePiece('bld-door');
  const doorFrame = usePiece('bld-door-frame');
  const doorIron = usePiece('bld-door-iron');
  const step = usePiece('bld-step');
  const pot = usePiece('bld-chimney');
  const cap = usePiece('bld-turret-cap');
  const lantern = usePiece('bld-lantern');
  const lanternGlass = usePiece('bld-lantern-glass');
  const storeys = style.shape === 'long' ? 1 : Math.min(2, level);
  const height = storey * storeys;
  const parts: ReactNode[] = [];
  parts.push(
    <Block key="walls" at={[0, height / 2, 0]} size={[w, height, d]} colour={style.wall} />,
  );
  // Timber trim at the corners and along each storey.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(
        <Block
          key={`c${sx}${sz}`}
          at={[(sx * w) / 2, height / 2, (sz * d) / 2]}
          size={[0.3, height, 0.3]}
          colour={style.trim}
        />,
      );
    }
  }
  for (let s = 1; s <= storeys; s++) {
    parts.push(
      <Block
        key={`band${s}`}
        at={[0, s * storey, d / 2 + 0.05]}
        size={[w + 0.2, 0.22, 0.12]}
        colour={style.trim}
      />,
    );
  }
  // The door, on the south face, and windows either side on every storey.
  parts.push(
    <Block
      key="door"
      at={[0, 0.9, d / 2 + 0.06]}
      size={[1.1, 1.8, 0.1]}
      colour="#6a4426"
      model={door}
      modelScale={one}
    />,
  );
  if (door && doorFrame && doorIron) {
    parts.push(
      <Block
        key="doorf"
        at={[0, 0.9, d / 2 + 0.06]}
        size={one}
        colour={style.trim}
        model={doorFrame}
      />,
      <Block
        key="doori"
        at={[0, 0.9, d / 2 + 0.06]}
        size={one}
        colour="#3a3430"
        model={doorIron}
      />,
    );
  }
  parts.push(
    <Block
      key="step"
      at={[0, 0.08, d / 2 + 0.5]}
      size={[1.8, 0.16, 0.8]}
      colour="#9a9088"
      model={step}
      modelScale={one}
    />,
  );
  for (let s = 0; s < storeys; s++) {
    const y = s * storey + storey * 0.58;
    for (const sx of s === 0 ? [-1, 1] : [-1, 0, 1]) {
      const x = sx * w * 0.3;
      parts.push(
        <Block
          key={`win${s}${sx}`}
          at={[x, y, d / 2 + 0.06]}
          size={[0.9, 0.8, 0.08]}
          colour="#ffe2a0"
          emissive="#ffb84a"
          model={frame && glass}
          modelScale={one}
        />,
      );
      if (frame && glass)
        parts.push(
          <Block
            key={`winf${s}${sx}`}
            at={[x, y, d / 2 + 0.06]}
            size={one}
            colour={style.trim}
            model={frame}
          />,
        );
    }
  }
  // The long bunkhouse grows a wing for every level.
  if (style.shape === 'long') {
    for (let i = 1; i < level; i++) {
      const side = i % 2 === 1 ? -1 : 1;
      parts.push(
        <group
          key={`wing${i}`}
          position={[side * (w / 2 - 1.2), 0, -d / 2 + 1.1 - Math.floor((i - 1) / 2) * 0]}
        >
          <Block at={[0, 1.6, 0]} size={[2.2, 3.2, 2.2]} colour={style.wall} />
          <Gable at={[0, 3.2, 0]} w={2.4} d={2.4} rise={1.4} colour={roof} />
        </group>,
      );
    }
  }
  parts.push(
    <Gable
      key="roof"
      at={[0, height, 0]}
      w={w + 0.6}
      d={d + 0.6}
      rise={style.shape === 'hall' ? 3 : 2.2}
      colour={roof}
    />,
  );
  parts.push(
    <Block
      key="ridge"
      at={[0, height + (style.shape === 'hall' ? 3 : 2.2) * 0.95, 0]}
      size={[w + 0.7, 0.18, 0.3]}
      colour={roofTrim}
    />,
  );
  // Level 2: a chimney (a flowerpot, upside down).
  if (level >= 2) {
    parts.push(
      pot ? (
        <Block
          key="chimney"
          at={[w * 0.3, height + 0.6, -d * 0.15]}
          size={[1, 1.9, 1]}
          colour="#b8643a"
          model={pot}
        />
      ) : (
        <Post
          key="chimney"
          at={[w * 0.3, height + 0.6, -d * 0.15]}
          radius={0.55}
          top={0.4}
          height={1.9}
          colour="#b8643a"
        />
      ),
    );
  }
  // Level 3: a turret with a flag.
  if (level >= 3) {
    parts.push(
      <group key="turret" position={[-w / 2 + 0.6, 0, d / 2 - 0.6]}>
        <Post at={[0, 0, 0]} radius={0.9} height={height + 2.2} colour={style.wall} />
        {cap ? (
          <Block at={[0, height + 2.2, 0]} size={[1.1, 1.8, 1.1]} colour={roof} model={cap} />
        ) : (
          <Post at={[0, height + 2.2, 0]} radius={1.1} top={0.05} height={1.8} colour={roof} />
        )}
        <Post at={[0, height + 4, 0]} radius={0.05} height={1.6} colour="#4a3426" />
        <Block at={[0.45, height + 5.2, 0]} size={[0.9, 0.5, 0.05]} colour={style.trim} />
      </group>,
    );
  }
  // Level 4 (or a fully raised building): a gilded vane on the ridge and lanterns by the door.
  if (level >= 4 || (style.shape === 'hall' && level >= 2)) {
    parts.push(
      <group key="vane" position={[0, height + (style.shape === 'hall' ? 3 : 2.2), 0]}>
        <Post at={[0, 0, 0]} radius={0.06} height={1.6} colour="#d9aa4c" />
        <Block at={[0, 1.5, 0]} size={[1, 0.1, 0.25]} colour="#ffd860" emissive="#a07020" />
      </group>,
    );
    for (const sx of [-1, 1]) {
      parts.push(
        <Post
          key={`lamp${sx}`}
          at={[sx * 1.2, 0, d / 2 + 0.9]}
          radius={0.06}
          height={1.4}
          colour="#3a2c1e"
        />,
      );
      parts.push(
        <Block
          key={`lampg${sx}`}
          at={[sx * 1.2, 1.5, d / 2 + 0.9]}
          size={[0.3, 0.35, 0.3]}
          colour="#fff0b0"
          emissive="#ffb84a"
          model={lantern && lanternGlass}
          modelScale={one}
        />,
      );
      if (lantern && lanternGlass)
        parts.push(
          <Block
            key={`lampf${sx}`}
            at={[sx * 1.2, 1.5, d / 2 + 0.9]}
            size={one}
            colour="#3a2c1e"
            model={lantern}
          />,
        );
    }
  }
  return <group>{parts}</group>;
}

/** Each building's yard things, more of them with each level. */
function YardThings({
  id,
  w,
  d,
  level,
  style,
}: {
  id: BuildingId;
  w: number;
  d: number;
  level: number;
  style: Style;
}) {
  const out: ReactNode[] = [];
  const front = d / 2 - 0.9;
  const count = (n: number) => Array.from({ length: n }, (_, i) => i);
  switch (id) {
    case 'nursery':
      count(level * 2).forEach((i) => {
        const x = -w / 2 + 1 + (i % 6) * ((w - 2) / 5);
        const z = front + 1.4 + Math.floor(i / 6) * 0.9;
        out.push(
          <Block key={`tray${i}`} at={[x, 0.15, z]} size={[1.1, 0.3, 0.7]} colour="#7a5232" />,
        );
        out.push(
          <Post
            key={`sprout${i}`}
            at={[x, 0.3, z]}
            radius={0.18}
            top={0.02}
            height={0.6}
            colour="#7ad36a"
          />,
        );
      });
      break;
    case 'nectarGarden':
      count(level * 2 + 1).forEach((i) => {
        const x = -w / 2 + 1.2 + (i % 7) * ((w - 2.4) / 6);
        const z = -d / 2 + 1.5 + Math.floor(i / 7) * 1.6;
        const colours = ['#ff7aa8', '#ffd040', '#b07aff', '#ff9a3a'];
        out.push(
          <Post key={`stem${i}`} at={[x, 0, z]} radius={0.06} height={1.4} colour="#4a8a3a" />,
        );
        out.push(
          <Post
            key={`bloom${i}`}
            at={[x, 1.3, z]}
            radius={0.45}
            top={0.15}
            height={0.35}
            colour={colours[i % 4]}
          />,
        );
      });
      count(level).forEach((i) => {
        out.push(
          <Block
            key={`trough${i}`}
            at={[-w / 4 + i * 2.4, 0.3, front]}
            size={[2, 0.6, 0.8]}
            colour="#8a6a4a"
          />,
        );
        out.push(
          <Block
            key={`nectar${i}`}
            at={[-w / 4 + i * 2.4, 0.62, front]}
            size={[1.8, 0.05, 0.6]}
            colour="#ffc84a"
            emissive="#a07010"
          />,
        );
      });
      break;
    case 'restWard':
      count(level * 2).forEach((i) => {
        const x = -w / 2 + 1 + (i % 4) * ((w - 2) / 3);
        out.push(
          <mesh
            key={`moss${i}`}
            position={[x, 0.1, front + 1.3 + Math.floor(i / 4) * 1]}
            scale={[1, 0.45, 0.7]}
            castShadow
          >
            <sphereGeometry args={[0.6, 12, 8]} />
            <meshStandardMaterial color="#6aa85a" roughness={1} />
          </mesh>,
        );
      });
      break;
    case 'drillYard':
      count(level * 2).forEach((i) => {
        const x = -w / 2 + 1.2 + i * ((w - 2.4) / Math.max(1, level * 2 - 1));
        out.push(
          <Post
            key={`cone${i}`}
            at={[x, 0, front + 1.2]}
            radius={0.3}
            top={0.02}
            height={0.8}
            colour={i % 2 ? '#ff8a2a' : '#ffffff'}
          />,
        );
      });
      break;
    case 'sparringRing':
      count(level + 1).forEach((i) => {
        const x = -w / 2 + 1.5 + i * ((w - 3) / Math.max(1, level));
        out.push(
          <Post
            key={`dummyp${i}`}
            at={[x, 0, front + 1.2]}
            radius={0.08}
            height={1.3}
            colour="#5a4030"
          />,
        );
        out.push(
          <Post
            key={`dummy${i}`}
            at={[x, 0.7, front + 1.2]}
            radius={0.35}
            height={0.9}
            colour="#d8b860"
          />,
        );
        out.push(
          <Block
            key={`dummyarm${i}`}
            at={[x, 1.25, front + 1.2]}
            size={[1, 0.15, 0.15]}
            colour="#d8b860"
          />,
        );
      });
      break;
    case 'carryYard':
      count(level * 3).forEach((i) => {
        const x = -w / 2 + 1 + (i % 5) * 0.9;
        const y = 0.25 + Math.floor(i / 5) * 0.45;
        out.push(
          <Block
            key={`sack${i}`}
            at={[x, y, front + 1.2]}
            size={[0.8, 0.45, 0.6]}
            colour="#c8b080"
          />,
        );
      });
      break;
    case 'tradingPost':
      count(2 + level).forEach((i) => {
        out.push(
          <Block
            key={`crate${i}`}
            at={[w / 2 - 1 - (i % 3) * 1, 0.4 + Math.floor(i / 3) * 0.8, front + 1.3]}
            size={[0.8, 0.8, 0.8]}
            colour="#a07a4a"
          />,
        );
      });
      break;
    case 'shipHold':
      count(2 + level * 2).forEach((i) => {
        out.push(
          <Post
            key={`barrel${i}`}
            at={[-w / 2 + 0.8 + i * 0.9, 0, front + 1.2]}
            radius={0.38}
            height={0.9}
            colour="#7a5232"
          />,
        );
      });
      break;
    default:
      // A kind's hall flies its kind's banner either side of the door.
      if (id.endsWith('Hall')) {
        const kind = id.replace('Hall', '');
        for (const sx of [-1, 1]) {
          out.push(
            <Post
              key={`pole${sx}`}
              at={[sx * (w / 2 - 0.4), 0, d / 2 + 0.6]}
              radius={0.06}
              height={3.4}
              colour="#4a3426"
            />,
          );
          out.push(
            <Block
              key={`flag${sx}`}
              at={[sx * (w / 2 - 0.4), 2.6, d / 2 + 0.62]}
              size={[0.8, 1.4, 0.04]}
              colour={KIND_TINT[kind] ?? style.trim}
            />,
          );
        }
      }
  }
  return <group>{out}</group>;
}

/** An open yard: a low fence round the plot and a small hut at the back. */
function Yard({
  kind,
  w,
  d,
  level,
  style,
  roof,
}: {
  kind: BuildingId;
  w: number;
  d: number;
  level: number;
  style: Style;
  roof: string;
}) {
  const out: ReactNode[] = [];
  const posts = Math.round((w + d) / 1.2);
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    // Round three sides; the south side is left open as the way in.
    const per = w * 2 + d * 2;
    let along = t * (w + d * 2);
    let x: number;
    let z: number;
    if (along < d) {
      x = -w / 2;
      z = d / 2 - along;
    } else if ((along -= d) < w) {
      x = -w / 2 + along;
      z = -d / 2;
    } else {
      along -= w;
      x = w / 2;
      z = -d / 2 + along;
    }
    void per;
    out.push(<Post key={`fp${i}`} at={[x, 0, z]} radius={0.08} height={0.9} colour={style.trim} />);
  }
  out.push(<Block key="railw" at={[-w / 2, 0.7, 0]} size={[0.1, 0.1, d]} colour={style.trim} />);
  out.push(<Block key="raile" at={[w / 2, 0.7, 0]} size={[0.1, 0.1, d]} colour={style.trim} />);
  out.push(<Block key="railn" at={[0, 0.7, -d / 2]} size={[w, 0.1, 0.1]} colour={style.trim} />);
  out.push(
    <group key="hut" position={[w / 2 - 2, 0, -d / 2 + 1.6]}>
      {kind === 'sparringRing' ? (
        <RingTent level={level} trim={style.trim} />
      ) : kind === 'carryYard' ? (
        <HaulShed level={level} trim={style.trim} roof={roof} />
      ) : (
        <LapTower level={level} wall={style.wall} trim={style.trim} roof={roof} />
      )}
    </group>,
  );
  out.push(
    <Block key="earth" at={[0, 0.02, 0]} size={[w - 0.2, 0.04, d - 0.2]} colour="#b89a6a" />,
  );
  return <group>{out}</group>;
}

/** The Drill Yard's lap tower: tall and narrow, a stopwatch face, a flag that rises with rank. */
function LapTower({
  level,
  wall,
  trim,
  roof,
}: {
  level: number;
  wall: string;
  trim: string;
  roof: string;
}) {
  const high = 3.2 + Math.min(level, 3) * 0.5;
  return (
    <group>
      <Block at={[0, high / 2, 0]} size={[1.8, high, 1.8]} colour={wall} />
      <Block at={[0, 0.9, 0.91]} size={[0.7, 1.6, 0.04]} colour="#5a3a22" />
      {[0.25, high - 0.2].map((y) => (
        <Block key={y} at={[0, y, 0]} size={[1.95, 0.15, 1.95]} colour={trim} />
      ))}
      {/* The stopwatch: a white face and its hand, on the front near the top. */}
      <mesh position={[0, high - 0.8, 0.92]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.5, 0.5, 0.06, 20]} />
        <meshStandardMaterial color="#f4ecd8" />
      </mesh>
      <Block at={[0.1, high - 0.65, 0.96]} size={[0.06, 0.35, 0.02]} colour="#2a1a10" />
      <Post at={[0, high - 0.1 + 0.42, 0.92]} radius={0.1} height={0.2} colour={trim} />
      <Post at={[0, high, 0]} radius={1.35} top={0.05} height={1.3} colour={roof} sides={4} />
      <Post at={[0, high + 1.2, 0]} radius={0.04} height={1.4} colour="#3a2c1e" />
      <Block
        at={[0.35, high + 2.3 - (3 - Math.min(level, 3)) * 0.25, 0]}
        size={[0.7, 0.4, 0.03]}
        colour="#d8402a"
      />
    </group>
  );
}

/** The Sparring Ring's pavilion: a round striped tent with a pennant. */
function RingTent({ level, trim }: { level: number; trim: string }) {
  const stripes = 8;
  const r = 1.5 + Math.min(level, 3) * 0.1;
  return (
    <group>
      {Array.from({ length: stripes }, (_, i) => (
        <mesh key={i} position={[0, 0.9, 0]} rotation={[0, (i / stripes) * Math.PI * 2, 0]}>
          <cylinderGeometry args={[r, r, 1.8, 3, 1, true, 0, (Math.PI * 2) / stripes]} />
          <meshStandardMaterial color={i % 2 ? '#f4ecd8' : trim} side={2} />
        </mesh>
      ))}
      <Post at={[0, 1.8, 0]} radius={r + 0.15} top={0.05} height={1.6} colour={trim} sides={16} />
      <Block at={[0, 0.8, r - 0.02]} size={[0.8, 1.6, 0.05]} colour="#3a2214" />
      <Post at={[0, 3.3, 0]} radius={0.04} height={1} colour="#3a2c1e" />
      <mesh position={[0.3, 4.05, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.18, 0.6, 3]} />
        <meshStandardMaterial color="#f0c040" />
      </mesh>
    </group>
  );
}

/** The Carry Yard's haul shed: open-fronted, crates inside, a hoist arm with a sack on its rope. */
function HaulShed({ level, trim, roof }: { level: number; trim: string; roof: string }) {
  return (
    <group>
      {[-1.4, 1.4].flatMap((x) =>
        [-0.9, 0.9].map((z) => (
          <Post key={`${x}${z}`} at={[x, 0, z]} radius={0.1} height={2.4} colour={trim} />
        )),
      )}
      <Block at={[0, 1.2, -1]} size={[3, 2.4, 0.15]} colour="#a08060" />
      <mesh position={[0, 2.55, 0]} rotation={[0.18, 0, 0]} castShadow>
        <boxGeometry args={[3.4, 0.15, 2.6]} />
        <meshStandardMaterial color={roof} />
      </mesh>
      {Array.from({ length: 2 + Math.min(level, 3) }, (_, i) => (
        <Block
          key={i}
          at={[-0.9 + (i % 3) * 0.75, 0.3 + Math.floor(i / 3) * 0.6, -0.4]}
          size={[0.6, 0.6, 0.6]}
          colour={i % 2 ? '#b8905a' : '#a07848'}
        />
      ))}
      {/* The hoist: a post, an arm out over the yard, a rope and a sack. */}
      <Post at={[-1.9, 0, 1.2]} radius={0.1} height={3.4} colour="#5a3a22" />
      <Block at={[-1.2, 3.3, 1.2]} size={[1.6, 0.14, 0.14]} colour="#5a3a22" />
      <Post at={[-0.5, 2.1, 1.2]} radius={0.02} height={1.2} colour="#c8b080" />
      <mesh position={[-0.5, 1.85, 1.2]} scale={[1, 1.2, 1]}>
        <sphereGeometry args={[0.28, 8, 6]} />
        <meshStandardMaterial color="#c8b080" roughness={1} />
      </mesh>
    </group>
  );
}

/** The Thornling Kiln: a green clay mound with a glowing mouth. */
function ThornKilnShape() {
  return (
    <group>
      <mesh position={[0, 1.6, 0]} scale={[1, 0.9, 1]} castShadow>
        <sphereGeometry args={[2.6, 16, 12]} />
        <meshStandardMaterial color="#5f8a4a" roughness={0.9} />
      </mesh>
      <Block at={[0, 1, 2.3]} size={[1.4, 1.2, 0.5]} colour="#2a1a10" emissive="#7aff5a" />
      <Post at={[0.8, 3.6, -0.6]} radius={0.5} top={0.35} height={1.6} colour="#4a6a3a" />
    </group>
  );
}

/** The Trading Post: a cottage with a striped awning over a counter. */
function StallFront({ w, d, trim }: { w: number; d: number; trim: string }) {
  const stripes = 7;
  return (
    <group position={[0, 0, d / 2 + 0.9]}>
      <Block at={[0, 0.5, 0.4]} size={[w * 0.6, 1, 0.8]} colour="#a07a4a" />
      {Array.from({ length: stripes }, (_, i) => (
        <Block
          key={i}
          at={[-w * 0.35 + (i + 0.5) * ((w * 0.7) / stripes), 2.5, 0.2]}
          size={[(w * 0.7) / stripes, 0.12, 1.8]}
          colour={i % 2 ? '#fff4e0' : trim}
        />
      ))}
      <Post at={[-w * 0.33, 0, 1]} radius={0.07} height={2.5} colour="#5a4030" />
      <Post at={[w * 0.33, 0, 1]} radius={0.07} height={2.5} colour="#5a4030" />
    </group>
  );
}

/** A run-down plot: tumbled walls, a fallen beam, and weeds through it all. */
function Ruin({ w, d, seed }: { w: number; d: number; seed: number }) {
  const masonry = usePiece('masonry', 'garden');
  const rubble = usePiece('rubble', 'garden');
  const pieces = useMemo(() => {
    // A fresh generator each time, so the same ruin comes out when the models arrive.
    let s = seed * 9301 + 49297;
    const rand = (): number => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    const out: ReactNode[] = [];
    const runs: [number, number, number, number][] = [
      [-w / 2, -d / 2, w / 2, -d / 2],
      [-w / 2, -d / 2, -w / 2, d / 2],
      [w / 2, -d / 2, w / 2, d / 2 - 1],
    ];
    runs.forEach(([x0, z0, x1, z1], r) => {
      const n = 5;
      for (let i = 0; i < n; i++) {
        if (rand() < 0.25) continue;
        const t = (i + 0.5) / n;
        const h = 0.4 + rand() * 1.6;
        out.push(
          <Block
            key={`w${r}${i}`}
            at={[x0 + (x1 - x0) * t, h / 2, z0 + (z1 - z0) * t]}
            size={[x0 === x1 ? 0.5 : (x1 - x0) / n - 0.1, h, z0 === z1 ? 0.5 : (z1 - z0) / n - 0.1]}
            colour={rand() < 0.5 ? '#9a9088' : '#8a7e72'}
            model={masonry}
          />,
        );
      }
    });
    out.push(
      <Block key="beam" at={[0, 0.7, 0]} size={[w * 0.8, 0.3, 0.35]} colour="#6a5040" turn={0.5} />,
    );
    for (let i = 0; i < 12; i++) {
      const x = (rand() - 0.5) * w;
      const z = (rand() - 0.5) * d;
      out.push(
        <Post
          key={`weed${i}`}
          at={[x, 0, z]}
          radius={0.25 + rand() * 0.2}
          top={0.02}
          height={0.6 + rand() * 0.8}
          colour={rand() < 0.5 ? '#5a8a3a' : '#7a9a4a'}
          sides={5}
        />,
      );
    }
    for (let i = 0; i < 6; i++) {
      out.push(
        <Block
          key={`rub${i}`}
          at={[(rand() - 0.5) * w, 0.15, (rand() - 0.5) * d]}
          size={[0.6, 0.3, 0.5]}
          colour="#8a8078"
          turn={rand() * 3}
          model={rubble}
        />,
      );
    }
    return out;
  }, [w, d, seed, masonry, rubble]);
  return <group>{pieces}</group>;
}

/** A cleared lot: levelled earth, stakes and string, and a sign. */
function Lot({ w, d }: { w: number; d: number }) {
  const marker = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (marker.current) {
      marker.current.position.y = 3.2 + Math.sin(clock.elapsedTime * 2) * 0.25;
      marker.current.rotation.y = clock.elapsedTime * 1.2;
    }
  });
  return (
    <group>
      <Block at={[0, 0.03, 0]} size={[w, 0.06, d]} colour="#a88a5a" />
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sz]) => (
        <Post
          key={`${sx}${sz}`}
          at={[(sx * w) / 2, 0, (sz * d) / 2]}
          radius={0.08}
          height={1}
          colour="#d8c8a0"
        />
      ))}
      <Block at={[0, 0.85, -d / 2]} size={[w, 0.03, 0.03]} colour="#f0f0f0" />
      <Block at={[0, 0.85, d / 2]} size={[w, 0.03, 0.03]} colour="#f0f0f0" />
      <Block at={[-w / 2, 0.85, 0]} size={[0.03, 0.03, d]} colour="#f0f0f0" />
      <Block at={[w / 2, 0.85, 0]} size={[0.03, 0.03, d]} colour="#f0f0f0" />
      <Post at={[w / 2 - 1, 0, d / 2 + 0.6]} radius={0.08} height={1.4} colour="#6a4a2a" />
      <Block at={[w / 2 - 1, 1.5, d / 2 + 0.62]} size={[1.4, 0.8, 0.08]} colour="#e8d8b0" />
      <group ref={marker} position={[0, 3.2, 0]}>
        <mesh>
          <octahedronGeometry args={[0.5]} />
          <meshStandardMaterial color="#ffd860" emissive="#c89020" emissiveIntensity={0.8} />
        </mesh>
      </group>
    </group>
  );
}

const WORKER_KINDS = ['ember', 'dew', 'stone', 'spark', 'thorn'] as const;

/** A Sproutling on the boards, swinging a hammer: a plain little figure, its arm on a pivot. */
function Hammerer({ at, tint, arm }: { at: V3; tint: string; arm: RefObject<Group | null> }) {
  return (
    // A little larger than in the field, so the work reads from across the grounds.
    <group position={at as [number, number, number]} scale={1.4}>
      <mesh position={[0, 0.32, 0]} scale={[1, 1.15, 1]} castShadow>
        <sphereGeometry args={[0.26, 10, 8]} />
        <meshStandardMaterial color={tint} roughness={0.7} />
      </mesh>
      <Post at={[0, 0.6, 0]} radius={0.025} height={0.22} colour="#3a6a2a" />
      <mesh position={[0.08, 0.84, 0]} rotation={[0, 0, -0.6]} scale={[1.6, 0.35, 0.8]}>
        <sphereGeometry args={[0.08, 6, 4]} />
        <meshStandardMaterial color="#7ad36a" roughness={0.7} />
      </mesh>
      {[-0.08, 0.08].map((x) => (
        <mesh key={x} position={[x, 0.42, 0.22]}>
          <sphereGeometry args={[0.045, 6, 4]} />
          <meshStandardMaterial color="#fffaf0" />
        </mesh>
      ))}
      {/* The hammer arm, pivoting at the shoulder: raised, then brought down on the board. */}
      <group ref={arm} position={[0.24, 0.4, 0.05]}>
        <Block at={[0, -0.02, 0.16]} size={[0.08, 0.08, 0.34]} colour={tint} />
        <Block at={[0, 0.02, 0.36]} size={[0.05, 0.05, 0.3]} colour="#7a5230" />
        <Block at={[0, -0.04, 0.5]} size={[0.1, 0.18, 0.12]} colour="#6a6a72" />
      </group>
    </group>
  );
}

/**
 * Scaffolding round a building going up (or a level being added), with the work shown: the
 * frame rises from the footings when the site appears (unless `settled`), Sproutlings hammer on
 * its boards, and a crane turns over it with a load swaying from its hook.
 */
function Scaffold({
  w,
  d,
  height,
  seed = 0,
  settled = false,
}: {
  w: number;
  d: number;
  height: number;
  seed?: number;
  settled?: boolean;
}) {
  const frame = useRef<Group>(null);
  const jib = useRef<Group>(null);
  const load = useRef<Group>(null);
  const arms = [useRef<Group>(null), useRef<Group>(null), useRef<Group>(null)];
  const clock = useRef(settled ? SITE_RISE : 0);
  const hw = w / 2 + 0.5;
  const hd = d / 2 + 0.5;
  const boards: number[] = [];
  for (let y = 1.2; y < height; y += 1.6) boards.push(y);
  // Two hammerers, or three on a wide building, on the front boards.
  const workers = (w > 6 ? [-0.3, 0.05, 0.35] : [-0.22, 0.25]).map((f, i) => ({
    x: f * w,
    y: boards[Math.min(boards.length - 1, i % 2)] + 0.06,
    tint: KIND_TINT[WORKER_KINDS[(seed + i) % WORKER_KINDS.length]],
    phase: (seed * 0.37 + i * 0.41) % 1,
  }));
  useFrame((_, dt) => {
    clock.current += Math.min(dt, 0.1);
    const t = clock.current;
    if (frame.current) frame.current.scale.y = siteRise(t);
    const swing = craneSwing(t + seed);
    if (jib.current) jib.current.rotation.y = swing.jib;
    if (load.current) load.current.rotation.x = swing.load;
    workers.forEach((worker, i) => {
      const arm = arms[i].current;
      if (arm) arm.rotation.x = siteRise(t) < 1 ? 0 : hammerSwing(t, worker.phase);
    });
  });
  const mastX = -hw - 0.9;
  const mastZ = -hd + 0.4;
  const mastH = height + 2.4;
  const reach = w + 1.6;
  return (
    <group>
      <group ref={frame}>
        {[-hw, 0, hw].flatMap((x) =>
          [-hd, hd].map((z) => (
            <Post key={`p${x}${z}`} at={[x, 0, z]} radius={0.09} height={height} colour="#c8a060" />
          )),
        )}
        {boards.flatMap((y) => [
          <Block key={`bs${y}`} at={[0, y, hd]} size={[w + 1, 0.12, 0.6]} colour="#b08850" />,
          <Block key={`bn${y}`} at={[0, y, -hd]} size={[w + 1, 0.12, 0.6]} colour="#b08850" />,
        ])}
        {/* Cross braces on the front, so it reads as scaffolding from afar. */}
        {[-1, 1].map((side) => (
          <mesh
            key={`brace${side}`}
            position={[(side * hw) / 2, height / 2, hd + 0.02]}
            rotation={[0, 0, side * Math.atan2(hw, height)]}
          >
            <boxGeometry args={[0.07, Math.hypot(hw, height) * 0.98, 0.07]} />
            <meshStandardMaterial color="#c8a060" roughness={0.85} />
          </mesh>
        ))}
        <Block
          at={[-w * 0.2, height * 0.5, hd + 0.05]}
          size={[w * 0.4, height * 0.6, 0.04]}
          colour="#d8c8a8"
        />
        {workers.map((worker, i) => (
          <Hammerer key={i} at={[worker.x, worker.y, hd - 0.15]} tint={worker.tint} arm={arms[i]} />
        ))}
      </group>
      {/* The crane: a lattice mast at the back corner, its jib turning over the building. */}
      <Post at={[mastX, 0, mastZ]} radius={0.16} height={mastH} colour="#d8a030" sides={4} />
      <Block at={[mastX, 0.15, mastZ]} size={[1.2, 0.3, 1.2]} colour="#8a8a90" />
      <group ref={jib} position={[mastX, mastH, mastZ]}>
        <Block at={[reach / 2 - 0.6, 0, 0]} size={[reach, 0.22, 0.22]} colour="#d8a030" />
        <Block at={[-1.1, -0.1, 0]} size={[0.8, 0.5, 0.6]} colour="#8a8a90" />
        <Post at={[0, 0, 0]} radius={0.05} height={0.9} colour="#d8a030" sides={4} />
        <group ref={load} position={[reach - 1.2, 0, 0]}>
          <Post at={[0, -2.2, 0]} radius={0.02} height={2.2} colour="#3a3a3a" sides={4} />
          <Block at={[0, -2.45, 0]} size={[0.9, 0.5, 0.6]} colour="#a07a4a" />
        </group>
      </group>
      {[0, 1, 2].map((i) => (
        <Block
          key={`crate${i}`}
          at={[-w / 2 + 0.6 + i * 0.9, 0.35, d / 2 + 1.2]}
          size={[0.7, 0.7, 0.7]}
          colour="#a07a4a"
          turn={i * 0.4}
        />
      ))}
    </group>
  );
}

/** A ring of dust thrown out as a finished building springs up on the tour. */
function DustPuff({ w, d }: { w: number; d: number }) {
  const ring = useRef<Group>(null);
  const clock = useRef(0);
  useFrame((_, dt) => {
    clock.current += Math.min(dt, 0.1);
    const g = ring.current;
    if (!g) return;
    const u = Math.min(1, clock.current / 0.9);
    g.scale.setScalar(1 + u * 0.6);
    g.visible = u < 1;
    g.children.forEach((child) => {
      const mesh = child as Mesh;
      (mesh.material as MeshStandardMaterial).opacity = 0.7 * (1 - u);
    });
  });
  const puffs = 14;
  return (
    <group ref={ring}>
      {Array.from({ length: puffs }, (_, i) => {
        const a = (i / puffs) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * (w / 2 + 0.6), 0.4, Math.sin(a) * (d / 2 + 0.6)]}
            scale={[1, 0.7, 1]}
          >
            <sphereGeometry args={[0.55, 8, 6]} />
            <meshStandardMaterial color="#e8dcc4" transparent opacity={0.7} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * A building just finished, on the tour of what was built: its site for a moment, then the
 * building in its new look, springing up with a puff of dust and a fanfare.
 */
function Reveal({
  w,
  d,
  draw,
  look,
}: {
  w: number;
  d: number;
  draw: (look: PlotLook, settled: boolean) => ReactNode;
  look: PlotLook;
}) {
  const [built, setBuilt] = useState(false);
  const spring = useRef<Group>(null);
  const clock = useRef(0);
  useFrame((_, dt) => {
    clock.current += Math.min(dt, 0.1);
    const pop = revealPop(clock.current);
    if (pop.built && !built) {
      setBuilt(true);
      audio.play('bridgeBuilt');
    }
    spring.current?.scale.set(pop.sx, pop.sy, pop.sx);
  });
  const before: PlotLook = { stage: 'site', level: look.level - 1, next: look.level };
  return (
    <group>
      <group ref={spring}>{draw(built ? look : before, true)}</group>
      {built && <DustPuff w={w} d={d} />}
    </group>
  );
}

const BED_COLOURS = ['#ff7aa8', '#ffd040', '#b07aff', '#ff9a3a', '#ffffff', '#7ab0ff'];
/** A gravel apron before the door and a flower bed either side: a building someone keeps. */
function FrontGarden({ w, d, seed }: { w: number; d: number; seed: number }) {
  const flowers: ReactNode[] = [];
  for (const side of [-1, 1]) {
    const cx = side * (w / 2 - 1.4);
    flowers.push(
      <Block
        key={`bed${side}`}
        at={[cx, 0.08, d / 2 + 0.7]}
        size={[2.2, 0.16, 0.9]}
        colour="#5a3e2a"
      />,
    );
    for (let i = 0; i < 5; i++) {
      const x = cx - 0.85 + i * 0.42;
      const z = d / 2 + 0.6 + (i % 2) * 0.25;
      const h = 0.3 + ((i + seed) % 3) * 0.1;
      flowers.push(
        <Post key={`s${side}${i}`} at={[x, 0.16, z]} radius={0.03} height={h} colour="#4a8a3a" />,
        <mesh key={`f${side}${i}`} position={[x, 0.18 + h, z]} scale={[1, 0.7, 1]}>
          <sphereGeometry args={[0.13, 7, 5]} />
          <meshStandardMaterial
            color={BED_COLOURS[(i + seed * 2 + (side > 0 ? 3 : 0)) % BED_COLOURS.length]}
            roughness={0.7}
          />
        </mesh>,
      );
    }
  }
  return (
    <group>
      <Block at={[0, 0.02, d / 2 + 1]} size={[2.2, 0.04, 2]} colour="#c8b896" />
      {flowers}
    </group>
  );
}

/** One plot, drawn as it stands. */
export function BuildingMesh({
  id,
  plot,
  look,
  roof,
  roofTrim,
  seed,
  reveal = false,
}: {
  id: BuildingId;
  plot: Plot;
  look: PlotLook;
  roof: string;
  roofTrim: string;
  seed: number;
  /** Just finished, on the homecoming's tour: shown as its site, then springing up. */
  reveal?: boolean;
}) {
  const style = STYLES[id];
  const { w, d } = plot;
  const lowGraphics = useGameStore((state) => state.settings.graphics === 'low');
  const home = useModelParts('home-parts', !lowGraphics);
  const garden = useModelParts('garden-props', !lowGraphics);
  const pieces = useMemo(() => ({ home, garden }), [home, garden]);
  const draw = (look: PlotLook, settled: boolean): ReactNode => {
    const shown = look.stage === 'built' || look.stage === 'site' ? look.level : 0;
    if (look.stage === 'ruin') return <Ruin w={w} d={d} seed={seed} />;
    if (look.stage === 'lot') return <Lot w={w} d={d} />;
    if (shown === 0) {
      // A first build under way: the footings and half-raised walls, in scaffolding.
      return (
        <group>
          <Block at={[0, 0.15, 0]} size={[w, 0.3, d]} colour="#9a9088" />
          <Block at={[0, 0.9, -d / 2 + 0.2]} size={[w, 1.2, 0.4]} colour={style.wall} />
          <Block at={[-w / 2 + 0.2, 0.7, 0]} size={[0.4, 0.8, d]} colour={style.wall} />
          <Scaffold w={w} d={d} height={3.4} seed={seed} settled={settled} />
        </group>
      );
    }
    const inner =
      style.shape === 'yard' ? (
        <Yard kind={id} w={w} d={d} level={shown} style={style} roof={roof} />
      ) : style.shape === 'kiln' ? (
        <ThornKilnShape />
      ) : SILHOUETTES[style.shape] ? (
        (() => {
          const Shape = SILHOUETTES[style.shape] as (props: SilhouetteProps) => ReactNode;
          return (
            <Shape w={w} d={d} level={shown} wall={style.wall} trim={style.trim} roof={roof} />
          );
        })()
      ) : (
        <group>
          <House
            w={w - 0.4}
            d={style.shape === 'stall' ? d - 2 : d - 0.6}
            level={shown}
            style={style}
            roof={roof}
            roofTrim={roofTrim}
          />
          {style.shape === 'stall' && <StallFront w={w} d={d - 2} trim={style.trim} />}
        </group>
      );
    return (
      <group>
        {inner}
        <YardThings id={id} w={w} d={d} level={shown} style={style} />
        {look.stage === 'built' && <FrontGarden w={w} d={d} seed={seed} />}
        {look.stage === 'built' && (
          <Signboard
            at={[-w / 2 - 0.9, 0, d / 2 + 0.3]}
            name={BUILDINGS[id].name}
            rank={rankName(id, look.level)}
            trim={style.trim}
          />
        )}
        {look.stage === 'site' && (
          <Scaffold
            w={w}
            d={d}
            height={2.6 * Math.min(2, shown + 1) + 1.5}
            seed={seed}
            settled={settled}
          />
        )}
      </group>
    );
  };
  return (
    <PiecesContext.Provider value={pieces}>
      <group position={[plot.x, 0, plot.z]}>
        {reveal && look.stage === 'built' ? (
          <Reveal w={w} d={d} look={look} draw={draw} />
        ) : (
          draw(look, false)
        )}
      </group>
    </PiecesContext.Provider>
  );
}
