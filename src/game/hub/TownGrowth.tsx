import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import type { CampaignState } from '../campaign/campaign';
import { Block, Post } from './BuildingMesh';
import { townGrowth, type GrowthPiece } from './townGrowth';

const FLAG_COLOURS = ['#c8432f', '#f0c040', '#3a7ae0', '#6ab04a', '#e88aa8'];

/** A string of little flags between two posts. */
function Bunting({ span = 10, height = 3.2 }: { span?: number; height?: number }) {
  const flags = 14;
  return (
    <>
      {[-1, 1].map((side) => (
        <Post
          key={side}
          at={[(side * span) / 2, 0, 0]}
          radius={0.07}
          height={height + 0.2}
          colour="#6a4a2a"
        />
      ))}
      {Array.from({ length: flags }, (_, i) => {
        const t = (i + 0.5) / flags;
        const x = -span / 2 + span * t;
        const sag = Math.sin(t * Math.PI) * 0.6;
        return (
          <mesh key={i} position={[x, height - sag - 0.18, 0]} rotation={[0, 0, Math.PI]}>
            <coneGeometry args={[0.16, 0.36, 3]} />
            <meshStandardMaterial color={FLAG_COLOURS[i % FLAG_COLOURS.length]} side={2} />
          </mesh>
        );
      })}
    </>
  );
}

/** One piece of the growing town. */
function Piece({ piece }: { piece: GrowthPiece }) {
  switch (piece.kind) {
    case 'bunting':
      return <Bunting />;
    case 'flowerCart':
      return (
        <>
          <Block at={[0, 0.7, 0]} size={[1.6, 0.5, 0.9]} colour="#8a5a32" />
          {[-0.6, 0.6].map((x) => (
            <mesh key={x} position={[x, 0.35, 0.5]} rotation={[0, 0, Math.PI / 2]}>
              <torusGeometry args={[0.3, 0.05, 6, 14]} />
              <meshStandardMaterial color="#4a3020" />
            </mesh>
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <mesh
              key={i}
              position={[
                -0.6 + (i % 3) * 0.6,
                1.05 + (i % 2) * 0.1,
                -0.3 + Math.floor(i / 3) * 0.3,
              ]}
            >
              <sphereGeometry args={[0.16, 8, 6]} />
              <meshStandardMaterial color={FLAG_COLOURS[(i * 2) % FLAG_COLOURS.length]} />
            </mesh>
          ))}
        </>
      );
    case 'trophyBoard':
      return (
        <>
          <Post at={[-0.8, 0, 0]} radius={0.07} height={1.8} colour="#5a3a22" />
          <Post at={[0.8, 0, 0]} radius={0.07} height={1.8} colour="#5a3a22" />
          <Block at={[0, 1.4, 0]} size={[1.9, 0.9, 0.1]} colour="#4a3a2a" />
          {[-0.5, 0, 0.5].map((x, i) => (
            <mesh key={x} position={[x, 1.42, 0.08]}>
              <circleGeometry args={[0.18, 12]} />
              <meshStandardMaterial
                color={['#c98a4a', '#c8ccd4', '#f0c040'][i]}
                metalness={0.5}
                roughness={0.35}
              />
            </mesh>
          ))}
        </>
      );
    case 'awning':
      return (
        <>
          <Block at={[0, 0.5, 0]} size={[2.6, 1, 1.2]} colour="#8a5a32" />
          {[-1.2, 1.2].map((x) => (
            <Post key={x} at={[x, 0, -0.5]} radius={0.06} height={2.4} colour="#5a3a22" />
          ))}
          <Block at={[0, 2.4, 0]} size={[3, 0.08, 1.8]} turn={0} colour="#6ab0d0" />
          {Array.from({ length: 5 }, (_, i) => (
            <mesh key={i} position={[-1 + i * 0.5, 1.15, 0]}>
              <sphereGeometry args={[0.14, 8, 6]} />
              <meshStandardMaterial color={FLAG_COLOURS[i % FLAG_COLOURS.length]} />
            </mesh>
          ))}
        </>
      );
    case 'lanterns':
      return <PlazaLanterns />;
    case 'picnic':
      return (
        <>
          <Block at={[0, 0.03, 0]} size={[2.2, 0.04, 1.6]} colour="#c8432f" />
          <Block at={[0, 0.04, 0]} size={[0.3, 0.04, 1.6]} colour="#f4ecd8" />
          <Block at={[0, 0.04, 0]} size={[2.2, 0.04, 0.3]} colour="#f4ecd8" />
          <Block at={[0.5, 0.2, 0.3]} size={[0.5, 0.32, 0.36]} colour="#a07a52" />
        </>
      );
    case 'kites':
      return <Kites />;
    case 'statue':
      return (
        <>
          <Block at={[0, 0.3, 0]} size={[1, 0.6, 1]} colour="#b8b4aa" />
          <mesh position={[0, 1.05, 0]} scale={[0.32, 0.45, 0.3]} castShadow>
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial color="#c9a040" metalness={0.6} roughness={0.3} />
          </mesh>
          <Post at={[0, 1.45, 0]} radius={0.025} height={0.3} colour="#c9a040" />
          <mesh position={[0, 1.85, 0]} scale={[0.12, 0.18, 0.06]}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial
              color={piece.colour ?? '#c9a040'}
              metalness={0.3}
              roughness={0.4}
            />
          </mesh>
        </>
      );
  }
}

/** Paper lanterns round the plaza on strings, swaying. */
function PlazaLanterns() {
  const swing = useRef<Group>(null);
  useFrame(({ clock }) => {
    swing.current?.children.forEach((lantern, i) => {
      lantern.rotation.z = Math.sin(clock.elapsedTime * 1.3 + i) * 0.12;
    });
  });
  const count = 12;
  return (
    <group ref={swing}>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        return (
          <group key={i} position={[Math.sin(a) * 7.2, 3.2, Math.cos(a) * 7.2]}>
            <mesh position={[0, -0.3, 0]}>
              <sphereGeometry args={[0.24, 10, 8]} />
              <meshStandardMaterial
                color={FLAG_COLOURS[i % FLAG_COLOURS.length]}
                emissive={FLAG_COLOURS[i % FLAG_COLOURS.length]}
                emissiveIntensity={0.5}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Two kites up over the green, tugging on their strings. */
function Kites() {
  const kites = useRef<Group>(null);
  useFrame(({ clock }) => {
    kites.current?.children.forEach((kite, i) => {
      const t = clock.elapsedTime * 0.7 + i * 2;
      kite.position.set(
        i * 3 + Math.sin(t) * 1.2,
        9 + Math.sin(t * 1.3) * 0.8,
        -2 + Math.cos(t) * 0.8,
      );
      kite.rotation.z = Math.sin(t * 2) * 0.3;
    });
  });
  return (
    <group ref={kites}>
      {[0, 1].map((i) => (
        <mesh key={i}>
          <octahedronGeometry args={[0.7, 0]} />
          <meshStandardMaterial color={FLAG_COLOURS[i * 2]} flatShading side={2} />
        </mesh>
      ))}
    </group>
  );
}

/** Everything the town has put up so far. */
export function TownGrowth({ state }: { state: CampaignState }) {
  const pieces = useMemo(() => townGrowth(state), [state]);
  return (
    <>
      {pieces.map((piece) => (
        <group key={piece.id} position={[piece.x, 0, piece.z]} rotation={[0, piece.turn ?? 0, 0]}>
          <Piece piece={piece} />
        </group>
      ))}
    </>
  );
}
