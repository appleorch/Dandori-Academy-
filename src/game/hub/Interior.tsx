import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import type { Group, Mesh } from 'three';
import type { CampaignState } from '../campaign/campaign';
import { CreatureStatue } from '../rendering/EnemyMeshes';
import { Baked } from '../rendering/Baked';
import { RelicModel } from '../rendering/models/RelicModel';
import { Block, KIND_TINT, Post } from './BuildingMesh';
import type { HubSpot } from './layout';
import { galleries, habitatLook, specimens } from './museum';
import { DOOR_WIDTH, type Prop, type Room, type RoomSprout, type Station } from './rooms';
import { useSproutFigures } from './sproutFigure';
import { Habitat, PenMesh } from './Habitat';
import { PlaceBuildingMesh } from './PlaceBuildingMesh';
import { hubZoom } from './hubZoom';
import { gatherSpot, roomShow, SHOW_SECONDS, showProgress, type Show } from './roomShow';
import { MeshBasicMaterial } from 'three';

/** Where the rooms are built: well away from the grounds, out of sight. */
export const INTERIOR_AT = { x: 0, z: 400 } as const;
/** The camera's distance behind and above the Warden indoors: closer than outside. */
export const ROOM_CAMERA = { back: 8.5, up: 8 } as const;

/** The places that have a room to walk into. */
export function hasInterior(spot: HubSpot | null): boolean {
  return (
    spot !== null &&
    (spot.kind === 'building' ||
      spot.kind === 'cottage' ||
      spot.kind === 'vault' ||
      spot.kind === 'way')
  );
}

const WALL_HIGH = 4.2;
/** The front wall is kept low, so the camera sees in over it. */
const FRONT_HIGH = 0.7;
/** How near the Warden a relic must be to be drawn in full; further off, a plain stand-in. */
const RELIC_SHOW = 13;

type V3 = [number, number, number];

