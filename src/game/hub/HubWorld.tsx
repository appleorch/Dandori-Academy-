import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef, type MutableRefObject } from 'react';
import {
  Color,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Group,
  type Mesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CampaignState } from '../campaign/campaign';
import { cosmeticById, type BuildingId } from '../campaign/homeBase';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import { CaptainMesh, type WardenSource } from '../rendering/CaptainMesh';
import { ClockModel } from '../rendering/GreatClock';
import { useModelParts, type ModelParts } from '../rendering/models/modelParts';
import { useGameStore } from '../core/gameStore';
import { KitMeshes } from '../rendering/KitMeshes';
import { Terrain } from '../rendering/Terrain';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import { Block, BuildingMesh, KIND_TINT, Post } from './BuildingMesh';
import { Decor } from './Decor';
import {
  AREA_GATES,
  areaOpen,
  BANNERS,
  bannerStates,
  HUB_LEVEL,
  LANDMARKS,
  PLOTS,
  plotFor,
  plotLook,
  RESIDENTS,
  type AreaId,
  type HubTarget,
  type ResidentId,
} from './layout';
import type { HubWalker } from './walk';

/** Colours for each section's banner. */
const SECTION_COLOURS = ['#4f9a46', '#c86a3a', '#8a5a3a', '#6a8ad8', '#d8902a'];

/** Where the camera sits from what it watches, and how high. */
const CAMERA_BACK = 21;
const CAMERA_UP = 24;

/** The lake and the pond: a bright, slightly see-through surface over the ground. */
function Water() {
  const surface = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (surface.current)
      surface.current.position.y = 0.06 + Math.sin(clock.elapsedTime * 0.8) * 0.02;
  });
  return (
    <group>
      <mesh ref={surface} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, -60]} receiveShadow>
        <planeGeometry args={[200, 36]} />
        <meshStandardMaterial
          color="#4a90b8"
          roughness={0.25}
          metalness={0.1}
          transparent
          opacity={0.88}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 46]}>
        <planeGeometry args={[12, 6]} />
        <meshStandardMaterial color="#4a90b8" roughness={0.25} transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

