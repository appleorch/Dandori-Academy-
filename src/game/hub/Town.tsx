import type { ReactNode } from 'react';
import { Baked } from '../rendering/Baked';
import { Block, Post } from './BuildingMesh';
import { PLAZA, TOWN, type TownPiece } from './layout';

/** A townsperson's house: small, gabled, a chimney, a door and two lit windows. */
function House({ w, d, colour }: { w: number; d: number; colour: string }) {
  return (
    <group>
      <Block at={[0, 1.2, 0]} size={[w, 2.4, d]} colour={colour} />
      <Block at={[0, 0.12, 0]} size={[w + 0.2, 0.24, d + 0.2]} colour="#8a8078" />
      {/* The roof: a three-sided prism along the width, its ridge up. */}
      <group position={[0, 2.4 + (d + 0.5) / Math.sqrt(3) / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry
            args={[(d + 0.5) / Math.sqrt(3), (d + 0.5) / Math.sqrt(3), w + 0.4, 3]}
          />
          <meshStandardMaterial color="#9a5a3a" roughness={0.9} />
        </mesh>
      </group>
      <Post at={[w / 3, 2.6, -d / 5]} radius={0.22} height={1.5} colour="#8a6a5a" sides={6} />
      <Block at={[-w / 5, 0.85, d / 2 + 0.02]} size={[0.8, 1.5, 0.05]} colour="#6a4426" />
      {[w / 5, -w / 2.4].map((x) => (
        <Block
          key={x}
          at={[x + (x < 0 ? 0 : 0.3), 1.5, d / 2 + 0.02]}
          size={[0.7, 0.6, 0.04]}
          colour="#fff0b0"
          emissive="#d89a4a"
        />
      ))}
      {[-1, 1].map((sx) => (
        <Post
          key={`box${sx}`}
          at={[sx * (w / 2 - 0.4), 0, d / 2 + 0.45]}
          radius={0.28}
          height={0.4}
          colour="#7aa05a"
        />
      ))}
    </group>
  );
}

/** A market stall: a counter under a two-tone awning, with its wares out. */
function Stall({ w, d, colour }: { w: number; d: number; colour: string }) {
  const stripes = 6;
  return (
    <group>
      <Block at={[0, 0.5, 0]} size={[w, 1, d * 0.6]} colour="#8a5a32" />
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <Post
            key={`${sx}${sz}`}
            at={[(sx * w) / 2.1, 0, (sz * d) / 2.2]}
            radius={0.06}
            height={2.3}
            colour="#5a3a22"
          />
        )),
      )}
      {Array.from({ length: stripes }, (_, i) => (
        <mesh
          key={i}
          position={[-w / 2 + (w / stripes) * (i + 0.5), 2.3, 0.1]}
          rotation={[0.25, 0, 0]}
          castShadow
        >
          <boxGeometry args={[w / stripes, 0.06, d + 0.4]} />
          <meshStandardMaterial color={i % 2 ? '#f4ecd8' : colour} />
        </mesh>
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={`ware${i}`} position={[-w / 2 + 0.4 + i * ((w - 0.8) / 5), 1.12, 0]}>
          <sphereGeometry args={[0.15, 8, 6]} />
          <meshStandardMaterial color={['#e04a3a', '#f0c040', '#7ad36a', '#ff8a3a'][i % 4]} />
        </mesh>
      ))}
    </group>
  );
}