/** One piece of furniture, drawn about its own middle on the floor. */
function PropMesh({ prop }: { prop: Prop }): ReactNode {
  const { w, d } = prop;
  const c = prop.colour;
  const turn = prop.angle ?? (prop.turned ? Math.PI / 2 : 0);
  // Pieces are drawn along x; a turned prop is rotated, its footprint already swapped.
  const len = prop.turned ? d : w;
  const dep = prop.turned ? w : d;
  const body = ((): ReactNode => {
    switch (prop.kind) {
      case 'bunk':
        return (
          <>
            {[0, 1].map((tier) => (
              <group key={tier} position={[0, 0.45 + tier * 1, 0]}>
                <Block at={[0, 0, 0]} size={[len, 0.22, dep]} colour="#7a5232" />
                <Block
                  at={[0, 0.17, 0.15]}
                  size={[len - 0.1, 0.12, dep - 0.6]}
                  colour={c ?? '#c8432f'}
                />
                <Block
                  at={[0, 0.2, -dep / 2 + 0.3]}
                  size={[len - 0.3, 0.16, 0.4]}
                  colour="#f4ecd8"
                />
              </group>
            ))}
            {[-1, 1].flatMap((sx) =>
              [-1, 1].map((sz) => (
                <Post
                  key={`${sx}${sz}`}
                  at={[(sx * len) / 2.2, 0, (sz * dep) / 2.2]}
                  radius={0.06}
                  height={1.8}
                  colour="#5a3a22"
                />
              )),
            )}
          </>
        );
      case 'bed':
        return (
          <>
            <Block at={[0, 0.25, 0]} size={[len, 0.5, dep]} colour="#7a5232" />
            <Block at={[0, 0.56, 0.2]} size={[len - 0.1, 0.14, dep - 0.6]} colour="#6a8ad8" />
            <Block at={[0, 0.6, -dep / 2 + 0.35]} size={[len - 0.4, 0.2, 0.45]} colour="#f4ecd8" />
            <Block at={[0, 0.7, -dep / 2 + 0.05]} size={[len, 1.4, 0.12]} colour="#5a3a22" />
          </>
        );
      case 'stove':
        return (
          <>
            <Post at={[0, 0, 0]} radius={0.5} top={0.45} height={1.1} colour="#2e2a2a" sides={12} />
            <Block
              at={[0, 0.45, 0.42]}
              size={[0.4, 0.3, 0.1]}
              colour="#ff8a3a"
              emissive="#ff6a1a"
            />
            <Post at={[0, 1.1, 0]} radius={0.12} height={2.4} colour="#3a3434" />
          </>
        );
      case 'desk':
        return (
          <>
            <Block at={[0, 0.78, 0]} size={[len, 0.1, dep]} colour="#8a5a32" />
            <Block at={[-len / 2 + 0.3, 0.38, 0]} size={[0.5, 0.76, dep - 0.1]} colour="#6a4426" />
            <Block at={[len / 2 - 0.3, 0.38, 0]} size={[0.5, 0.76, dep - 0.1]} colour="#6a4426" />
            <Block at={[0.2, 0.86, 0.05]} size={[0.7, 0.06, 0.5]} colour="#f4ecd8" />
            <Post at={[-0.6, 0.83, -0.2]} radius={0.08} height={0.2} colour="#2a3a6a" />
            <Block at={[0.3, 0.92, -0.25]} size={[0.02, 0.15, 0.02]} colour="#c9a040" />
          </>
        );
      case 'chair':
        return (
          <>
            <Block at={[0, 0.45, 0]} size={[0.6, 0.08, 0.6]} colour="#8a5a32" />
            <Block at={[0, 0.85, -0.27]} size={[0.6, 0.8, 0.07]} colour="#7a4a2a" />
            <Block at={[0, 0.2, 0]} size={[0.5, 0.4, 0.5]} colour="#5a3a22" />
          </>
        );
      case 'seedbench':
        return (
          <>
            <Block at={[0, 0.75, 0]} size={[len, 0.12, dep]} colour="#8a6a42" />
            <Block at={[0, 0.35, 0]} size={[len - 0.2, 0.06, dep - 0.2]} colour="#6a4a2a" />
            {[-1, 1].flatMap((sx) =>
              [-1, 1].map((sz) => (
                <Post
                  key={`${sx}${sz}`}
                  at={[(sx * len) / 2.3, 0, (sz * dep) / 2.5]}
                  radius={0.05}
                  height={0.75}
                  colour="#5a3a22"
                />
              )),
            )}
            {[-0.9, -0.3, 0.3, 0.9].map((x, i) => (
              <group key={x} position={[x * (len / 2.6), 0.81, 0]}>
                <Post at={[0, 0, 0]} radius={0.16} top={0.2} height={0.25} colour="#b8643a" />
                <Post
                  at={[0, 0.25, 0]}
                  radius={0.04}
                  height={0.18 + (i % 2) * 0.12}
                  colour="#3a6a2a"
                />
                <mesh position={[0, 0.48 + (i % 2) * 0.12, 0]} scale={[1, 0.5, 1]}>
                  <sphereGeometry args={[0.13, 8, 6]} />
                  <meshStandardMaterial color="#7ad36a" />
                </mesh>
              </group>
            ))}
          </>
        );
      case 'mossbed':
        return (
          <>
            <Block at={[0, 0.15, 0]} size={[len, 0.3, dep]} colour="#7a6a52" />
            <mesh position={[0, 0.32, 0]} scale={[len / 2, 0.22, dep / 2]}>
              <sphereGeometry args={[0.95, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#5f9a4a" roughness={1} />
            </mesh>
          </>
        );
      case 'counter':
        return (
          <>
            <Block at={[0, 0.5, 0]} size={[len, 1, dep]} colour="#8a5a32" />
            <Block at={[0, 1.04, 0]} size={[len + 0.2, 0.08, dep + 0.2]} colour="#c8432f" />
            <Block at={[-1.6, 1.25, 0]} size={[0.6, 0.35, 0.4]} colour="#c9a040" />
            <Post at={[1.4, 1.08, 0]} radius={0.15} height={0.3} colour="#4a7ab8" />
            <Post at={[2.1, 1.08, 0.1]} radius={0.12} height={0.24} colour="#d8a030" />
          </>
        );
      case 'shelf':
      case 'bookcase':
        return (
          <>
            <Block at={[0, 1.2, 0]} size={[len, 2.4, dep]} colour="#6a4426" />
            {[0.5, 1.2, 1.9].map((y, row) => (
              <group key={y}>
                <Block
                  at={[0, y - 0.18, dep / 2 - 0.15]}
                  size={[len - 0.2, 0.06, 0.3]}
                  colour="#8a5a32"
                />
                {Array.from({ length: Math.round(len * 2.2) }, (_, i) => (
                  <Block
                    key={i}
                    at={[-len / 2 + 0.3 + i * 0.44, y + 0.05, dep / 2 - 0.12]}
                    size={[
                      prop.kind === 'bookcase' ? 0.12 : 0.3,
                      prop.kind === 'bookcase' ? 0.42 : 0.3,
                      0.26,
                    ]}
                    colour={
                      ['#c8432f', '#3f6aa8', '#d8a030', '#4f8a46', '#f4ecd8'][(i + row * 2) % 5]
                    }
                  />
                ))}
              </group>
            ))}
          </>
        );
      case 'wardrobe':
        return (
          <>
            <Block at={[0, 1.2, 0]} size={[len, 2.4, dep]} colour="#7a4a2a" />
            <Block at={[0, 2.46, 0]} size={[len + 0.15, 0.12, dep + 0.15]} colour="#5a3220" />
            <Block at={[0, 1.2, dep / 2 + 0.01]} size={[0.03, 2.1, 0.02]} colour="#3a2214" />
            {[-0.15, 0.15].map((x) => (
              <Post
                key={x}
                at={[x, 1.15, dep / 2 + 0.03]}
                radius={0.04}
                height={0.1}
                colour="#c9a040"
              />
            ))}
          </>
        );
      case 'hearth':
        return (
          <>
            <Block at={[0, 0.9, 0]} size={[len, 1.8, dep]} colour="#8a7a6a" />
            <Block at={[0, 0.5, dep / 2 - 0.1]} size={[len * 0.5, 0.8, 0.3]} colour="#2a1a14" />
            <Block
              at={[0, 0.3, dep / 2 - 0.05]}
              size={[len * 0.35, 0.3, 0.2]}
              colour="#ffb04a"
              emissive="#ff6a1a"
            />
            <Block at={[0, 1.85, 0.1]} size={[len + 0.3, 0.12, dep + 0.2]} colour="#6a4426" />
            <Block at={[0, 3, -0.1]} size={[len * 0.45, 2.2, dep * 0.6]} colour="#7a6a5a" />
            <pointLight
              position={[0, 0.6, dep / 2 + 0.6]}
              intensity={6}
              distance={5}
              color="#ff9a4a"
            />
          </>
        );
      case 'rug':
        return (
          <>
            <Block at={[0, 0.02, 0]} size={[len, 0.03, dep]} colour={c ?? '#c8432f'} />
            <Block at={[0, 0.035, 0]} size={[len - 0.6, 0.02, dep - 0.6]} colour="#d8a030" />
            <Block at={[0, 0.04, 0]} size={[len - 1, 0.02, dep - 1]} colour={c ?? '#c8432f'} />
          </>
        );
      case 'dummy':
        return (
          <>
            <Post at={[0, 0, 0]} radius={0.35} height={0.12} colour="#5a3a22" />
            <Post at={[0, 0, 0]} radius={0.06} height={1.2} colour="#6a4426" />
            <mesh position={[0, 1.1, 0]} scale={[1, 1.15, 0.9]} castShadow>
              <sphereGeometry args={[0.38, 10, 8]} />
              <meshStandardMaterial color="#d8b860" roughness={1} />
            </mesh>
            <Block at={[0.1, 1.25, 0.32]} size={[0.12, 0.12, 0.05]} colour="#3a2a1e" />
            <Block at={[-0.15, 0.95, 0.33]} size={[0.25, 0.2, 0.04]} colour="#a04a2a" />
          </>
        );
      case 'cone':
        return <Post at={[0, 0, 0]} radius={0.25} top={0.02} height={0.55} colour="#ff7a2a" />;
      case 'sacks':
        return (
          <>
            {[-0.35, 0.35].map((x, i) => (
              <mesh key={x} position={[x, 0.32, 0]} scale={[0.9, 1, 0.8]} castShadow>
                <sphereGeometry args={[0.4, 10, 8]} />
                <meshStandardMaterial color={i ? '#c8b080' : '#b89a68'} roughness={1} />
              </mesh>
            ))}
            <mesh position={[0, 0.8, 0]} scale={[0.9, 0.8, 0.8]}>
              <sphereGeometry args={[0.36, 10, 8]} />
              <meshStandardMaterial color="#d0b888" roughness={1} />
            </mesh>
          </>
        );
      case 'barrel':
        return (
          <>
            <Post
              at={[0, 0, 0]}
              radius={0.42}
              top={0.42}
              height={1}
              colour={c ?? '#7a5232'}
              sides={12}
            />
            {[0.15, 0.8].map((y) => (
              <Post
                key={y}
                at={[0, y, 0]}
                radius={0.44}
                height={0.06}
                colour="#3a3434"
                sides={12}
              />
            ))}
          </>
        );
      case 'locker':
        return (
          <>
            <Block at={[0, 1, 0]} size={[len - 0.08, 2, dep]} colour="#4a6a7a" />
            <Block at={[0, 1.6, dep / 2 + 0.01]} size={[0.6, 0.06, 0.02]} colour="#2a3a44" />
            <Block at={[0, 1.45, dep / 2 + 0.01]} size={[0.6, 0.06, 0.02]} colour="#2a3a44" />
            <Post at={[0.35, 1, dep / 2]} radius={0.04} height={0.12} colour="#c9a040" />
          </>
        );
      case 'kiln':
        return (
          <>
            <Post at={[0, 0, 0]} radius={1.8} top={1.4} height={2.2} colour="#7aa05a" sides={14} />
            <mesh position={[0, 2.2, 0]} scale={[1, 0.7, 1]} castShadow>
              <sphereGeometry args={[1.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#6a8a4a" />
            </mesh>
            <Block at={[0, 0.7, 1.55]} size={[1, 1, 0.4]} colour="#c8ff7a" emissive="#7ad040" />
            <Post at={[0, 3, 0]} radius={0.3} height={1} colour="#5a7a3a" />
            <pointLight position={[0, 1, 2.4]} intensity={5} distance={6} color="#c8ff7a" />
          </>
        );
      case 'anvil':
        return (
          <>
            <Block at={[0, 0.3, 0]} size={[0.5, 0.6, 0.4]} colour="#3a3434" />
            <Block at={[0, 0.72, 0]} size={[len, 0.24, dep]} colour="#4a4848" />
            <Post at={[0, 0, 0]} radius={0.5} height={0.15} colour="#6a4426" />
          </>
        );
      case 'pool':
        return (
          <>
            <Block at={[0, 0.2, 0]} size={[len, 0.4, dep]} colour={c ?? '#b8bcc6'} />
            <Block
              at={[0, 0.36, 0]}
              size={[len - 0.4, 0.06, dep - 0.4]}
              colour="#4a90d0"
              emissive="#1a4a80"
            />
          </>
        );
      case 'block':
        return (
          <>
            <Block at={[0, 0.6, 0]} size={[len, 1.2, dep]} colour="#8a8a96" />
            <Block at={[0.2, 1.4, -0.1]} size={[0.8, 0.4, 0.7]} colour="#9a9aa6" />
          </>
        );
      case 'coil':
        return (
          <>
            <Post at={[0, 0, 0]} radius={0.5} height={0.3} colour="#3a3434" />
            <Post at={[0, 0.3, 0]} radius={0.12} height={1.6} colour="#c87a3a" />
            {[0.6, 0.9, 1.2, 1.5].map((y) => (
              <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.32, 0.04, 6, 16]} />
                <meshStandardMaterial color="#d8a040" metalness={0.6} roughness={0.4} />
              </mesh>
            ))}
            <mesh position={[0, 2, 0]}>
              <sphereGeometry args={[0.22, 12, 8]} />
              <meshStandardMaterial color="#fff4a0" emissive="#f0d020" emissiveIntensity={1.2} />
            </mesh>
          </>
        );
      case 'bramble':
        return (
          <>
            {[0, 1, 2, 3, 4].map((i) => (
              <mesh
                key={i}
                position={[Math.cos(i * 1.3) * 0.35, 0.4 + (i % 2) * 0.3, Math.sin(i * 1.3) * 0.35]}
                castShadow
              >
                <icosahedronGeometry args={[0.45, 0]} />
                <meshStandardMaterial color={i % 2 ? '#4a6a2a' : '#5a3a6a'} flatShading />
              </mesh>
            ))}
          </>
        );
      case 'banner':
        return (
          <>
            <Block at={[0, 3.4, 0]} size={[len + 0.2, 0.08, 0.08]} colour="#5a3a22" />
            <Block at={[0, 2.5, 0.02]} size={[len, 1.7, 0.04]} colour={c ?? '#c9a040'} />
            <Block at={[0, 2.5, 0.05]} size={[len * 0.4, 0.4, 0.02]} colour="#f4ecd8" />
          </>
        );
      case 'lamp':
        return (
          <>
            <Post at={[0, 0, 0]} radius={0.2} height={0.1} colour="#3a3434" />
            <Post at={[0, 0, 0]} radius={0.04} height={1.5} colour="#3a3434" />
            <Block
              at={[0, 1.65, 0]}
              size={[0.3, 0.35, 0.3]}
              colour="#fff0b0"
              emissive={c ?? '#ffb84a'}
            />
            <pointLight position={[0, 1.7, 0.4]} intensity={4} distance={5} color="#ffd890" />
          </>
        );
      case 'trough':
        return (
          <>
            <Block at={[0, 0.35, 0]} size={[len, 0.7, dep]} colour="#7a5232" />
            <Block
              at={[0, 0.66, 0]}
              size={[len - 0.2, 0.06, dep - 0.2]}
              colour={c ?? '#ffc84a'}
              emissive="#a06a10"
            />
          </>
        );
      case 'mannequin':
        return (
          <>
            <Post at={[0, 0, 0]} radius={0.3} height={0.08} colour="#5a3a22" />
            <Post at={[0, 0, 0]} radius={0.04} height={0.9} colour="#5a3a22" />
            <Post at={[0, 0.9, 0]} radius={0.3} top={0.22} height={0.7} colour="#3f6aa8" />
            <mesh position={[0, 1.78, 0]}>
              <sphereGeometry args={[0.18, 10, 8]} />
              <meshStandardMaterial color="#e8d8c0" />
            </mesh>
            <Post at={[0, 1.9, 0]} radius={0.28} top={0.12} height={0.25} colour="#c8432f" />
          </>
        );
      case 'crate':
        return (
          <>
            <Block at={[0, 0.45, 0]} size={[0.9, 0.9, 0.9]} colour="#a07848" />
            <Block at={[0, 0.45, 0.46]} size={[0.92, 0.12, 0.02]} colour="#6a4426" />
          </>
        );
      case 'track':
        return (
          <mesh
            position={[0, 0.03, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[len / 2, dep / 2, 1]}
          >
            <ringGeometry args={[0.72, 0.98, 40]} />
            <meshStandardMaterial color={c ?? '#d8b080'} roughness={1} />
          </mesh>
        );
      case 'table':
        return (
          <>
            <Block at={[0, 0.75, 0]} size={[len, 0.1, dep]} colour="#8a5a32" />
            <Post at={[0, 0, 0]} radius={0.12} height={0.72} colour="#6a4426" />
            <Block at={[0.3, 0.83, 0]} size={[0.6, 0.05, 0.45]} colour="#c8b070" />
            <Post at={[-0.5, 0.8, 0.2]} radius={0.12} height={0.15} colour="#f4ecd8" />
          </>
        );
      case 'mirror':
        return (
          <>
            <Block at={[0, 1, 0]} size={[len, 1.8, dep]} colour="#7a4a2a" />
            <Block
              at={[0, 1.05, dep / 2 + 0.01]}
              size={[len - 0.2, 1.5, 0.02]}
              colour="#cfe8ff"
              emissive="#4a6a8a"
            />
          </>
        );
      case 'ropes':
        return (
          <>
            <Block at={[0, 0.1, 0]} size={[len, 0.2, dep]} colour="#c8a870" />
            {[-1, 1].flatMap((sx) =>
              [-1, 1].map((sz) => (
                <Post
                  key={`${sx}${sz}`}
                  at={[(sx * len) / 2, 0, (sz * dep) / 2]}
                  radius={0.1}
                  height={1.3}
                  colour="#a04a2a"
                />
              )),
            )}
            {[0.7, 1.1].flatMap((y) => [
              <Block
                key={`b${y}`}
                at={[0, y, -dep / 2]}
                size={[len, 0.05, 0.05]}
                colour="#f4ecd8"
              />,
              <Block
                key={`l${y}`}
                at={[-len / 2, y, 0]}
                size={[0.05, 0.05, dep]}
                colour="#f4ecd8"
              />,
              <Block
                key={`r${y}`}
                at={[len / 2, y, 0]}
                size={[0.05, 0.05, dep]}
                colour="#f4ecd8"
              />,
            ])}
          </>
        );
      case 'partition':
        return <Block at={[0, 1.6, 0]} size={[len, 3.2, dep]} colour="#4a4660" />;
      case 'signpost':
        return (
          <>
            <Post at={[0, 0, 0]} radius={0.06} height={1.6} colour="#6a4426" />
            <Block at={[0, 1.3, 0.05]} size={[1, 0.6, 0.05]} colour="#2a3a2a" />
            <Block at={[0, 1.3, 0.08]} size={[0.8, 0.05, 0.01]} colour="#f4ecd8" />
          </>
        );
      case 'flowers':
        return (
          <>
            <Block at={[0, 0.15, 0]} size={[len, 0.3, dep]} colour="#6a4a2a" />
            {Array.from({ length: 6 }, (_, i) => (
              <mesh
                key={i}
                position={[((i % 3) - 1) * 0.35, 0.45, (Math.floor(i / 3) - 0.5) * 0.4]}
              >
                <sphereGeometry args={[0.13, 8, 6]} />
                <meshStandardMaterial color={['#ff7aa8', '#ffd040', '#b07aff'][i % 3]} />
              </mesh>
            ))}
          </>
        );
      case 'bell':
        return (
          <>
            <Block at={[-0.35, 0.8, 0]} size={[0.08, 1.6, 0.08]} colour="#5a3a22" />
            <Block at={[0.35, 0.8, 0]} size={[0.08, 1.6, 0.08]} colour="#5a3a22" />
            <Block at={[0, 1.6, 0]} size={[0.8, 0.08, 0.08]} colour="#5a3a22" />
            <Post at={[0, 1.05, 0]} radius={0.24} top={0.1} height={0.45} colour={c ?? '#c9a040'} />
          </>
        );
      case 'placeBuilding':
        return <PlaceBuildingMesh id={prop.building ?? null} />;
      case 'pen':
        return <PenMesh w={len} d={dep} home={prop.home ?? 'quad'} seed={prop.seed ?? 0} />;
      case 'target':
        return (
          <>
            <Post at={[0, 0, 0]} radius={0.06} height={0.9} colour="#6a4a2a" />
            {[
              [0.42, '#f4e8c8'],
              [0.28, '#2e5f8a'],
              [0.14, '#d8402a'],
            ].map(([r, colour], i) => (
              <mesh key={i} position={[0, 1.2, 0.06 + i * 0.01]}>
                <circleGeometry args={[r as number, 20]} />
                <meshStandardMaterial color={colour as string} side={2} />
              </mesh>
            ))}
          </>
        );
      case 'lawn':
        return (
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[len, dep]} />
            <meshStandardMaterial color="#6f9a52" roughness={1} />
          </mesh>
        );
      case 'shrub': {
        const tall = (prop.seed ?? 0) % 3 === 0;
        return tall ? (
          <>
            <Post at={[0, 0, 0]} radius={0.1} height={1.3} colour="#6a4a2a" sides={6} />
            <mesh position={[0, 1.7, 0]} castShadow>
              <icosahedronGeometry args={[0.75, 0]} />
              <meshStandardMaterial color="#3f7a3a" roughness={1} flatShading />
            </mesh>
          </>
        ) : (
          <mesh position={[0, 0.35, 0]} scale={[0.55, 0.42, 0.5]} castShadow>
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color={(prop.seed ?? 0) % 2 ? '#4f8a3e' : '#5d9a48'}
              roughness={1}
              flatShading
            />
          </mesh>
        );
      }
      case 'pathway':
        if (c === 'round')
          return (
            <mesh position={[0, 0.051, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[len / 2, 20]} />
              <meshStandardMaterial color="#c8b48a" roughness={1} />
            </mesh>
          );
        return (
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[len, dep]} />
            <meshStandardMaterial color="#c8b48a" roughness={1} />
          </mesh>
        );
      case 'void':
        return null;
      case 'pedestal':
        return (
          <>
            <Post
              at={[0, 0, 0]}
              radius={len / 2}
              top={len / 2 - 0.1}
              height={0.3}
              colour={c ?? '#b8bcc6'}
              sides={16}
            />
            <Post
              at={[0, 0.3, 0]}
              radius={len / 2 - 0.2}
              height={0.5}
              colour="#d8d0c0"
              sides={16}
            />
            {/* A hall's keepsake (the vault's pedestals carry beasts instead). */}
            {!prop.creature && (
              <>
                <Post at={[0, 0.8, 0]} radius={0.35} top={0.45} height={0.25} colour="#c9a040" />
                <mesh position={[0, 1.4, 0]}>
                  <sphereGeometry args={[0.38, 16, 12]} />
                  <meshStandardMaterial
                    color={c ?? '#ffffff'}
                    emissive={c ?? '#ffffff'}
                    emissiveIntensity={0.9}
                  />
                </mesh>
                <pointLight
                  position={[0, 1.6, 0.6]}
                  intensity={4}
                  distance={5}
                  color={c ?? '#ffffff'}
                />
              </>
            )}
          </>
        );
      case 'plinth':
        return (
          <>
            <Block at={[0, 0.45, 0]} size={[0.6, 0.9, 0.6]} colour="#d8d0c0" />
            <Block at={[0, 0.92, 0]} size={[0.75, 0.06, 0.75]} colour="#c9a040" />
          </>
        );
    }
  })();
  return (
    <group position={[prop.x, 0, prop.z]} rotation={[0, turn, 0]}>
      {body}
    </group>
  );
}

/** Whether a spot on a room's floor is clear of its walls and solid furniture. */
function openFloor(room: Room, x: number, z: number): boolean {
  if (Math.abs(x) > room.w / 2 - 0.8 || z < -room.d / 2 + 0.8 || z > room.d / 2 - 1.6) return false;
  return room.props.every(
    (p) => !p.solid || Math.abs(p.x - x) > p.w / 2 + 0.45 || Math.abs(p.z - z) > p.d / 2 + 0.45,
  );
}

/** Turns a heading toward another by at most a share of the way. */
const turnToward = (from: number, to: number, share: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, share);

/**
 * A Sproutling at home, each with its own size, pace and rhythm. Asleep it breathes and now and
 * then rolls over; busy it works with a bob and a sway, stopping for a stretch every so often;
 * wandering it walks to a spot, looks about or turns to chat with whoever is near, and goes on.
 * Any awake one turns and hops to greet the Warden coming close.
 */
function RoomSproutling({
  sprout,
  figure,
  seed,
  room,
  local,
  others,
  count,
}: {
  sprout: RoomSprout;
  /** How many Sproutlings are in the room, to stand them round a show. */
  count: number;
  figure: ReturnType<typeof useSproutFigures>;
  seed: number;
  room: Room;
  local: MutableRefObject<{ x: number; z: number }>;
  /** Everyone's current places, shared, so a wanderer can find someone to chat to. */
  others: { x: number; z: number }[];
}) {
  const ref = useRef<Group>(null);
  const y = sprout.y ?? 0;
  const me = useMemo(() => {
    let r = seed * 4111 + sprout.kind.length * 97 + 7;
    const rand = () => {
      r = (r * 9301 + 49297) % 233280;
      return r / 233280;
    };
    return {
      rand,
      x: sprout.x,
      z: sprout.z,
      tx: sprout.x,
      tz: sprout.z,
      facing: sprout.turn,
      wait: 0.5 + rand() * 3,
      size: 0.88 + rand() * 0.24,
      pace: 0.8 + rand() * 0.7,
      beat: 4 + rand() * 2.5,
      // Seconds to the next break in the work, and how long one lasts.
      work: 4 + rand() * 8,
      rest: 0,
      greet: 0,
      greeted: -99,
      chat: -1,
      roll: 0,
    };
  }, [seed, sprout]);
  useFrame(({ clock }, delta) => {
    const g = ref.current;
    if (!g) return;
    const dt = Math.min(delta, 0.1);
    const t = clock.elapsedTime + seed * 1.7;
    const m = me;
    // The building's show (I2): everyone up and at the work, the sleepers bouncing in bed.
    const progress = showProgress();
    const show = progress === null ? null : roomShow.show;
    if (show && progress !== null) {
      if (sprout.pose === 'sleep') {
        if (show.motion === 'wake') {
          const bounce = Math.abs(Math.sin(progress * Math.PI * 7)) * 0.4 * (1 - progress);
          g.position.set(m.x, y + bounce, m.z);
          g.rotation.y = sprout.turn + Math.sin(t * 7) * 0.3;
          return;
        }
      } else {
        const spot = gatherSpot(seed, count, show);
        const dx = spot.x - m.x;
        const dz = spot.z - m.z;
        const dist = Math.hypot(dx, dz);
        let hop: number;
        let lean = 0;
        const step = Math.min(dist, 3.4 * dt);
        const nx = m.x + (dx / Math.max(dist, 1e-3)) * step;
        const nz = m.z + (dz / Math.max(dist, 1e-3)) * step;
        // On its way, unless furniture is in the way: then it joins in from where it is.
        if (dist > 0.08 && progress < 0.85 && openFloor(room, nx, nz)) {
          m.x = nx;
          m.z = nz;
          m.facing = turnToward(m.facing, Math.atan2(dx, dz), dt * 9);
          hop = Math.abs(Math.sin(t * 12)) * 0.1;
        } else {
          m.facing = turnToward(m.facing, Math.atan2(show.tx - m.x, show.tz - m.z), dt * 9);
          if (show.motion === 'bop') {
            // Set about it: a lunge at the work and back, over and over.
            lean = Math.max(0, Math.sin(t * 11 + seed)) * 0.28;
            hop = lean * 0.3;
          } else {
            hop = Math.abs(Math.sin(t * 8 + seed)) * 0.32;
          }
        }
        others[seed] = { x: m.x, z: m.z };
        g.position.set(m.x + Math.sin(m.facing) * lean, y + hop, m.z + Math.cos(m.facing) * lean);
        g.rotation.y = m.facing;
        g.rotation.x = lean * 0.8;
        g.scale.setScalar(m.size);
        return;
      }
    }
    if (sprout.pose === 'sleep') {
      g.scale.set(m.size, m.size * (1 + Math.sin(t * 1.4) * 0.04), m.size);
      // Now and then a roll over in its sleep.
      m.roll -= dt;
      if (m.roll < -12 - (seed % 5) * 3) m.roll = 1.2;
      g.rotation.y = sprout.turn + (m.roll > 0 ? Math.sin((m.roll / 1.2) * Math.PI) * 0.6 : 0);
      return;
    }
    // A greeting: the Warden comes close, and it turns and gives two little hops.
    const wx = local.current.x;
    const wz = local.current.z;
    const toWarden = Math.hypot(wx - m.x, wz - m.z);
    if (toWarden < 1.9 && t - m.greeted > 9) {
      m.greeted = t;
      m.greet = 1.1;
    }
    let hop = 0;
    let moving = false;
    if (m.greet > 0) {
      m.greet -= dt;
      m.facing = turnToward(m.facing, Math.atan2(wx - m.x, wz - m.z), dt * 8);
      hop = Math.abs(Math.sin(m.greet * Math.PI * 1.8)) * 0.28;
    } else if (sprout.pose === 'wander') {
      if (m.wait > 0) {
        m.wait -= dt;
        // A chat with a neighbour: face them and bob along.
        const mate = m.chat >= 0 ? others[m.chat] : undefined;
        if (mate) {
          m.facing = turnToward(m.facing, Math.atan2(mate.x - m.x, mate.z - m.z), dt * 4);
          hop = Math.abs(Math.sin(t * 3.2)) * 0.05;
        } else {
          m.facing += Math.sin(t * 0.7) * dt * 0.4;
        }
        if (m.wait <= 0) {
          m.chat = -1;
          for (let i = 0; i < 8; i++) {
            const a = m.rand() * Math.PI * 2;
            const r = 1.5 + m.rand() * 4;
            const x = m.x + Math.sin(a) * r;
            const z = m.z + Math.cos(a) * r;
            if (openFloor(room, x, z) && openFloor(room, (x + m.x) / 2, (z + m.z) / 2)) {
              m.tx = x;
              m.tz = z;
              break;
            }
          }
        }
      } else {
        const dx = m.tx - m.x;
        const dz = m.tz - m.z;
        const dist = Math.hypot(dx, dz);
        const step = Math.min(dist, m.pace * dt);
        const nx = m.x + (dx / Math.max(dist, 1e-3)) * step;
        const nz = m.z + (dz / Math.max(dist, 1e-3)) * step;
        if (dist < 0.08 || !openFloor(room, nx, nz)) {
          m.wait = 1.5 + m.rand() * 4;
          // Someone close by? Then this pause is a chat.
          m.chat = -1;
          others.forEach((o, i) => {
            if (i !== seed && Math.hypot(o.x - m.x, o.z - m.z) < 2.6 && m.rand() < 0.7) m.chat = i;
          });
        } else {
          m.x = nx;
          m.z = nz;
          m.facing = turnToward(m.facing, Math.atan2(dx, dz), dt * 7);
          moving = true;
          hop = Math.abs(Math.sin(t * 9 * m.pace)) * 0.07;
        }
      }
    } else if (Math.hypot(sprout.x - m.x, sprout.z - m.z) > 0.05) {
      // Back to its place after a show.
      const dx = sprout.x - m.x;
      const dz = sprout.z - m.z;
      const dist = Math.hypot(dx, dz);
      const step = Math.min(dist, 2 * dt);
      m.x += (dx / dist) * step;
      m.z += (dz / dist) * step;
      m.facing = turnToward(m.facing, Math.atan2(dx, dz), dt * 7);
      moving = true;
      hop = Math.abs(Math.sin(t * 9)) * 0.07;
    } else if (sprout.pose === 'busy') {
      m.work -= dt;
      if (m.work < 0 && m.rest <= 0) m.rest = 2 + m.rand() * 2;
      if (m.rest > 0) {
        // A break: a stretch, a look round, a hop.
        m.rest -= dt;
        m.facing = turnToward(m.facing, sprout.turn + Math.PI * 0.8, dt * 2);
        hop = m.rest > 1.2 ? 0 : Math.abs(Math.sin(m.rest * 6)) * 0.12;
        if (m.rest <= 0) m.work = 5 + m.rand() * 9;
      } else {
        m.facing = turnToward(m.facing, sprout.turn + Math.sin(t * 1.3) * 0.5, dt * 6);
        hop = Math.abs(Math.sin(t * m.beat)) * 0.1;
      }
    } else {
      m.facing = turnToward(m.facing, sprout.turn + Math.sin(t * 0.5) * 0.3, dt * 3);
    }
    others[seed] = { x: m.x, z: m.z };
    g.position.set(m.x, y + hop, m.z);
    g.rotation.y = m.facing;
    // A lean into the walk.
    g.rotation.x = moving ? 0.12 : 0;
    g.scale.setScalar(m.size);
  });
  const geometry = figure?.get(sprout.kind);
  const lying = sprout.pose === 'sleep';
  return (
    <group ref={ref} position={[sprout.x, y, sprout.z]} rotation={[0, sprout.turn, 0]}>
      <group
        rotation={[lying ? -Math.PI / 2 : 0, 0, 0]}
        position={[0, lying ? 0.25 : 0, lying ? 0.4 : 0]}
      >
        {geometry ? (
          <mesh geometry={geometry} castShadow>
            <meshStandardMaterial vertexColors roughness={0.8} />
          </mesh>
        ) : (
          <>
            <mesh position={[0, 0.35, 0]} scale={[0.8, 1.1, 0.8]} castShadow>
              <sphereGeometry args={[0.28, 10, 8]} />
              <meshStandardMaterial color={KIND_TINT[sprout.kind]} />
            </mesh>
            <Post at={[0, 0.66, 0]} radius={0.02} height={0.35} colour="#3a6a2a" />
          </>
        )}
      </group>
      {lying && (
        <mesh position={[0.3, 0.9, 0]}>
          <sphereGeometry args={[0.06, 6, 4]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
        </mesh>
      )}
    </group>
  );
}

/**
 * A relic's diorama (ROADMAP E3): a disc of the ground it was found on, dressed after its
 * section (a puddle in the Orchard, a cog in the Foundry, a frost crystal at the Observatory, a
 * fallen leaf in the Wilds, a tuft of lawn on the Quad), under a little rock arch if it came up
 * from a cave. It stands on the plinth's top, under the turning relic.
 */
function Diorama({ home, cave }: { home: string; cave: boolean }) {
  const look = habitatLook(home);
  return (
    <group position={[0, -0.36, 0]}>
      <mesh receiveShadow>
        <cylinderGeometry args={[0.34, 0.36, 0.05, 18]} />
        <meshStandardMaterial color={look.floor} roughness={1} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 2.3 + 0.4) * 0.24, 0.06, Math.sin(i * 2.3 + 0.4) * 0.24]}
        >
          <coneGeometry args={[0.035, 0.1, 5]} />
          <meshStandardMaterial color={look.accent} roughness={1} />
        </mesh>
      ))}
      {home === 'orchard' && (
        <mesh position={[0.12, 0.03, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.1, 14]} />
          <meshStandardMaterial color="#4a8ab0" roughness={0.2} metalness={0.2} />
        </mesh>
      )}
      {home === 'foundry' && (
        <mesh position={[-0.16, 0.06, 0.08]} rotation={[0.3, 0, 1.2]}>
          <torusGeometry args={[0.07, 0.025, 6, 10]} />
          <meshStandardMaterial color="#b5843a" roughness={0.45} metalness={0.7} />
        </mesh>
      )}
      {home === 'observatory' && (
        <mesh position={[-0.15, 0.09, -0.1]}>
          <octahedronGeometry args={[0.07, 0]} />
          <meshStandardMaterial color="#dff0ff" roughness={0.1} transparent opacity={0.85} />
        </mesh>
      )}
      {home === 'wilds' && (
        <mesh
          position={[0.14, 0.035, -0.12]}
          rotation={[-Math.PI / 2, 0, 0.7]}
          scale={[1, 0.55, 1]}
        >
          <circleGeometry args={[0.08, 6]} />
          <meshStandardMaterial color="#d9702a" roughness={1} side={2} />
        </mesh>
      )}
      {cave && (
        <mesh position={[0, 0.02, -0.2]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.2, 0.045, 6, 12, Math.PI]} />
          <meshStandardMaterial color="#5a5248" roughness={1} />
        </mesh>
      )}
    </group>
  );
}