/** The pier out over the lake, and the expedition's ship moored beside it with its globe on deck. */
function Dock({ onPick }: { onPick: (e: ThreeEvent<MouseEvent>) => void }) {
  const ship = useRef<Group>(null);
  const globe = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ship.current) {
      ship.current.position.y = Math.sin(t * 0.9) * 0.12;
      ship.current.rotation.z = Math.sin(t * 0.7) * 0.025;
    }
    if (globe.current) globe.current.rotation.y = t * 0.4;
  });
  const { pier, ship: hull } = LANDMARKS;
  const lowGraphics = useGameStore((state) => state.settings.graphics === 'low');
  // The modelled ship (art/scripts/home_parts.py): planked hull, rail, cabin, mast and sail.
  const model = useModelParts('home-parts', !lowGraphics);
  const SHIP = [
    ['hull', '#7a4a2a'],
    ['deck', '#c8a070'],
    ['cabin', '#e8d4b0'],
    ['roof', '#a0583a'],
    ['mast', '#5a3a22'],
    ['sail', '#f4ecd8'],
    ['flag', '#c8432f'],
    ['stand', '#d9aa4c'],
    ['detail', '#ffffff'],
  ] as const;
  const shipParts = SHIP.map(([name, colour]) => [model?.[`ship-${name}`], colour] as const);
  const modelledShip = shipParts.every(([geometry]) => geometry);
  return (
    <group>
      <group position={[pier.x, 0, pier.z]}>
        {Array.from({ length: 9 }, (_, i) => (
          <Block
            key={i}
            at={[0, 0.35, -pier.d / 2 + 0.5 + i]}
            size={[pier.w, 0.18, 0.9]}
            colour={i % 2 ? '#a07a52' : '#94704a'}
          />
        ))}
        {[-1, 1].map((sx) =>
          [-3, 1, 4].map((z) => (
            <Post
              key={`${sx}${z}`}
              at={[(sx * pier.w) / 2, -0.5, z]}
              radius={0.18}
              height={1.4}
              colour="#6a4a2a"
            />
          )),
        )}
      </group>
      <group ref={ship} position={[hull.x, 0, hull.z]} onClick={onPick}>
        {modelledShip ? (
          shipParts.map(([geometry, colour], i) => (
            <mesh key={i} geometry={geometry} castShadow={i !== 8}>
              <meshStandardMaterial
                vertexColors
                color={colour}
                roughness={i === 7 ? 0.3 : 0.85}
                metalness={i === 7 ? 0.6 : 0}
                side={i === 5 || i === 6 ? 2 : 0}
              />
            </mesh>
          ))
        ) : (
          <>
            {/* The hull, broad and round-bowed, with a rail and a cabin aft. */}
            <Block at={[0, 0.5, 0]} size={[hull.w, 1.6, hull.d - 2]} colour="#7a4a2a" />
            <mesh
              position={[0, 0.5, -hull.d / 2 + 1]}
              rotation={[0, 0, 0]}
              scale={[hull.w / 2, 0.8, 1.6]}
              castShadow
            >
              <sphereGeometry args={[1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#7a4a2a" />
            </mesh>
            <Block at={[0, 1.35, 0]} size={[hull.w - 0.6, 0.1, hull.d - 2.4]} colour="#c8a070" />
            <Block
              at={[0, 1.6, hull.d / 2 - 2.6]}
              size={[hull.w - 1.4, 1.4, 2.4]}
              colour="#e8d4b0"
            />
            <Block
              at={[0, 2.4, hull.d / 2 - 2.6]}
              size={[hull.w - 1.2, 0.2, 2.6]}
              colour="#a0583a"
            />
            <Post at={[0, 1.3, -1]} radius={0.15} height={8} colour="#5a3a22" />
            <mesh position={[0, 6, -1]} castShadow>
              <boxGeometry args={[0.05, 4.2, 4.6]} />
              <meshStandardMaterial color="#f4ecd8" />
            </mesh>
            <Block at={[0, 9.6, -1]} size={[0.05, 0.7, 1.2]} colour="#c8432f" />
          </>
        )}
        {/* The globe on its stand amidships: where a day's journey is chosen. */}
        {!modelledShip && <Post at={[0, 1.4, 2]} radius={0.25} height={0.9} colour="#d9aa4c" />}
        <mesh ref={globe} position={[0, 2.9, 2]} castShadow>
          <sphereGeometry args={[0.7, 20, 14]} />
          <meshStandardMaterial color="#4a8ac8" emissive="#204a70" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0, 2.9, 2]} rotation={[0, 0, 0.4]}>
          <torusGeometry args={[0.85, 0.05, 6, 24]} />
          <meshStandardMaterial color="#d9aa4c" metalness={0.6} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/** The Great Clock's tower: a stone plinth and the Clock itself, built up part by part. */
function ClockTower({
  installed,
  flying,
  onLanded,
}: {
  installed: ReadonlySet<string>;
  flying: string | null;
  onLanded?: (id: string) => void;
}) {
  const { clock } = LANDMARKS;
  const lowGraphics = useGameStore((state) => state.settings.graphics === 'low');
  const dais = useModelParts('home-parts', !lowGraphics)?.['clock-dais'];
  return (
    <group position={[clock.x, 0, clock.z]}>
      {dais ? (
        <mesh geometry={dais} castShadow receiveShadow>
          <meshStandardMaterial vertexColors color="#b0a89c" roughness={0.9} />
        </mesh>
      ) : (
        <>
          <Block at={[0, 0.4, 0]} size={[clock.w, 0.8, clock.d]} colour="#9a9088" />
          <Block at={[0, 0.9, 0]} size={[clock.w - 1, 0.2, clock.d - 1]} colour="#b8b0a4" />
        </>
      )}
      <group position={[0, 1, 0]} scale={0.75}>
        <ClockModel installed={installed} flying={flying} onLanded={onLanded} from={[0, -1, 24]} />
      </group>
    </group>
  );
}

/** A plain building for a landmark: the vault in stone, the Warden's own cottage. */
function Landmark({
  box,
  walls,
  roof,
  trim,
  height,
  children,
}: {
  box: { x: number; z: number; w: number; d: number };
  walls: string;
  roof: string;
  trim: string;
  height: number;
  children?: React.ReactNode;
}) {
  return (
    <group position={[box.x, 0, box.z]}>
      <Block at={[0, height / 2, 0]} size={[box.w, height, box.d]} colour={walls} />
      <mesh position={[0, height + 1.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[Math.max(box.w, box.d) * 0.78, 2.4, 4]} />
        <meshStandardMaterial color={roof} flatShading />
      </mesh>
      <Block at={[0, 1, box.d / 2 + 0.06]} size={[1.3, 2, 0.1]} colour={trim} />
      {children}
    </group>
  );
}

/** The notice board by the Kiln. */
function NoticeBoard() {
  const { board } = LANDMARKS;
  return (
    <group position={[board.x, 0, board.z]}>
      <Post at={[-1.3, 0, 0]} radius={0.1} height={2.2} colour="#5a3a22" />
      <Post at={[1.3, 0, 0]} radius={0.1} height={2.2} colour="#5a3a22" />
      <Block at={[0, 1.6, 0.05]} size={[2.8, 1.3, 0.12]} colour="#a07a52" />
      {[-0.8, 0, 0.8].map((x, i) => (
        <Block
          key={x}
          at={[x, 1.6 + (i % 2) * 0.15, 0.13]}
          size={[0.6, 0.75, 0.02]}
          colour="#f4ecd8"
          turn={0}
        />
      ))}
      <Block at={[0, 2.35, 0]} size={[3, 0.18, 0.5]} colour="#6a4426" />
    </group>
  );
}

/** A banner for each section on the green: raised when finished, furled while open, a bare post while locked. */
function Banners({ states }: { states: readonly ('raised' | 'furled' | 'locked')[] }) {
  const cloth = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    cloth.current.forEach((mesh, i) => {
      if (mesh) mesh.rotation.y = Math.sin(clock.elapsedTime * 2 + i) * 0.2;
    });
  });
  return (
    <group>
      {BANNERS.map((at, i) => (
        <group key={i} position={[at.x, 0, at.z]}>
          <Post
            at={[0, 0, 0]}
            radius={0.08}
            height={states[i] === 'locked' ? 1.2 : 5}
            colour="#4a3426"
          />
          {states[i] === 'raised' && (
            <mesh ref={(m) => (cloth.current[i] = m)} position={[0.8, 4.2, 0]} castShadow>
              <boxGeometry args={[1.6, 1.4, 0.05]} />
              <meshStandardMaterial color={SECTION_COLOURS[i % SECTION_COLOURS.length]} />
            </mesh>
          )}
          {states[i] === 'furled' && (
            <Post
              at={[0.12, 1.4, 0]}
              radius={0.16}
              height={2.6}
              colour={SECTION_COLOURS[i % SECTION_COLOURS.length]}
            />
          )}
        </group>
      ))}
    </group>
  );
}

