import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import type { Group } from 'three';
import type { BuildingId } from '../campaign/homeBase';
import { CaptainMesh, type WardenSource } from '../rendering/CaptainMesh';
import { RelicModel } from '../rendering/models/RelicModel';
import type { Relic } from '../story/relics';
import { Block, KIND_TINT, Post } from './BuildingMesh';
import { HUB_LEVEL, type HubSpot } from './layout';

/** Where the rooms are built: well away from the grounds, out of sight. */
export const INTERIOR_AT = { x: 0, z: 400 } as const;
/** The camera's place for a room: looking in through the missing front wall. */
export const INTERIOR_VIEW = {
  x: INTERIOR_AT.x + 4,
  y: 1.6,
  z: INTERIOR_AT.z,
  back: 16,
  up: 7.5,
} as const;

const W = 14;
const D = 10;

/** Plinths in the vault: ten to a row, three rows. */
export const VAULT_PAGE = 30;
export const vaultPage = (picked: number) => Math.floor(Math.max(0, picked) / VAULT_PAGE);
/** Where a plinth stands in the vault room, relative to the room's middle. */
function plinthAt(i: number): [number, number] {
  return [-W / 2 + 1.4 + (i % 10) * 1.25, -D / 2 + 1.6 + Math.floor(i / 10) * 2.4];
}
/** The camera's place for looking at one relic on its plinth: close, and over the row in front. */
export function vaultFocus(picked: number) {
  if (picked < 0) return { ...INTERIOR_VIEW, x: INTERIOR_AT.x, back: 14, up: 8 };
  const [x, z] = plinthAt(picked % VAULT_PAGE);
  return { x: INTERIOR_AT.x + x, y: 0.95, z: INTERIOR_AT.z + z, back: 3.4, up: 1.6 };
}

/** A relic on show: turning slowly, and lit from above while it is the one being looked at. */
function Showpiece({
  relic,
  at,
  lit,
}: {
  relic: Relic;
  at: [number, number, number];
  lit: boolean;
}) {
  const turn = useRef<Group>(null);
  useFrame((_, dt) => {
    if (turn.current) turn.current.rotation.y += dt * (lit ? 0.9 : 0.25);
  });
  return (
    <group position={at}>
      <group ref={turn}>
        <RelicModel relic={relic} r={0.3} />
      </group>
      {lit && <pointLight position={[0, 1.2, 0.6]} intensity={6} distance={4} color="#fff2d0" />}
    </group>
  );
}

/** The places that have a room to walk into. */
export function hasInterior(spot: HubSpot | null): boolean {
  return (
    spot !== null && (spot.kind === 'building' || spot.kind === 'cottage' || spot.kind === 'vault')
  );
}

interface RoomLook {
  floor: string;
  wall: string;
  trim: string;
}

const LOOKS: Partial<Record<BuildingId | 'cottage' | 'vault', RoomLook>> = {
  cottage: { floor: '#a0784e', wall: '#f0e2c4', trim: '#6a4426' },
  vault: { floor: '#5a4636', wall: '#3e3a52', trim: '#c9a040' },
  tradingPost: { floor: '#a0784e', wall: '#f4e4c8', trim: '#c8432f' },
  emberHall: { floor: '#7a4a3a', wall: '#c8584a', trim: '#ffb070' },
  dewHall: { floor: '#3a5a7a', wall: '#4a78b8', trim: '#a8d8ff' },
  stoneHall: { floor: '#5a5a62', wall: '#8a8a92', trim: '#e0e0e8' },
  sparkHall: { floor: '#7a6a3a', wall: '#d8c040', trim: '#fff4a0' },
  thornHall: { floor: '#3a2a4a', wall: '#5a3a7a', trim: '#9ad36a' },
  thornKiln: { floor: '#4a5a3a', wall: '#6a8a5a', trim: '#c8ff7a' },
};
const PLAIN: RoomLook = { floor: '#9a7652', wall: '#ecdcbc', trim: '#7a5232' };