/** A relic turning slowly on its plinth. */
function Showpiece({ children, lit }: { children: ReactNode; lit: boolean }) {
  const turn = useRef<Group>(null);
  useFrame((_, dt) => {
    if (turn.current) turn.current.rotation.y += dt * (lit ? 0.9 : 0.3);
  });
  return <group ref={turn}>{children}</group>;
}

/**
 * The vault's exhibits on their plinths and pedestals. Relics are drawn in full only near the
 * Warden (a museum of two hundred would cost too much at once); the rest stand as a glint of
 * their colour. Empty places have a dust sheet.
 */
function Exhibits({
  room,
  state,
  local,
  near,
}: {
  room: Room;
  state: CampaignState;
  local: MutableRefObject<{ x: number; z: number }>;
  near: Station | null;
}) {
  const halls = useMemo(() => galleries(state), [state]);
  const beasts = useMemo(() => new Map(specimens(state).map((s) => [s.kind, s])), [state]);
  // Which corner of the hall is near, coarsely, so the set of full relics changes rarely.
  const [cell, setCell] = useState({
    x: Math.round(local.current.x / 4),
    z: Math.round(local.current.z / 4),
  });
  useFrame(() => {
    const x = Math.round(local.current.x / 4);
    const z = Math.round(local.current.z / 4);
    if (x !== cell.x || z !== cell.z) setCell({ x, z });
  });
  return (
    <>
      {room.props.map((prop, i) => {
        if (prop.kind === 'plinth' && prop.gallery !== undefined && prop.index !== undefined) {
          const exhibit = halls[prop.gallery]?.exhibits[prop.index];
          if (!exhibit) return null;
          const lit =
            near?.act.kind === 'relic' &&
            near.act.gallery === prop.gallery &&
            near.act.index === prop.index;
          const close = Math.hypot(prop.x - cell.x * 4, prop.z - cell.z * 4) < RELIC_SHOW;
          return (
            <group key={i} position={[prop.x, 1.3, prop.z]}>
              {exhibit.found && close && (
                <Diorama
                  home={halls[prop.gallery].section.id}
                  cave={exhibit.where !== halls[prop.gallery].section.name}
                />
              )}
              {exhibit.found ? (
                <Showpiece lit={lit}>
                  {close ? (
                    <RelicModel relic={exhibit.relic} r={0.28} />
                  ) : (
                    <mesh>
                      <octahedronGeometry args={[0.2, 0]} />
                      <meshStandardMaterial color="#e8c860" metalness={0.5} roughness={0.4} />
                    </mesh>
                  )}
                </Showpiece>
              ) : (
                <mesh position={[0, -0.2, 0]}>
                  <coneGeometry args={[0.3, 0.45, 8]} />
                  <meshStandardMaterial color="#a8a29a" roughness={1} />
                </mesh>
              )}
              {lit && (
                <pointLight position={[0, 1, 0.5]} intensity={5} distance={3.5} color="#fff2d0" />
              )}
            </group>
          );
        }
        if (prop.kind === 'pen' && prop.creature) {
          const beast = beasts.get(prop.creature);
          const beaten = beast?.beaten ?? 0;
          const at = { x: prop.x, z: prop.z };
          return (
            <group key={i} position={[prop.x, 0, prop.z]}>
              {beast?.met ? (
                <Habitat
                  kind={prop.creature}
                  w={prop.w}
                  d={prop.d}
                  count={Math.max(1, beaten)}
                  boss={beast?.boss ?? false}
                  watch={() => ({ x: local.current.x - at.x, z: local.current.z - at.z })}
                />
              ) : (
                // Not met yet: an empty pen with a covered sign.
                <mesh position={[0, 0.5, 0]} castShadow>
                  <coneGeometry args={[0.5, 0.9, 8]} />
                  <meshStandardMaterial color="#5a5470" roughness={1} />
                </mesh>
              )}
            </group>
          );
        }
        if (prop.kind === 'pedestal' && prop.creature) {
          const beast = beasts.get(prop.creature);
          const shown = beast?.met ?? false;
          return (
            <group key={i} position={[prop.x, 0.8, prop.z]}>
              {shown ? (
                <group rotation={[0, 0.5, 0]}>
                  <CreatureStatue kind={prop.creature} height={beast?.boss ? 2.2 : 1.4} />
                </group>
              ) : (
                <mesh position={[0, 0.55, 0]} castShadow>
                  <coneGeometry args={[0.7, 1.1, 10]} />
                  <meshStandardMaterial color="#5a5470" roughness={1} />
                </mesh>
              )}
            </group>
          );
        }
        return null;
      })}
    </>
  );
}