/** Someone who lives here: a small figure in a coat and hat, turning to face the Warden. */
function Resident({
  id,
  warden,
}: {
  id: ResidentId;
  warden: MutableRefObject<{ x: number; z: number }>;
}) {
  const body = useRef<Group>(null);
  const spot = RESIDENTS[id];
  useFrame(({ clock }) => {
    const node = body.current;
    if (!node) return;
    node.position.y = Math.abs(Math.sin(clock.elapsedTime * 1.6 + spot.x)) * 0.05;
    const want = Math.atan2(warden.current.x - spot.x, warden.current.z - spot.z);
    node.rotation.y +=
      Math.atan2(Math.sin(want - node.rotation.y), Math.cos(want - node.rotation.y)) * 0.08;
  });
  const hat = id === 'tindle' ? '#3a2a1a' : id === 'ashwick' ? '#2a3a4a' : '#7a3a1a';
  return (
    <group position={[spot.x, 0, spot.z]}>
      <group ref={body}>
        <Post at={[0, 0, 0]} radius={0.42} top={0.3} height={1.1} colour={spot.colour} />
        <mesh position={[0, 1.4, 0]} castShadow>
          <sphereGeometry args={[0.32, 14, 10]} />
          <meshStandardMaterial color="#f0d0b0" />
        </mesh>
        <Post at={[0, 1.62, 0]} radius={0.42} height={0.06} colour={hat} />
        <Post at={[0, 1.66, 0]} radius={0.24} height={0.32} colour={hat} />
        <mesh position={[0.1, 1.45, 0.28]}>
          <sphereGeometry args={[0.05, 6, 4]} />
          <meshStandardMaterial color="#2a1a10" />
        </mesh>
        <mesh position={[-0.1, 1.45, 0.28]}>
          <sphereGeometry args={[0.05, 6, 4]} />
          <meshStandardMaterial color="#2a1a10" />
        </mesh>
      </group>
    </group>
  );
}

