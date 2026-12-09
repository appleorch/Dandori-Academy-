import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { hubZoom, zoomed } from './hubZoom';
import { useMemo, useRef, type MutableRefObject } from 'react';
import { Vector3, type Group, type Mesh } from 'three';
import { allPartsHome, totalParts, type CampaignState } from '../campaign/campaign';
import { clockIvy, ivySpot } from './clockIvy';
import { cosmeticById, type BuildingId } from '../campaign/homeBase';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import { CaptainMesh, type WardenSource } from '../rendering/CaptainMesh';
import { ClockModel } from '../rendering/GreatClock';
import { useGameStore } from '../core/gameStore';
import { useModelParts } from '../rendering/models/modelParts';
import { KitMeshes } from '../rendering/KitMeshes';
import { Terrain } from '../rendering/Terrain';
import { Resident } from './Residents';
import { gardenSize, ripeness } from './garden';
import { TownGrowth } from './TownGrowth';
import type { SproutKind } from '../workers/sprouts';
import { Block, BuildingMesh, KIND_TINT, Post } from './BuildingMesh';
import { Decor } from './Decor';
import { Ways } from './Ways';
import { hammerHits } from './buildingSite';
import { audio } from '../audio/audioManager';
import { Town } from './Town';
import { useSproutFigures } from './sproutFigure';
import { townRounds, whereabouts } from './townLife';
import {
  AREA_GATES,
  areaOpen,
  BANNERS,
  FIELD_GATE,
  bannerStates,
  HUB_LEVEL,
  LANDMARKS,
  PLOTS,
  placementOf,
  plotFor,
  plotLook,
  RESIDENTS,
  sizeOf,
  type AreaId,
  type HubTarget,
  type ResidentId,
} from './layout';
import type { HubWalker } from './walk';
import { BuildPan, FitPad } from './BuildView';
import { footprint, turnAngle, type Placement } from './placement';

/** Colours for each section's banner. */
const SECTION_COLOURS = ['#4f9a46', '#c86a3a', '#8a5a3a', '#6a8ad8', '#d8902a'];

/** What the camera looks at instead of the Warden; `zoomable` lets the player's zoom apply. */
export interface HubFocus {
  x: number;
  y: number;
  z: number;
  back: number;
  up: number;
  zoomable?: boolean;
}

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
  ivy,
}: {
  /** Clumps of ivy on the dais: the Clock stopped and the days going by (F2). */
  ivy: number;
  installed: ReadonlySet<string>;
  flying: readonly string[];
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
      {Array.from({ length: ivy }, (_, i) => {
        const spot = ivySpot(i, clock.w, clock.d);
        const size = 0.45 + ((i * 7) % 5) * 0.08;
        return (
          <mesh
            key={i}
            position={[spot.x, spot.y, spot.z]}
            rotation={[i, i * 2, 0]}
            scale={[size, size * 1.3, size]}
            castShadow
          >
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color={i % 3 === 0 ? '#3f7a2c' : i % 3 === 1 ? '#4f8a34' : '#2f6a28'}
              flatShading
            />
          </mesh>
        );
      })}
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

/**
 * The pod garden by the cottage: a low fence round a row of beds, each empty, sprouting, or
 * with a pod nodding on its stalk ready to pick, tinted by the kind it will be.
 */
function PodGarden({ state }: { state: CampaignState }) {
  const { garden } = LANDMARKS;
  const beds = gardenSize(state);
  const pods = useRef<Group>(null);
  useFrame(({ clock }) => {
    pods.current?.children.forEach((pod, i) => {
      pod.rotation.z = Math.sin(clock.elapsedTime * 1.6 + i) * 0.12;
    });
  });
  const width = garden.w - 0.6;
  const step = width / beds;
  return (
    <group position={[garden.x, 0, garden.z]}>
      {/* The fence. */}
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[0, 0.35, (side * garden.d) / 2]}
          size={[garden.w, 0.08, 0.06]}
          colour="#8a6a42"
        />
      ))}
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[(side * garden.w) / 2, 0.35, 0]}
          size={[0.06, 0.08, garden.d]}
          colour="#8a6a42"
        />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <Post
          key={i}
          at={[-garden.w / 2 + (garden.w * i) / 5, 0, garden.d / 2]}
          radius={0.05}
          height={0.55}
          colour="#8a6a42"
        />
      ))}
      <group ref={pods}>
        {Array.from({ length: beds }, (_, i) => {
          const x = -width / 2 + step * (i + 0.5);
          const bed = state.garden[i] ?? null;
          const grown = bed ? ripeness(state, bed) : 0;
          return (
            <group key={i} position={[x, 0, 0]}>
              <Block at={[0, 0.1, 0]} size={[step - 0.3, 0.2, garden.d - 0.8]} colour="#5a3e28" />
              {bed && (
                <>
                  <Post
                    at={[0, 0.2, 0]}
                    radius={0.03}
                    height={0.3 + grown * 0.6}
                    colour="#3a6a2a"
                  />
                  <mesh position={[0, 0.3 + grown * 0.75, 0]} scale={0.12 + grown * 0.2}>
                    <sphereGeometry args={[1, 12, 8]} />
                    <meshStandardMaterial
                      color={KIND_TINT[bed.kind]}
                      emissive={grown >= 1 ? KIND_TINT[bed.kind] : '#000000'}
                      emissiveIntensity={grown >= 1 ? 0.35 : 0}
                    />
                  </mesh>
                </>
              )}
            </group>
          );
        })}
      </group>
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