/** A soft ring on the floor under the thing within reach. */
/** How many bits a show's burst throws, and in how many waves. */
const BURST_BITS = 18;
const BURST_WAVES = 2;

/** One bit of a burst, a seconds into its wave: where it is, by the burst's kind. */
function burstAt(kind: Show['burst'], i: number, a: number): [number, number, number] {
  const turn = (i / BURST_BITS) * Math.PI * 2 + i * 0.37;
  const out = 0.6 + ((i * 7) % 5) * 0.12;
  switch (kind) {
    case 'sparks':
      return [
        Math.sin(turn) * out * 2.6 * a,
        0.9 + 3.2 * a - 4.9 * a * a,
        Math.cos(turn) * out * 2.6 * a,
      ];
    case 'splash':
      return [
        Math.sin(turn) * out * 1.2 * a,
        0.4 + 4.2 * a - 6 * a * a,
        Math.cos(turn) * out * 1.2 * a,
      ];
    case 'puff':
      return [Math.sin(turn) * out * 0.7 * a, 0.6 + 1.1 * a, Math.cos(turn) * out * 0.7 * a];
    case 'petals':
      return [
        Math.sin(turn + a * 2) * out * 1.4 * a,
        1.6 + 1.2 * a - 1.4 * a * a,
        Math.cos(turn + a * 2) * out * 1.4 * a,
      ];
    case 'glow':
      return [Math.sin(turn) * out * 0.9, 0.3 + 1.6 * a, Math.cos(turn) * out * 0.9];
  }
}