/** What blocks a district not yet open: tumbled stones, or a thicket of bramble. */
function AreaBarrier({ area }: { area: AreaId }) {
  const gate = AREA_GATES[area];
  if (!gate) return null;
  const { box } = gate;
  return (
    <group position={[box.x, 0, box.z]}>
      {Array.from({ length: 9 }, (_, i) => {
        const x = -box.w / 2 + ((i * 7) % 9) * (box.w / 8);
        const s = 0.6 + ((i * 5) % 4) * 0.25;
        return gate.look === 'rubble' ? (
          <Block
            key={i}
            at={[x, s / 2 + (i % 3) * 0.3, ((i * 3) % 5) * 0.3 - 0.6]}
            size={[s * 1.4, s, s]}
            colour={i % 2 ? '#8a8078' : '#a09888'}
            turn={i}
          />
        ) : (
          <Post
            key={i}
            at={[x, 0, ((i * 3) % 5) * 0.3 - 0.6]}
            radius={0.5 + s * 0.3}
            top={0.05}
            height={1.6 + s}
            colour={i % 2 ? '#3a5a2a' : '#4a3a2a'}
            sides={5}
          />
        );
      })}
    </group>
  );
}

/** Where each kind tends to wander: near the buildings that look after them, else the green. */
const HAUNTS: Record<SproutKind, BuildingId[]> = {
  ember: ['bunkhouse', 'emberHall', 'drillYard'],
  dew: ['nectarGarden', 'dewHall', 'restWard'],
  stone: ['carryYard', 'stoneHall', 'sparringRing'],
  spark: ['nursery', 'sparkHall', 'tradingPost'],
  thorn: ['thornKiln', 'thornHall', 'nectarGarden'],
};

/** Sproutlings about the grounds: a few of every kind in the Kiln, ambling between their haunts. */
/**
 * A Sproutling standing, from the field's modelled parts (art/scripts/game_parts.py), posed as
 * the printable figure is (art/scripts/stl.py's sproutling_kind) and baked into one mesh with its
 * colours, so a crowd of them costs one draw each.
 */
function sproutFigure(parts: ModelParts, tint: string): BufferGeometry | null {
  const pieces: BufferGeometry[] = [];
  const m = new Matrix4();
  const e = new Euler();
  const colour = new Color();
  const put = (
    name: string,
    hex: string,
    x: number,
    y: number,
    z: number,
    rot = [0, 0, 0],
    at?: Matrix4,
  ) => {
    const source = parts[name];
    if (!source) return;
    const piece = source.clone();
    m.compose(
      new Vector3(x, y, z),
      new Quaternion().setFromEuler(e.set(rot[0], rot[1], rot[2])),
      new Vector3(1, 1, 1),
    );
    if (at) m.premultiply(at);
    piece.applyMatrix4(m);
    colour.set(hex);
    const shade = piece.getAttribute('color');
    for (let i = 0; i < shade.count; i++)
      shade.setXYZ(i, shade.getX(i) * colour.r, shade.getY(i) * colour.g, shade.getZ(i) * colour.b);
    pieces.push(piece);
  };
  put('body', tint, 0, 0, 0);
  for (const sign of [-1, 1]) {
    put('leg', '#6e1d12', sign * 0.1, 0.13, 0);
    put('foot', '#4a140c', sign * 0.1, 0.01, 0.05);
    put('arm', tint, sign * 0.24, 0.36, 0.02, [0.2, 0, sign * 0.35]);
    put('eye', '#fffaf0', sign * 0.09, 0.46, 0.22);
    put('pupil', '#ffffff', sign * 0.09, 0.46, 0.275);
    const stalk = new Matrix4().makeTranslation(0, 0.73, 0);
    put('leaf', '#7ad36a', sign * 0.012, 0.09, 0, [0, sign < 0 ? Math.PI - 0.4 : 0.4, 0.45], stalk);
  }
  put('stalk', '#3a6a2a', 0, 0.73, 0);
  const merged = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return merged;
}