/** The gate out to the field (J2): two posts and a lintel in the gap in the south hedge. */
function FieldGate() {
  return (
    <group position={[FIELD_GATE.x, 0, FIELD_GATE.z]}>
      <Post at={[-2.7, 0, 0]} radius={0.35} height={3.2} colour="#7a5a3a" sides={6} />
      <Post at={[2.7, 0, 0]} radius={0.35} height={3.2} colour="#7a5a3a" sides={6} />
      <Block at={[0, 3.3, 0]} size={[6.2, 0.4, 0.6]} colour="#8a6a44" />
      <Block at={[0, 3.75, 0]} size={[1.6, 0.5, 0.15]} colour="#e8d8a8" />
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
/**
 * Sproutlings about the grounds: a few of every kind in the Kiln, each on its own round of
 * errands (townLife.ts): in and out of the doors of its haunts, and stopping to stand about at
 * the Kiln, the board, the green and the pond.
 */
function Sprouts({ state }: { state: CampaignState }) {
  // The field's modelled Sproutlings, on high graphics as in the field; plain shapes otherwise.
  const figures = useSproutFigures();
  const group = useRef<Group>(null);
  const crowd = useMemo(() => townRounds(state), [state]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current?.children.forEach((child, i) => {
      const round = crowd[i];
      if (!round) return;
      const at = whereabouts(round, t);
      child.visible = at.shown > 0.02;
      if (!child.visible) return;
      const hop = at.walking ? Math.abs(Math.sin(t * 9 + i)) * 0.12 : 0;
      child.position.set(at.x, hop, at.z);
      child.scale.setScalar(0.4 + at.shown * 0.6);
      // Standing about, they look round a little, as if talking.
      child.rotation.y = at.facing + (at.walking ? 0 : Math.sin(t * 0.7 + i) * 0.6);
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
  near,
}: {
  warden: MutableRefObject<{ x: number; z: number }>;
  focus: MutableRefObject<HubFocus | null>;
  /** Something in reach: the camera comes in a little. */
  near: boolean;
}) {
  const { camera, size } = useThree();
  const look = useRef(new Vector3(warden.current.x, 0, warden.current.z));
  // How much the Warden is on the move (0 to 1, eased), where they were, and which way they go.
  const pace = useRef({
    moving: 0,
    close: 0,
    x: warden.current.x,
    z: warden.current.z,
    dx: 0,
    dz: 0,
  });
  useFrame((_, delta) => {
    const f = focus.current;
    const p = pace.current;
    const step = Math.hypot(warden.current.x - p.x, warden.current.z - p.z);
    const going = delta > 0 && step / delta > 2 && step < 3 ? 1 : 0;
    if (step > 1e-4 && step < 3) {
      p.dx += ((warden.current.x - p.x) / step - p.dx) * Math.min(1, delta * 2);
      p.dz += ((warden.current.z - p.z) / step - p.dz) * Math.min(1, delta * 2);
    }
    p.x = warden.current.x;
    p.z = warden.current.z;
    p.moving += (going - p.moving) * Math.min(1, delta * (going ? 1.2 : 0.8));
    p.close += ((near && !going ? 1 : 0) - p.close) * Math.min(1, delta * 1.5);
    // Following: on the paths the camera pulls back and looks a little ahead; at a door or a
    // resident it comes in.
    const ahead = f ? 0 : p.moving * 2;
    const tx = f ? f.x : warden.current.x + p.dx * ahead;
    const ty = f ? f.y : 0.8;
    const tz = f ? f.z : warden.current.z + p.dz * ahead;
    // A tall phone screen sees little from side to side: the camera stands further back there.
    const narrow =
      !f || f.zoomable ? Math.max(1, size.height / Math.max(1, size.width)) ** 0.75 : 1;
    const stretch = (f ? 1 : 1 + 0.18 * p.moving - 0.14 * p.close) * narrow;
    // Following the Warden (outdoors or in a room) the player's zoom applies; set views keep theirs.
    const framed = !f || f.zoomable ? zoomed(f ? f.back : CAMERA_BACK, f ? f.up : CAMERA_UP) : f;
    const back = framed.back * stretch;
    const up = framed.up * stretch;
    // A long way to go (into a room, or out of one) is a cut, not a flight over the grounds.
    const ease =
      Math.hypot(tx - look.current.x, tz - look.current.z) > 80 ? 1 : Math.min(1, delta * 3.2);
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
  focus: MutableRefObject<HubFocus | null>;
  near: HubTarget | null;
  installed: ReadonlySet<string>;
  flying: readonly string[];
  onLanded?: (id: string) => void;
  onGround: (x: number, z: number) => void;
  onBuilding: (id: BuildingId) => void;
  onShip: () => void;
  /** A landmark clicked or tapped. */
  onSpot: (kind: 'clock' | 'vault' | 'cottage' | 'board' | 'garden') => void;
  /** Indoors: the grounds are not drawn (they are out of sight), only the Warden and camera. */
  away?: boolean;
  /** The homecoming playing, if any: its stage, relics and new Sproutlings by kind. */
  arriving?: { stage: string; relics: number; sprouts: SproutKind[] } | null;
  /**
   * The tour of what was built while the Warden was out: the building being shown now springs
   * up from its site, and those still to come stay in scaffolding until their turn.
   */
  revealing?: { now: BuildingId | null; waiting: readonly BuildingId[] } | null;
  /**
   * Build mode (I2a): drags pan the view and taps pick buildings up instead of walking; the one
   * being carried is drawn where it would go, on a pad that is green where it fits.
   */
  build?: { carrying: { id: BuildingId; at: Placement; ok: boolean } | null } | null;
}

/** How near the Warden must be to hear a building site's hammers. */
const SITE_EARSHOT = 18;

/** The knock of Sproutlings' hammers at the building sites, heard only when close by. */
function SiteSounds({
  state,
  warden,
  away,
}: {
  state: CampaignState;
  warden: MutableRefObject<{ x: number; z: number }>;
  away: boolean;
}) {
  const clock = useRef(0);
  const sites = (Object.keys(PLOTS) as BuildingId[]).filter(
    (id) => plotLook(state, id).stage === 'site',
  );
  useFrame((_, dt) => {
    const before = clock.current;
    clock.current += Math.min(dt, 0.1);
    if (away) return;
    // One knock per stroke for each site in earshot, placed at the site and fading with distance.
    sites.forEach((id, i) => {
      const plot = plotFor(state, id);
      const far = Math.hypot(plot.x - warden.current.x, plot.z - warden.current.z);
      if (far > SITE_EARSHOT) return;
      if (hammerHits(before, clock.current, (i * 0.37) % 1)) {
        audio.play('build', {
          at: { x: plot.x, z: plot.z },
          pitch: 1.3 + 0.3 * Math.sin(clock.current * 7 + i),
        });
      }
    });
  });
  return null;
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
  const lastDrag = useRef(0);
  const pick =
    (kind: 'clock' | 'vault' | 'cottage' | 'board' | 'garden') => (e: ThreeEvent<MouseEvent>) => {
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
  // Buildings set down somewhere new clear the scenery from their ground.
  const carrying = props.build?.carrying ?? null;
  const moved = useMemo(() => {
    const boxes: ReturnType<typeof footprint>[] = (Object.keys(state.placed ?? {}) as BuildingId[])
      .filter((id) => id !== carrying?.id)
      .map((id) => plotFor(state, id));
    if (carrying) boxes.push(footprint(sizeOf(state, carrying.id), carrying.at));
    return boxes.map((box) => ({ ...box, w: box.w + 3, d: box.d + 3 }));
  }, [state, carrying]);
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
      <group visible={!props.away}>
        <Terrain level={HUB_LEVEL} />
        <KitMeshes level={HUB_LEVEL} density={0.8} />
        <Water />
        <Decor clear={moved} />
        <Town />
        {/* Clicks on the ground walk the Warden there. */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.02, 0]}
          onPointerDown={(e) => {
            if (e.button !== 0 || hubZoom.pinching || props.build) return;
            e.stopPropagation();
            onGround(e.point.x, e.point.z);
          }}
          // Held down and dragged, the Warden follows the finger (or the mouse).
          onPointerMove={(e) => {
            if ((e.buttons & 1) === 0 || hubZoom.pinching || !e.nativeEvent.isPrimary) return;
            if (props.build) return;
            if (performance.now() - lastDrag.current < 90) return;
            lastDrag.current = performance.now();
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
          <ClockTower
            installed={installed}
            flying={flying}
            onLanded={onLanded}
            ivy={clockIvy(state.day, allPartsHome(state), totalParts())}
          />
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
        <group onClick={pick('garden')}>
          <PodGarden state={state} />
        </group>
        <TownGrowth state={state} />
        <Banners states={banners} />
        {props.build && <BuildPan />}
        {(Object.keys(PLOTS) as BuildingId[]).map((id, i) => {
          const look = plotLook(state, id);
          const carried = props.build?.carrying?.id === id ? props.build.carrying : null;
          const at = carried ? carried.at : placementOf(state, id);
          const size = sizeOf(state, id);
          const reveal = props.revealing?.now === id;
          // Still to be shown on the tour: in scaffolding until its turn.
          const waiting =
            !reveal && look.stage === 'built' && props.revealing?.waiting.includes(id);
          return (
            <group
              key={id}
              position={[at.x, 0, at.z]}
              rotation={[0, turnAngle(at.turn), 0]}
              onClick={(e) => {
                e.stopPropagation();
                onBuilding(id);
              }}
            >
              {carried && <FitPad w={size.w} d={size.d} ok={carried.ok} />}
              <BuildingMesh
                key={reveal ? 'reveal' : 'stand'}
                id={id}
                plot={{ x: 0, z: 0, w: size.w, d: size.d, area: plotFor(state, id).area }}
                look={waiting ? { stage: 'site', level: look.level - 1, next: look.level } : look}
                roof={roof?.colour ?? '#a0583a'}
                roofTrim={roof?.trim ?? '#f2d6a8'}
                seed={i + 1}
                reveal={reveal}
              />
            </group>
          );
        })}
        <SiteSounds state={state} warden={warden} away={props.away ?? false} />
        <Ways state={state} />
        <FieldGate />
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
      </group>
      <CaptainMesh sim={source} />
      <FollowCamera warden={warden} focus={focus} near={near !== null} />
    </>
  );
}