/** The burst over the work while a show runs: sparks, a splash, steam, petals or a glow. */
function ShowBurstFx() {
  const group = useRef<Group>(null);
  const bits = useRef<(Mesh | null)[]>([]);
  const material = useMemo(
    () => new MeshBasicMaterial({ transparent: true, depthWrite: false }),
    [],
  );
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const progress = showProgress();
    const show = roomShow.show;
    g.visible = progress !== null && show !== null;
    if (progress === null || !show) return;
    g.position.set(show.tx, 0, show.tz);
    const wave = SHOW_SECONDS / BURST_WAVES;
    const a = ((progress * SHOW_SECONDS) % wave) / wave;
    material.color.set(show.colour);
    material.opacity = 0.9 * (1 - a);
    const size = show.burst === 'puff' ? 1 + a * 2.5 : show.burst === 'glow' ? 0.8 : 1;
    bits.current.forEach((bit, i) => {
      if (!bit) return;
      const [x, y, z] = burstAt(show.burst, i, a * 1.1);
      bit.position.set(x, Math.max(0.05, y), z);
      bit.scale.setScalar(size);
    });
  });
  return (
    <group ref={group} visible={false}>
      {Array.from({ length: BURST_BITS }, (_, i) => (
        <mesh
          key={i}
          material={material}
          ref={(mesh) => {
            bits.current[i] = mesh;
          }}
        >
          <sphereGeometry args={[0.13, 6, 4]} />
        </mesh>
      ))}
    </group>
  );
}