/** Furniture for each room, more of it as the building rises. */
function Furniture({
  spot,
  level,
  relics,
  picked,
}: {
  spot: HubSpot;
  level: number;
  relics: readonly Relic[];
  picked: number;
}): ReactNode {
  const out: ReactNode[] = [];
  const count = (n: number) => Array.from({ length: n }, (_, i) => i);
  const id = spot.kind === 'building' ? spot.id : spot.kind;
  switch (id) {
    case 'bunkhouse':
      count(Math.max(2, level * 3)).forEach((i) => {
        const x = -W / 2 + 1.5 + (i % 6) * 2.2;
        const z = -D / 2 + 1.4 + Math.floor(i / 6) * 2.6;
        out.push(<Block key={`bed${i}`} at={[x, 0.3, z]} size={[1.2, 0.6, 2]} colour="#7a5232" />);
        out.push(
          <Block
            key={`sheet${i}`}
            at={[x, 0.65, z + 0.2]}
            size={[1.1, 0.12, 1.5]}
            colour={['#c8432f', '#3f6aa8', '#4f8a46'][i % 3]}
          />,
        );
        out.push(
          <Block
            key={`pillow${i}`}
            at={[x, 0.7, z - 0.7]}
            size={[0.9, 0.18, 0.4]}
            colour="#f4ecd8"
          />,
        );
      });
      break;
    case 'nursery':
    case 'nectarGarden':
      count(Math.max(3, level * 4)).forEach((i) => {
        const x = -W / 2 + 1.5 + (i % 6) * 2.2;
        const z = -D / 2 + 1.5 + Math.floor(i / 6) * 2;
        out.push(
          <Block key={`tray${i}`} at={[x, 0.5, z]} size={[1.6, 0.25, 1.2]} colour="#7a5232" />,
        );
        out.push(<Block key={`legs${i}`} at={[x, 0.2, z]} size={[1.4, 0.4, 1]} colour="#5a3a22" />);
        out.push(
          <Post
            key={`plant${i}`}
            at={[x, 0.62, z]}
            radius={0.25}
            top={0.02}
            height={0.5 + (i % 3) * 0.2}
            colour={id === 'nursery' ? '#7ad36a' : ['#ff7aa8', '#ffd040', '#b07aff'][i % 3]}
          />,
        );
      });
      break;
    case 'restWard':
      count(Math.max(2, level * 3)).forEach((i) => {
        out.push(
          <mesh
            key={`moss${i}`}
            position={[-W / 2 + 1.8 + (i % 5) * 2.6, 0.2, -D / 2 + 1.8 + Math.floor(i / 5) * 2.6]}
            scale={[1.2, 0.4, 0.9]}
          >
            <sphereGeometry args={[0.9, 14, 8]} />
            <meshStandardMaterial color="#6aa85a" roughness={1} />
          </mesh>,
        );
      });
      break;
    case 'drillYard':
    case 'sparringRing':
    case 'carryYard':
      count(Math.max(2, level * 2)).forEach((i) => {
        const x = -W / 2 + 2 + (i % 5) * 2.6;
        const z = -D / 2 + 2 + Math.floor(i / 5) * 2.6;
        if (id === 'sparringRing') {
          out.push(
            <Post key={`p${i}`} at={[x, 0, z]} radius={0.08} height={1.4} colour="#5a4030" />,
          );
          out.push(
            <Post key={`d${i}`} at={[x, 0.8, z]} radius={0.4} height={1} colour="#d8b860" />,
          );
        } else if (id === 'carryYard') {
          out.push(<Block key={`s${i}`} at={[x, 0.3, z]} size={[1, 0.6, 0.7]} colour="#c8b080" />);
          out.push(
            <Block key={`s2${i}`} at={[x, 0.8, z]} size={[0.9, 0.45, 0.6]} colour="#b8a070" />,
          );
        } else {
          out.push(
            <Post
              key={`c${i}`}
              at={[x, 0, z]}
              radius={0.35}
              top={0.02}
              height={0.9}
              colour={i % 2 ? '#ff8a2a' : '#ffffff'}
            />,
          );
        }
      });
      break;
    case 'tradingPost':
      out.push(<Block key="counter" at={[0, 0.6, 0.5]} size={[6, 1.2, 1]} colour="#8a5a32" />);
      // The shopkeeper, behind the counter.
      out.push(
        <Post
          key="keeper"
          at={[-1, 0, -0.8]}
          radius={0.45}
          top={0.32}
          height={1.2}
          colour="#5a7a9a"
        />,
      );
      out.push(
        <mesh key="keeperHead" position={[-1, 1.55, -0.8]}>
          <sphereGeometry args={[0.34, 14, 10]} />
          <meshStandardMaterial color="#f0d0b0" />
        </mesh>,
      );
      out.push(
        <Post key="keeperHat" at={[-1, 1.8, -0.8]} radius={0.3} height={0.4} colour="#c8432f" />,
      );
      count(3).forEach((row) => {
        out.push(
          <Block
            key={`shelf${row}`}
            at={[0, 1 + row * 1.1, -D / 2 + 0.6]}
            size={[W - 2, 0.12, 0.9]}
            colour="#6a4426"
          />,
        );
        count(10).forEach((i) => {
          out.push(
            <Post
              key={`jar${row}${i}`}
              at={[-W / 2 + 1.8 + i * 1.15, 1.06 + row * 1.1, -D / 2 + 0.6]}
              radius={0.22}
              height={0.5}
              colour={['#ffb347', '#5ab8ff', '#7ad36a', '#d0a8ff', '#ffd860'][(i + row) % 5]}
            />,
          );
        });
      });
      break;
    case 'shipHold':
      count(4 + level * 3).forEach((i) => {
        out.push(
          <Post
            key={`b${i}`}
            at={[-W / 2 + 1.5 + (i % 7) * 1.8, Math.floor(i / 7) * 1, -D / 2 + 1.2]}
            radius={0.45}
            height={1}
            colour="#7a5232"
          />,
        );
      });
      break;
    case 'thornKiln':
      out.push(
        <mesh key="kiln" position={[0, 1.6, -1]}>
          <sphereGeometry args={[2.2, 16, 12]} />
          <meshStandardMaterial color="#5f8a4a" roughness={0.9} />
        </mesh>,
      );
      out.push(
        <Block
          key="mouth"
          at={[0, 1, 1.1]}
          size={[1.2, 1, 0.3]}
          colour="#1a1a10"
          emissive="#7aff5a"
        />,
      );
      break;
    case 'cottage':
      out.push(<Block key="bed" at={[-4.5, 0.35, -2.5]} size={[2.2, 0.7, 3.2]} colour="#7a5232" />);
      out.push(
        <Block key="quilt" at={[-4.5, 0.75, -2.2]} size={[2.1, 0.15, 2.4]} colour="#3f6aa8" />,
      );
      out.push(
        <Block
          key="wardrobe"
          at={[4.5, 1.5, -D / 2 + 0.8]}
          size={[2.4, 3, 1.2]}
          colour="#6a4426"
        />,
      );
      out.push(<Block key="rug" at={[0, 0.03, 0]} size={[5, 0.04, 3.4]} colour="#c8432f" />);
      out.push(
        <Block key="hearth" at={[0, 1, -D / 2 + 0.5]} size={[2.4, 2, 0.8]} colour="#9a9088" />,
      );
      out.push(
        <Block
          key="fire"
          at={[0, 0.6, -D / 2 + 0.95]}
          size={[1.2, 0.8, 0.1]}
          colour="#ff9a3a"
          emissive="#ff6a1a"
        />,
      );
      break;
    case 'vault':
      // A plinth for every relic, each with the real thing on top, thirty to a room.
      count(VAULT_PAGE).forEach((i) => {
        const [x, z] = plinthAt(i);
        const relic = relics[vaultPage(picked) * VAULT_PAGE + i];
        out.push(
          <Block key={`pl${i}`} at={[x, 0.45, z]} size={[0.8, 0.9, 0.8]} colour="#b8bcc6" />,
        );
        out.push(
          <Block key={`cap${i}`} at={[x, 0.93, z]} size={[0.9, 0.06, 0.9]} colour="#d8dce4" />,
        );
        if (relic)
          out.push(
            <Showpiece
              key={`r${i}-${relic.id}`}
              relic={relic}
              at={[x, 1.32, z]}
              lit={i === picked % VAULT_PAGE && picked >= 0}
            />,
          );
      });
      break;
    default:
      // A kind's hall: its kind's banners, and a glowing pedestal in the middle.
      if (id.endsWith('Hall')) {
        const kind = id.replace('Hall', '');
        count(4).forEach((i) => {
          out.push(
            <Block
              key={`ban${i}`}
              at={[-W / 2 + 2 + i * 3.4, 3, -D / 2 + 0.2]}
              size={[1.4, 2.6, 0.06]}
              colour={KIND_TINT[kind] ?? '#c8432f'}
            />,
          );
        });
        out.push(<Post key="ped" at={[0, 0, -1]} radius={0.9} height={1} colour="#d8d0c0" />);
        out.push(
          <mesh key="orb" position={[0, 1.6, -1]}>
            <sphereGeometry args={[0.5, 16, 12]} />
            <meshStandardMaterial
              color={KIND_TINT[kind] ?? '#ffffff'}
              emissive={KIND_TINT[kind] ?? '#ffffff'}
              emissiveIntensity={0.8}
            />
          </mesh>,
        );
      }
  }
  return <group>{out}</group>;
}