const SPROUT_PARTS = ['body', 'leg', 'foot', 'arm', 'eye', 'pupil', 'stalk', 'leaf'];

function Sprouts({ state }: { state: CampaignState }) {
  // The field's modelled Sproutlings, on high graphics as in the field; plain shapes otherwise.
  const highGraphics = useGameStore((store) => store.settings.graphics === 'high');
  const loaded = useModelParts('sproutling-parts', highGraphics);
  const figures = useMemo(() => {
    if (!loaded || !SPROUT_PARTS.every((name) => loaded[name])) return null;
    const out = new Map<SproutKind, BufferGeometry>();
    for (const kind of SPROUT_KINDS) {
      const figure = sproutFigure(loaded, KIND_TINT[kind]);
      if (figure) out.set(kind, figure);
    }
    return out;
  }, [loaded]);
  const group = useRef<Group>(null);
  const crowd = useMemo(() => {
    const out: {
      kind: SproutKind;
      home: { x: number; z: number };
      phase: number;
      radius: number;
    }[] = [];
    let n = 0;
    for (const kind of SPROUT_KINDS) {
      const count = Math.min(10, Math.ceil(state.stock[kind] / 4));
      for (let i = 0; i < count; i++) {
        const built = HAUNTS[kind].filter(
          (id) => (state.buildings[id] ?? 0) > 0 && areaOpen(state, plotFor(state, id).area),
        );
        const id = built[i % Math.max(1, built.length)];
        const plot = id ? plotFor(state, id) : null;
        const home = plot
          ? { x: plot.x + ((i % 3) - 1) * 2.5, z: plot.z + plot.d / 2 + 2.5 }
          : { x: ((n * 7) % 16) - 8, z: 10 + ((n * 3) % 8) };
        out.push({ kind, home, phase: n * 1.7, radius: 1.2 + (n % 4) * 0.5 });
        n++;
      }
    }
    return out;
  }, [state]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current?.children.forEach((child, i) => {
      const s = crowd[i];
      if (!s) return;
      const a = t * 0.35 + s.phase;
      const x = s.home.x + Math.cos(a) * s.radius;
      const z = s.home.z + Math.sin(a * 1.3) * s.radius * 0.6;
      child.position.set(x, Math.abs(Math.sin(t * 7 + s.phase)) * 0.12, z);
      child.rotation.y = Math.atan2(-Math.sin(a) * s.radius, Math.cos(a * 1.3) * s.radius * 0.78);
    });
  });
  const scarf = cosmeticById(state.looks.sprout);
  return (
    <group ref={group}>
      {crowd.map((s, i) => (
        <group key={i}>
          {figures?.get(s.kind) ? (
            <mesh geometry={figures.get(s.kind)} castShadow>
              <meshStandardMaterial vertexColors roughness={0.8} />
            </mesh>
          ) : (
            <>
              <mesh position={[0, 0.35, 0]} scale={[0.8, 1.1, 0.8]} castShadow>
                <sphereGeometry args={[0.28, 10, 8]} />
                <meshStandardMaterial color={KIND_TINT[s.kind]} />
              </mesh>
              <Post at={[0, 0.66, 0]} radius={0.02} height={0.35} colour="#3a6a2a" />
              <mesh position={[0.08, 1.02, 0]} rotation={[0, 0, -0.6]}>
                <sphereGeometry args={[0.1, 6, 4]} />
                <meshStandardMaterial color="#7ad36a" />
              </mesh>
            </>
          )}
          {scarf && (
            <Post
              at={[0, 0.5, 0]}
              radius={0.24}
              height={0.08}
              colour={i % 2 ? scarf.trim : scarf.colour}
            />
          )}
        </group>
      ))}
    </group>
  );
}

/**
 * The day's haul arriving: relics fly from the ship into the vault, one after another, and new
 * Sproutlings hop off the pier and walk up to the green.
 */