function StationRing({ station }: { station: Station | null }) {
  const ring = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!ring.current) return;
    ring.current.visible = station !== null && !station.auto;
    if (station) ring.current.position.set(station.x, 0.06, station.z);
    ring.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 4) * 0.08);
  });
  return (
    <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.5, 0.65, 28]} />
      <meshBasicMaterial color="#ffd860" transparent opacity={0.85} />
    </mesh>
  );
}

/**
 * The edge of a place out of doors (I3): a sandy shore with the bridge back over the pond, a
 * low stone wall with the lift's cage, or the tower's parapet with the stairs' head. The way
 * back is at the front, where a room's door would be.
 */
function OutdoorEdge({
  w,
  d,
  kind,
  trim,
}: {
  w: number;
  d: number;
  kind: NonNullable<Room['outdoor']>;
  trim: string;
}) {
  const side = (w - DOOR_WIDTH) / 2;
  const high = kind === 'water' ? 0.12 : kind === 'fog' ? 0.6 : 1;
  const z0 = kind === 'water' ? -0.1 : 0;
  const rim = kind === 'water' ? 1.2 : 0.4;
  return (
    <>
      <Block
        at={[0, z0 + high / 2, -d / 2 - rim / 2]}
        size={[w + rim * 2, high, rim]}
        colour={trim}
      />
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <Block
            at={[sx * (w / 2 + rim / 2), z0 + high / 2, 0]}
            size={[rim, high, d]}
            colour={trim}
          />
          <Block
            at={[sx * (DOOR_WIDTH / 2 + side / 2), z0 + high / 2, d / 2 + rim / 2]}
            size={[side + rim, high, rim]}
            colour={trim}
          />
        </group>
      ))}
      {kind === 'sky' &&
        // Crenels along the parapet.
        Array.from({ length: Math.floor(w / 1.6) }, (_, i) => (
          <Block
            key={i}
            at={[-w / 2 + 0.8 + i * 1.6, high + 0.2, -d / 2 - rim / 2]}
            size={[0.7, 0.4, rim]}
            colour={trim}
          />
        ))}
      {kind === 'water' && (
        // The bridge back over the pond.
        <>
          <Block at={[0, 0.06, d / 2 + 2.2]} size={[DOOR_WIDTH + 0.2, 0.12, 4]} colour="#9a7048" />
          {[-1, 1].map((sx) => (
            <Block
              key={sx}
              at={[sx * (DOOR_WIDTH / 2 + 0.15), 0.45, d / 2 + 2.2]}
              size={[0.1, 0.1, 4]}
              colour="#6a4426"
            />
          ))}
        </>
      )}
      {kind === 'fog' && (
        // The lift's cage, waiting at the top.
        <>
          {[-1, 1].map((sx) => (
            <Post
              key={sx}
              at={[sx * (DOOR_WIDTH / 2 + 0.2), 0, d / 2 + 1.4]}
              radius={0.1}
              height={3}
              colour="#6a4426"
            />
          ))}
          <Block at={[0, 3, d / 2 + 1.4]} size={[DOOR_WIDTH + 0.8, 0.2, 0.3]} colour="#6a4426" />
          <Block at={[0, 0.05, d / 2 + 1.4]} size={[DOOR_WIDTH + 0.4, 0.1, 1.8]} colour="#9a7048" />
        </>
      )}
      {kind === 'sky' &&
        // The stairs' head, going down into the tower.
        [0, 1, 2, 3].map((i) => (
          <Block
            key={i}
            at={[0, -0.1 - i * 0.25, d / 2 + 0.6 + i * 0.5]}
            size={[DOOR_WIDTH, 0.2, 0.5]}
            colour="#7a7268"
          />
        ))}
    </>
  );
}