/**
 * The inside of a building: a room with its floor, three walls (the front is open, toward the
 * camera), a warm lamp, its furniture, and the Warden standing just inside the door.
 */
export function Interior({
  spot,
  level,
  relics,
  picked = -1,
}: {
  spot: HubSpot;
  level: number;
  relics: readonly Relic[];
  picked?: number;
}) {
  const lamp = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (lamp.current) lamp.current.rotation.z = Math.sin(clock.elapsedTime * 1.3) * 0.05;
  });
  const key = spot.kind === 'building' ? spot.id : spot.kind;
  const look = LOOKS[key as keyof typeof LOOKS] ?? PLAIN;
  const warden = useMemo<WardenSource>(
    () => ({
      captainTransform: {
        x: INTERIOR_AT.x + 2.5,
        z: INTERIOR_AT.z + D / 2 - 1.5,
        facing: Math.PI * 0.85,
      } as WardenSource['captainTransform'],
      captainState: { invuln: 0 },
      level: HUB_LEVEL,
    }),
    [],
  );
  return (
    <group>
      <group position={[INTERIOR_AT.x, 0, INTERIOR_AT.z]}>
        <Block at={[0, -0.05, 0]} size={[W, 0.1, D]} colour={look.floor} />
        <Block at={[0, 2.5, -D / 2]} size={[W, 5, 0.3]} colour={look.wall} />
        <Block at={[-W / 2, 2.5, 0]} size={[0.3, 5, D]} colour={look.wall} />
        <Block at={[W / 2, 2.5, 0]} size={[0.3, 5, D]} colour={look.wall} />
        <Block at={[0, 4.9, -D / 2 + 0.2]} size={[W, 0.3, 0.3]} colour={look.trim} />
        {[-W / 4, W / 4].map((x) => (
          <Block
            key={x}
            at={[x, 2.6, -D / 2 + 0.17]}
            size={[1.6, 1.4, 0.05]}
            colour="#cfe8ff"
            emissive="#7ab0d8"
          />
        ))}
        <group ref={lamp} position={[0, 4.6, 0]}>
          <Post at={[0, -0.6, 0]} radius={0.02} height={0.6} colour="#3a2c1e" />
          <Block at={[0, -0.8, 0]} size={[0.4, 0.4, 0.4]} colour="#fff0b0" emissive="#ffb84a" />
        </group>
        <pointLight position={[0, 4, 1]} intensity={30} distance={18} color="#ffe2b0" />
        <Furniture spot={spot} level={level} relics={relics} picked={picked} />
      </group>
      <CaptainMesh sim={warden} />
    </group>
  );
}