function Piece({ piece }: { piece: TownPiece }): ReactNode {
  const { w, d } = piece;
  const body = (() => {
    switch (piece.kind) {
      case 'house':
        return <House w={w} d={d} colour={piece.colour ?? '#e8d8c0'} />;
      case 'stall':
        return <Stall w={w} d={d} colour={piece.colour ?? '#c8432f'} />;
      case 'well':
        return (
          <>
            <Post at={[0, 0, 0]} radius={0.85} height={0.8} colour="#9a948a" sides={12} />
            <Post at={[0, 0.78, 0]} radius={0.7} height={0.04} colour="#2a4a6a" sides={12} />
            {[-1, 1].map((sx) => (
              <Block key={sx} at={[sx * 0.75, 1.3, 0]} size={[0.12, 1.2, 0.12]} colour="#5a3a22" />
            ))}
            <Block at={[0, 1.85, 0]} size={[1.7, 0.1, 0.1]} colour="#5a3a22" />
            <Post at={[0, 2, 0]} radius={1.05} top={0.05} height={0.7} colour="#9a5a3a" sides={4} />
            <Post at={[0.1, 1.1, 0]} radius={0.15} height={0.25} colour="#7a5232" />
          </>
        );
      case 'bench':
        return (
          <>
            <Block at={[0, 0.45, 0]} size={[1.8, 0.08, 0.45]} colour="#8a5a32" />
            <Block at={[0, 0.8, -0.22]} size={[1.8, 0.45, 0.06]} colour="#8a5a32" />
            {[-1, 1].map((sx) => (
              <Block
                key={sx}
                at={[(sx * 1.8) / 2.4, 0.22, 0]}
                size={[0.08, 0.44, 0.45]}
                colour="#3a3434"
              />
            ))}
          </>
        );
      case 'planter':
        return (
          <>
            <Block at={[0, 0.3, 0]} size={[w, 0.6, d]} colour="#9a948a" />
            {Array.from({ length: 5 }, (_, i) => (
              <mesh key={i} position={[Math.cos(i * 1.3) * 0.3, 0.75, Math.sin(i * 1.3) * 0.3]}>
                <sphereGeometry args={[0.2, 8, 6]} />
                <meshStandardMaterial color={['#ff7aa8', '#ffd040', '#b07aff', '#7ad36a'][i % 4]} />
              </mesh>
            ))}
          </>
        );
      case 'garden':
        return (
          <>
            <Block at={[0, 0.06, 0]} size={[w, 0.12, d]} colour="#6a4a2a" />
            {Array.from({ length: Math.round(w / 0.6) * 2 }, (_, i) => {
              const per = Math.round(w / 0.6);
              return (
                <mesh
                  key={i}
                  position={[-w / 2 + 0.3 + (i % per) * 0.6, 0.25, i < per ? -d / 4 : d / 4]}
                >
                  <sphereGeometry args={[0.18, 6, 5]} />
                  <meshStandardMaterial color={i % 3 ? '#5f9a4a' : '#e0a040'} />
                </mesh>
              );
            })}
          </>
        );
      case 'laundry':
        return (
          <>
            {[-1, 1].map((sx) => (
              <Post
                key={sx}
                at={[(sx * w) / 2, 0, 0]}
                radius={0.05}
                height={1.8}
                colour="#5a3a22"
              />
            ))}
            <Block at={[0, 1.75, 0]} size={[w, 0.02, 0.02]} colour="#f4ecd8" />
            {[-1.3, -0.4, 0.5, 1.3].map((x, i) => (
              <Block
                key={x}
                at={[x, 1.42, 0]}
                size={[0.6, 0.6, 0.03]}
                colour={['#c8432f', '#f4ecd8', '#3f6aa8', '#d8a030'][i]}
              />
            ))}
          </>
        );
    }
  })();
  return (
    <group position={[piece.x, 0, piece.z]} rotation={[0, piece.turn ?? 0, 0]}>
      {body}
    </group>
  );
}

/** The town round the buildings: the plaza's paving, and everything in TOWN. */
export function Town() {
  return (
    <Baked>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[PLAZA.x, 0.035, PLAZA.z]} receiveShadow>
        <circleGeometry args={[PLAZA.r, 48]} />
        <meshStandardMaterial color="#c8b898" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[PLAZA.x, 0.04, PLAZA.z]}>
        <ringGeometry args={[PLAZA.r - 0.5, PLAZA.r, 48]} />
        <meshStandardMaterial color="#9a8a72" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[PLAZA.x, 0.04, PLAZA.z]}>
        <ringGeometry args={[6.9, 7.2, 40]} />
        <meshStandardMaterial color="#a8987c" roughness={1} />
      </mesh>
      {TOWN.map((piece, i) => (
        <Piece key={i} piece={piece} />
      ))}
    </Baked>
  );
}