/**
 * The inside of a building, to walk round: floor, walls (the front kept low, so the camera
 * sees in over it), the furniture, who is at home, and in the vault its exhibits. The Warden
 * is drawn by the grounds, wherever it stands. `local` is the Warden's place in the room.
 */
export function Interior({
  room,
  state,
  local,
  near,
  onFloor,
}: {
  room: Room;
  state: CampaignState;
  local: MutableRefObject<{ x: number; z: number }>;
  near: Station | null;
  onFloor: (x: number, z: number) => void;
}) {
  const figures = useSproutFigures();
  const lastDrag = useRef(0);
  // Where each Sproutling in the room is, shared among them (for chats).
  const places = useMemo(() => room.sprouts.map((sp) => ({ x: sp.x, z: sp.z })), [room]);
  const { w, d, look } = room;
  const side = (w - DOOR_WIDTH) / 2;
  const museum = room.props.some((p) => p.kind === 'plinth' || p.kind === 'pen');
  const outdoor = room.outdoor;
  // A new bake whenever the furniture changes (a building raised while the Warden is inside).
  const bakeKey = useMemo(() => JSON.stringify([room.w, room.d, room.look, room.props]), [room]);
  const lights: V3[] = useMemo(() => {
    const cols = Math.max(1, Math.round(w / 16));
    const rows = Math.max(1, Math.round(d / 14));
    const out: V3[] = [];
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++)
        out.push([-w / 2 + (w / cols) * (i + 0.5), 3.6, -d / 2 + (d / rows) * (j + 0.5)]);
    return out;
  }, [w, d]);
  return (
    <group position={[INTERIOR_AT.x, 0, INTERIOR_AT.z]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onPointerDown={(e) => {
          if (e.button !== 0 || hubZoom.pinching) return;
          e.stopPropagation();
          onFloor(e.point.x - INTERIOR_AT.x, e.point.z - INTERIOR_AT.z);
        }}
        onPointerMove={(e) => {
          if ((e.buttons & 1) === 0 || hubZoom.pinching || !e.nativeEvent.isPrimary) return;
          if (performance.now() - lastDrag.current < 90) return;
          lastDrag.current = performance.now();
          onFloor(e.point.x - INTERIOR_AT.x, e.point.z - INTERIOR_AT.z);
        }}
      >
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={look.floor} roughness={0.9} />
      </mesh>
      {/* The dark round about, so nothing outside shows past the walls; out of doors, the
          pond, the fog or the sky. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, outdoor ? -0.3 : -0.04, 0]}>
        <planeGeometry args={[w + 60, d + 60]} />
        <meshBasicMaterial color={outdoor ? look.wall : '#1e1a16'} />
      </mesh>
      {/* Wall lamps along the back, for the look of it; the light comes from above. */}
      {!outdoor &&
        lights.map((at, i) => (
          <Block
            key={`sconce${i}`}
            at={[at[0], 3, -d / 2 + 0.12]}
            size={[0.3, 0.4, 0.2]}
            colour="#fff0b0"
            emissive="#ffb84a"
          />
        ))}
      {/* The room's fixed parts and furniture, merged into one draw (Baked). */}
      <Baked key={bakeKey} shadows={false}>
        {outdoor && <OutdoorEdge w={w} d={d} kind={outdoor} trim={look.trim} />}
        {/* Floorboards, or flagstones in the vault. */}
        {!outdoor && (
          <>
            {Array.from({ length: Math.floor(d / (museum ? 2 : 1)) }, (_, i) => (
              <Block
                key={`board${i}`}
                at={[0, 0.005, -d / 2 + (i + 1) * (museum ? 2 : 1)]}
                size={[w, 0.01, 0.04]}
                colour={look.trim}
              />
            ))}
            <Block
              at={[0, WALL_HIGH / 2, -d / 2 - 0.15]}
              size={[w + 0.6, WALL_HIGH, 0.3]}
              colour={look.wall}
            />
            <Block
              at={[-w / 2 - 0.15, WALL_HIGH / 2, 0]}
              size={[0.3, WALL_HIGH, d]}
              colour={look.wall}
            />
            <Block
              at={[w / 2 + 0.15, WALL_HIGH / 2, 0]}
              size={[0.3, WALL_HIGH, d]}
              colour={look.wall}
            />
            <Block at={[0, 0.25, -d / 2 + 0.02]} size={[w, 0.5, 0.06]} colour={look.trim} />
            <Block
              at={[0, WALL_HIGH - 0.15, -d / 2 + 0.02]}
              size={[w, 0.3, 0.06]}
              colour={look.trim}
            />
            {/* Windows along the back wall. */}
            {Array.from({ length: Math.max(1, Math.floor(w / 7)) }, (_, i) => (
              <Block
                key={`win${i}`}
                at={[-w / 2 + (w / Math.max(1, Math.floor(w / 7))) * (i + 0.5), 2.4, -d / 2 + 0.03]}
                size={[1.4, 1.3, 0.04]}
                colour="#cfe8ff"
                emissive="#7ab0d8"
              />
            ))}
            {[-1, 1].map((sx) => (
              <group key={sx}>
                <Block
                  at={[sx * (DOOR_WIDTH / 2 + side / 2), FRONT_HIGH / 2, d / 2 + 0.15]}
                  size={[side, FRONT_HIGH, 0.3]}
                  colour={look.wall}
                />
                <Block
                  at={[sx * (DOOR_WIDTH / 2 + side / 2), FRONT_HIGH + 0.04, d / 2 + 0.15]}
                  size={[side, 0.08, 0.4]}
                  colour={look.trim}
                />
                <Post
                  at={[sx * (DOOR_WIDTH / 2 + 0.1), 0, d / 2 + 0.15]}
                  radius={0.12}
                  height={2.4}
                  colour={look.trim}
                />
              </group>
            ))}
            {/* A mat outside the door, so the way out is plain. */}
            <Block at={[0, 0.02, d / 2 + 0.9]} size={[DOOR_WIDTH, 0.03, 1.2]} colour="#8a6a3a" />
          </>
        )}
        {lights.map((at, i) => (
          <group key={i}>
            <pointLight
              position={at}
              intensity={museum ? 22 : 28}
              distance={museum ? 20 : 18}
              color="#ffe2b0"
            />
          </group>
        ))}
        {room.props.map((prop, i) => (
          <PropMesh key={i} prop={prop} />
        ))}
      </Baked>
      {museum && <Exhibits room={room} state={state} local={local} near={near} />}
      {room.sprouts.map((sprout, i) => (
        <RoomSproutling
          key={i}
          sprout={sprout}
          figure={figures}
          seed={i}
          room={room}
          local={local}
          others={places}
          count={room.sprouts.length}
        />
      ))}
      <ShowBurstFx />
      <StationRing station={near} />
    </group>
  );
}