function Arrivals({
  stage,
  relics,
  sprouts,
}: {
  stage: string;
  relics: number;
  sprouts: readonly SproutKind[];
}) {
  const group = useRef<Group>(null);
  const start = useRef<number | null>(null);
  const from = { x: LANDMARKS.ship.x, z: LANDMARKS.ship.z + 3 };
  const vault = { x: LANDMARKS.vault.x, z: LANDMARKS.vault.z };
  useFrame(({ clock }) => {
    const node = group.current;
    if (!node) return;
    if (start.current === null) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    node.children.forEach((child, i) => {
      if (stage === 'vault') {
        const u = Math.max(0, Math.min(1, (t - i * 0.22) / 1.1));
        child.visible = u > 0 && u < 1;
        child.position.set(
          from.x + (vault.x - from.x) * u,
          2 + Math.sin(u * Math.PI) * 7,
          from.z + (vault.z - from.z) * u,
        );
        child.rotation.y = t * 4;
      } else {
        const u = Math.max(0, Math.min(1, (t - i * 0.07) / 1.7));
        child.visible = u > 0;
        const spread = ((i % 7) - 3) * 1.6;
        child.position.set(
          spread * u,
          Math.abs(Math.sin(t * 9 + i)) * 0.25,
          -40 + (46 + Math.floor(i / 7) * 1.4) * u,
        );
        child.rotation.y = Math.PI;
      }
    });
  });
  if (stage === 'vault') {
    return (
      <group ref={group}>
        {Array.from({ length: Math.min(16, relics) }, (_, i) => (
          <mesh key={i} visible={false}>
            <octahedronGeometry args={[0.45]} />
            <meshStandardMaterial
              color={['#ffd860', '#9ad0ff', '#ff9ab8', '#a8ff9a'][i % 4]}
              emissive="#a07a10"
              emissiveIntensity={0.7}
            />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group ref={group}>
      {sprouts.slice(0, 36).map((kind, i) => (
        <group key={i} visible={false}>
          <mesh position={[0, 0.35, 0]} scale={[0.8, 1.1, 0.8]}>
            <sphereGeometry args={[0.28, 10, 8]} />
            <meshStandardMaterial color={KIND_TINT[kind]} />
          </mesh>
          <mesh position={[0.08, 1, 0]}>
            <sphereGeometry args={[0.1, 6, 4]} />
            <meshStandardMaterial color="#7ad36a" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** A ring on the ground where the Warden can use something. */
function UseRing({ target }: { target: HubTarget | null }) {
  const ring = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!ring.current) return;
    ring.current.visible = target !== null;
    if (target) ring.current.position.set(target.at.x, 0.08, target.at.z);
    ring.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 4) * 0.08);
  });
  return (
    <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.9, 1.15, 32]} />
      <meshBasicMaterial color="#ffd860" transparent opacity={0.85} />
    </mesh>
  );
}

/** The camera, following the Warden from behind and above, or looking at something else for a while. */
function FollowCamera({
  warden,
  focus,
}: {
  warden: MutableRefObject<{ x: number; z: number }>;
  focus: MutableRefObject<{ x: number; y: number; z: number; back: number; up: number } | null>;
}) {
  const { camera } = useThree();
  const look = useRef(new Vector3(warden.current.x, 0, warden.current.z));
  useFrame((_, delta) => {
    const ease = Math.min(1, delta * 3.2);
    const f = focus.current;
    const tx = f ? f.x : warden.current.x;
    const ty = f ? f.y : 0.8;
    const tz = f ? f.z : warden.current.z;
    const back = f ? f.back : CAMERA_BACK;
    const up = f ? f.up : CAMERA_UP;
    look.current.x += (tx - look.current.x) * ease;
    look.current.y += (ty - look.current.y) * ease;
    look.current.z += (tz - look.current.z) * ease;
    camera.position.x += (look.current.x - camera.position.x) * ease;
    camera.position.y += (look.current.y + up - camera.position.y) * ease;
    camera.position.z += (look.current.z + back - camera.position.z) * ease;
    camera.lookAt(look.current);
  });
  return null;
}

export interface HubWorldProps {
  state: CampaignState;
  walker: MutableRefObject<HubWalker | null>;
  /** The Warden's position for the rig and the camera, refreshed every frame by the screen. */
  warden: MutableRefObject<{ x: number; z: number; facing: number }>;
  focus: MutableRefObject<{ x: number; y: number; z: number; back: number; up: number } | null>;
  near: HubTarget | null;
  installed: ReadonlySet<string>;
  flying: string | null;
  onLanded?: (id: string) => void;
  onGround: (x: number, z: number) => void;
  onBuilding: (id: BuildingId) => void;
  onShip: () => void;
  /** A landmark clicked or tapped. */
  onSpot: (kind: 'clock' | 'vault' | 'cottage' | 'board') => void;
  /** The homecoming playing, if any: its stage, relics and new Sproutlings by kind. */
  arriving?: { stage: string; relics: number; sprouts: SproutKind[] } | null;
}

/** The home base, drawn: the grounds, the buildings as they stand, the people, and the Warden. */
export function HubWorld(props: HubWorldProps) {
  const {
    state,
    warden,
    focus,
    near,
    installed,
    flying,
    onLanded,
    onGround,
    onBuilding,
    onShip,
    onSpot,
  } = props;
  const pick = (kind: 'clock' | 'vault' | 'cottage' | 'board') => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSpot(kind);
  };
  const roof = cosmeticById(state.looks.home);
  const source = useMemo<WardenSource>(
    () => ({
      captainTransform: warden.current as WardenSource['captainTransform'],
      captainState: { invuln: 0 },
      level: HUB_LEVEL,
    }),
    [warden],
  );
  const banners = bannerStates(state);
  void CAMPAIGN_SECTIONS;
  return (
    <>
      <color attach="background" args={['#bfe0f0']} />
      <fog attach="fog" args={['#bfe0f0', 110, 300]} />
      <hemisphereLight args={['#fff4dc', '#4a6a3a', 1.05]} />
      <directionalLight
        position={[30, 50, 25]}
        intensity={1.9}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
      />
      <Terrain level={HUB_LEVEL} />
      <KitMeshes level={HUB_LEVEL} density={0.8} />
      <Water />
      <Decor />
      {/* Clicks on the ground walk the Warden there. */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0]}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          onGround(e.point.x, e.point.z);
        }}
        visible={false}
      >
        <planeGeometry args={[140, 110]} />
        <meshBasicMaterial />
      </mesh>
      <Dock
        onPick={(e) => {
          e.stopPropagation();
          onShip();
        }}
      />
      <group onClick={pick('clock')}>
        <ClockTower installed={installed} flying={flying} onLanded={onLanded} />
      </group>
      <group onClick={pick('vault')}>
        <Landmark box={LANDMARKS.vault} walls="#8a8f9a" roof="#4a4f5a" trim="#c9ccd4" height={4}>
          {[-1, 1].map((sx) => (
            <Post
              key={sx}
              at={[sx * 2.6, 0, LANDMARKS.vault.d / 2 + 0.4]}
              radius={0.35}
              height={4}
              colour="#c8ccd4"
            />
          ))}
        </Landmark>
      </group>
      <group onClick={pick('cottage')}>
        <Landmark
          box={LANDMARKS.cottage}
          walls="#f0e2c4"
          roof={roof?.colour ?? '#a0583a'}
          trim="#6a4426"
          height={3}
        >
          <Post at={[2, 4, -1]} radius={0.4} top={0.3} height={1.6} colour="#b8643a" />
        </Landmark>
      </group>
      <group onClick={pick('board')}>
        <NoticeBoard />
      </group>
      <Banners states={banners} />
      {(Object.keys(PLOTS) as BuildingId[]).map((id, i) => (
        <group
          key={id}
          onClick={(e) => {
            e.stopPropagation();
            onBuilding(id);
          }}
        >
          <BuildingMesh
            id={id}
            plot={plotFor(state, id)}
            look={plotLook(state, id)}
            roof={roof?.colour ?? '#a0583a'}
            roofTrim={roof?.trim ?? '#f2d6a8'}
            seed={i + 1}
          />
        </group>
      ))}
      {(Object.keys(AREA_GATES) as AreaId[])
        .filter((area) => !areaOpen(state, area))
        .map((area) => (
          <AreaBarrier key={area} area={area} />
        ))}
      {(Object.keys(RESIDENTS) as ResidentId[]).map((id) => (
        <Resident key={id} id={id} warden={warden} />
      ))}
      <Sprouts state={state} />
      {props.arriving &&
        (props.arriving.stage === 'vault' || props.arriving.stage === 'sprouts') && (
          <Arrivals key={props.arriving.stage} {...props.arriving} />
        )}
      <UseRing target={near} />
      <CaptainMesh sim={source} />
      <FollowCamera warden={warden} focus={focus} />
    </>
  );
}
