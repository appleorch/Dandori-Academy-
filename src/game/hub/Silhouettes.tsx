import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import { CanvasTexture, SRGBColorSpace, type Group, type MeshStandardMaterial } from 'three';
import { Block, Post } from './BuildingMesh';

/**
 * The buildings that are not houses: each its own shape, so it reads from across the grounds
 * what it is for. A glasshouse for seedlings, a mossy mound for the resting, a forge, a pagoda
 * over a pool, a stone keep, a lightning tower, a bramble dome, and a shed roofed with an
 * upturned boat. Each grows with its level.
 */

interface Props {
  w: number;
  d: number;
  level: number;
  wall: string;
  trim: string;
  roof: string;
}

const count = (n: number) => Array.from({ length: n }, (_, i) => i);

/** The Nursery: a glasshouse on a brick footing, a bay longer for every level. */
export function Glasshouse({ w, d, level, trim }: Props) {
  const bays = 1 + level;
  const length = Math.min(w - 0.6, 2.6 * bays);
  const depth = d - 2.4;
  const wallH = 1.6;
  const rise = 1.3;
  const half = depth / 2;
  const slope = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  const z0 = -0.8;
  const out: ReactNode[] = [
    <Block
      key="footing"
      at={[0, 0.3, z0]}
      size={[length + 0.2, 0.6, depth + 0.2]}
      colour="#a8543a"
    />,
  ];
  // Glass walls and roof, ribbed in white at each bay.
  out.push(
    <mesh key="glass" position={[0, 0.6 + wallH / 2, z0]}>
      <boxGeometry args={[length, wallH, depth]} />
      <meshStandardMaterial color="#cfeee0" transparent opacity={0.35} roughness={0.1} />
    </mesh>,
  );
  for (const side of [1, -1])
    out.push(
      <mesh
        key={`roof${side}`}
        position={[0, 0.6 + wallH + rise / 2, z0 + (side * half) / 2]}
        rotation={[side * angle, 0, 0]}
      >
        <boxGeometry args={[length, 0.05, slope]} />
        <meshStandardMaterial color="#d8f4e8" transparent opacity={0.4} roughness={0.1} />
      </mesh>,
    );
  count(bays + 1).forEach((i) => {
    const x = -length / 2 + (i * length) / bays;
    out.push(
      <Block
        key={`ribf${i}`}
        at={[x, 0.6 + wallH / 2, z0 + half]}
        size={[0.08, wallH, 0.08]}
        colour="#f4f4ec"
      />,
      <Block
        key={`ribb${i}`}
        at={[x, 0.6 + wallH / 2, z0 - half]}
        size={[0.08, wallH, 0.08]}
        colour="#f4f4ec"
      />,
    );
    for (const side of [1, -1])
      out.push(
        <mesh
          key={`rr${i}${side}`}
          position={[x, 0.6 + wallH + rise / 2, z0 + (side * half) / 2]}
          rotation={[side * angle, 0, 0]}
        >
          <boxGeometry args={[0.08, 0.08, slope]} />
          <meshStandardMaterial color="#f4f4ec" />
        </mesh>,
      );
  });
  out.push(
    <Block
      key="ridge"
      at={[0, 0.6 + wallH + rise, z0]}
      size={[length + 0.2, 0.12, 0.14]}
      colour={trim}
    />,
    <Block
      key="eaveF"
      at={[0, 0.6 + wallH, z0 + half]}
      size={[length + 0.1, 0.1, 0.1]}
      colour="#f4f4ec"
    />,
    <Block
      key="door"
      at={[0, 0.6 + 0.8, z0 + half + 0.02]}
      size={[0.9, 1.6, 0.05]}
      colour={trim}
    />,
  );
  // Seedlings inside, on benches.
  count(bays * 2).forEach((i) => {
    const x = -length / 2 + 0.6 + (i % bays) * (length / bays) + 0.4;
    const z = z0 + (i < bays ? -half / 2 : half / 2 - 0.4);
    out.push(
      <Block key={`bench${i}`} at={[x, 1.1, z]} size={[1.2, 0.1, 0.6]} colour="#7a5232" />,
      <Post
        key={`seed${i}`}
        at={[x, 1.15, z]}
        radius={0.22}
        top={0.04}
        height={0.5}
        colour="#7ad36a"
      />,
    );
  });
  return <group>{out}</group>;
}

/** The Rest Ward: a low mound of moss with a round green door, larger at every level. */
export function MossHouse({ w, d, level, trim }: Props) {
  const r = Math.min(w, d) * (0.42 + level * 0.05);
  return (
    <group position={[0, 0, -0.6]}>
      <mesh position={[0, 0, 0]} scale={[1.25, 0.72, 1]} castShadow receiveShadow>
        <sphereGeometry args={[r, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#4f6f3a" roughness={1} />
      </mesh>
      {/* A dry-stone footing round it, and flowers seeded in the turf on top. */}
      <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.25, 1, 1]}>
        <torusGeometry args={[r, 0.22, 6, 28]} />
        <meshStandardMaterial color="#a8a094" roughness={1} flatShading />
      </mesh>
      {count(9).map((i) => {
        const a = i * 2.4;
        const k = 0.35 + (i % 3) * 0.15;
        return (
          <mesh
            key={`fl${i}`}
            position={[
              Math.cos(a) * r * k * 1.25,
              r * 0.72 * Math.sqrt(1 - k * k) + 0.08,
              Math.sin(a) * r * k,
            ]}
          >
            <sphereGeometry args={[0.16, 6, 4]} />
            <meshStandardMaterial color={['#ffd8f0', '#fff4a0', '#d8c8ff'][i % 3]} />
          </mesh>
        );
      })}
      {/* The round door and its stone ring. */}
      <mesh position={[0, 0.85, r * 0.98]} rotation={[0, 0, 0]}>
        <circleGeometry args={[0.8, 24]} />
        <meshStandardMaterial color={trim} />
      </mesh>
      <mesh position={[0, 0.85, r * 0.97]}>
        <torusGeometry args={[0.85, 0.12, 8, 24]} />
        <meshStandardMaterial color="#a8a094" />
      </mesh>
      <Block at={[0, 0.85, r * 0.99]} size={[0.14, 0.14, 0.06]} colour="#d9aa4c" />
      {/* Round windows, lit, either side. */}
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * r * 0.6, 0.9, r * 0.78]} rotation={[0, sx * 0.6, 0]}>
          <circleGeometry args={[0.36, 16]} />
          <meshStandardMaterial color="#ffe2a0" emissive="#ffb84a" emissiveIntensity={0.9} />
        </mesh>
      ))}
      {/* A stone chimney, and at the top level a little bell for the ones coming home. */}
      <Post at={[r * 0.5, r * 0.45, -r * 0.3]} radius={0.3} height={1.2} colour="#9a9088" />
      {level >= 3 && (
        <group position={[0, r * 0.72, 0]}>
          <Post at={[0, 0, 0]} radius={0.05} height={1.2} colour="#4a3426" />
          <Post at={[0, 1.0, 0]} radius={0.28} top={0.1} height={0.4} colour="#d9aa4c" />
        </group>
      )}
      {/* Lantern on a crook by the door: left burning for the lost. */}
      <Post at={[-1.4, 0, r + 0.2]} radius={0.06} height={1.9} colour="#3a2c1e" />
      <Block at={[-1.1, 1.75, r + 0.2]} size={[0.6, 0.06, 0.06]} colour="#3a2c1e" />
      <Block
        at={[-0.85, 1.45, r + 0.2]}
        size={[0.28, 0.36, 0.28]}
        colour="#fff0b0"
        emissive="#ffb84a"
      />
    </group>
  );
}

/** The Ember Hall: a squat stone forge with a great chimney and a mouth that glows. */
export function Forge({ w, d, level, wall, trim }: Props) {
  const glow = useRef<MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (glow.current)
      glow.current.emissiveIntensity = 1.2 + Math.sin(clock.elapsedTime * 2.3) * 0.35;
  });
  const h = 2.6;
  const stack = 4 + level * 1.4;
  return (
    <group position={[0, 0, -0.4]}>
      <Block at={[0, h / 2, 0]} size={[w - 1, h, d - 1.6]} colour="#6a5a52" />
      <Block at={[0, h + 0.15, 0]} size={[w - 0.6, 0.3, d - 1.2]} colour={wall} />
      {/* A sloped slate lid. */}
      <mesh position={[0, h + 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.01, (w - 0.6) * 0.62, 1.1, 4, 1]} />
        <meshStandardMaterial color="#3a3030" roughness={0.9} />
      </mesh>
      {/* The arch at the front, full of firelight. */}
      <Block
        at={[0, 1.05, (d - 1.6) / 2 + 0.02]}
        size={[1.8, 2.1, 0.05]}
        colour="#2a1008"
        emissive="#ff5a1a"
      />
      <mesh position={[0, 1.05, (d - 1.6) / 2 + 0.05]}>
        <planeGeometry args={[1.5, 1.6]} />
        <meshStandardMaterial
          ref={glow}
          color="#ff7a2a"
          emissive="#ff4a10"
          emissiveIntensity={1.2}
        />
      </mesh>
      <Block at={[0, 2.25, (d - 1.6) / 2 + 0.1]} size={[2.3, 0.3, 0.25]} colour={trim} />
      {/* The chimney stack, brick, taller at every level, with embers at its lip. */}
      <Block
        at={[w / 2 - 1.6, stack / 2, -d / 2 + 1.6]}
        size={[1.3, stack, 1.3]}
        colour="#9a4a32"
      />
      <Block
        at={[w / 2 - 1.6, stack + 0.1, -d / 2 + 1.6]}
        size={[1.5, 0.2, 1.5]}
        colour="#5a3428"
      />
      <Block
        at={[w / 2 - 1.6, stack + 0.22, -d / 2 + 1.6]}
        size={[0.9, 0.05, 0.9]}
        colour="#ff8a2a"
        emissive="#ff4a10"
      />
      {/* An anvil by the door. */}
      <Block at={[-w / 2 + 1.2, 0.35, d / 2 - 0.2]} size={[0.5, 0.7, 0.4]} colour="#3a3a40" />
      <Block at={[-w / 2 + 1.2, 0.78, d / 2 - 0.2]} size={[1, 0.2, 0.45]} colour="#4a4a52" />
    </group>
  );
}

/** A four-sided roof, like a squat pyramid, `r` from middle to corner. */
function Hip({ y, r, rise, colour }: { y: number; r: number; rise: number; colour: string }) {
  return (
    <mesh position={[0, y + rise / 2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <cylinderGeometry args={[0.05, r, rise, 4, 1]} />
      <meshStandardMaterial color={colour} roughness={0.8} />
    </mesh>
  );
}

/** The Dew Hall: a pagoda of stacked roofs over a still pool. */
export function Pagoda({ w, d, level, wall, trim, roof }: Props) {
  const tiers = 1 + level;
  const base = Math.min(w, d) - 2.2;
  const out: ReactNode[] = [];
  let y = 0;
  count(tiers).forEach((i) => {
    const size = base * (1 - i * 0.22);
    const h = i === 0 ? 2.2 : 1.3;
    out.push(<Block key={`t${i}`} at={[0, y + h / 2, -1]} size={[size, h, size]} colour={wall} />);
    out.push(
      <group key={`r${i}`} position={[0, 0, -1]}>
        <Hip y={y + h} r={size * 0.95} rise={0.9} colour={roof} />
      </group>,
    );
    y += h + 0.5;
  });
  out.push(<Post key="finial" at={[0, y - 0.2, -1]} radius={0.06} height={1.2} colour={trim} />);
  out.push(
    <Block key="door" at={[0, 0.9, -1 + base / 2 + 0.02]} size={[1, 1.8, 0.05]} colour={trim} />,
  );
  // The pool in front, with a stepping stone.
  out.push(
    <mesh key="pool" position={[w / 2 - 1.6, 0.04, d / 2 - 1]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[1.1, 24]} />
      <meshStandardMaterial color="#5aa0d8" roughness={0.1} metalness={0.2} />
    </mesh>,
    <mesh key="rim" position={[w / 2 - 1.6, 0.06, d / 2 - 1]} rotation={[-Math.PI / 2, 0, 0]}>
      <torusGeometry args={[1.15, 0.12, 6, 24]} />
      <meshStandardMaterial color="#9a9890" />
    </mesh>,
  );
  return <group>{out}</group>;
}

/** The Stone Hall: a square keep with battlements, a storey taller at the top level. */
export function Keep({ w, d, level, trim }: Props) {
  const size = Math.min(w, d) - 1.6;
  const h = 3.4 + level * 1.4;
  const out: ReactNode[] = [
    <Block key="keep" at={[0, h / 2, -0.6]} size={[size, h, size]} colour="#8a8a90" />,
    <Block
      key="plinth"
      at={[0, 0.25, -0.6]}
      size={[size + 0.4, 0.5, size + 0.4]}
      colour="#6a6a70"
    />,
  ];
  // Battlements round the top.
  const merlons = 5;
  count(merlons).forEach((i) => {
    const t = -size / 2 + ((i + 0.5) * size) / merlons;
    for (const [x, z] of [
      [t, size / 2],
      [t, -size / 2],
      [size / 2, t],
      [-size / 2, t],
    ])
      out.push(
        <Block
          key={`m${i}${x}${z}`}
          at={[x, h + 0.3, z - 0.6]}
          size={[0.5, 0.6, 0.5]}
          colour="#9a9aa2"
        />,
      );
  });
  // Coursing lines, an arched door, and arrow slits.
  count(Math.floor(h / 1.1)).forEach((i) =>
    out.push(
      <Block
        key={`c${i}`}
        at={[0, 0.9 + i * 1.1, size / 2 - 0.58]}
        size={[size + 0.02, 0.06, 0.06]}
        colour="#6a6a72"
      />,
    ),
  );
  out.push(
    <Block key="door" at={[0, 1, size / 2 - 0.56]} size={[1.2, 2, 0.08]} colour="#4a3426" />,
    <Block key="lintel" at={[0, 2.1, size / 2 - 0.54]} size={[1.6, 0.3, 0.12]} colour={trim} />,
  );
  for (const sx of [-1, 1])
    out.push(
      <Block
        key={`slit${sx}`}
        at={[sx * size * 0.28, h * 0.65, size / 2 - 0.56]}
        size={[0.16, 0.8, 0.06]}
        colour="#1a1a20"
      />,
    );
  // A boulder or two out front, still being cut.
  out.push(
    <mesh key="boulder" position={[w / 2 - 1.2, 0.5, d / 2 - 0.6]} castShadow>
      <dodecahedronGeometry args={[0.7, 0]} />
      <meshStandardMaterial color="#9a9a9a" roughness={1} flatShading />
    </mesh>,
  );
  return <group>{out}</group>;
}

/** The Spark Hall: a slim round tower with a copper dome, a lightning rod and a crackling ball. */
export function SparkTower({ w, d, level, wall, trim }: Props) {
  const ball = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ball.current) {
      const t = clock.elapsedTime;
      ball.current.scale.setScalar(
        1 + (Math.sin(t * 17) > 0.85 ? 0.35 : 0) + Math.sin(t * 3) * 0.05,
      );
    }
  });
  const r = Math.min(w, d) * 0.19;
  const h = 3.4 + level * 1.3;
  return (
    <group position={[0, 0, -0.6]}>
      <Post at={[0, 0, 0]} radius={r * 1.15} height={0.6} colour="#6a6a70" sides={16} />
      <Post at={[0, 0.6, 0]} radius={r} top={r * 0.86} height={h} colour={wall} sides={16} />
      {count(Math.floor(h / 1.6)).map((i) => (
        <mesh key={i} position={[0, 1.6 + i * 1.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * (1 - ((i * 1.6) / h) * 0.14) + 0.02, 0.07, 6, 20]} />
          <meshStandardMaterial color="#c87a3a" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.6 + h, 0]} castShadow>
        <sphereGeometry args={[r * 0.95, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#5aa890" metalness={0.5} roughness={0.4} />
      </mesh>
      <Post at={[0, 0.6 + h + r * 0.8, 0]} radius={0.05} height={1.8} colour="#c87a3a" />
      <group ref={ball} position={[0, 0.6 + h + r * 0.8 + 1.9, 0]}>
        <mesh>
          <sphereGeometry args={[0.28, 14, 10]} />
          <meshStandardMaterial color="#fff4a0" emissive="#ffe040" emissiveIntensity={1.6} />
        </mesh>
      </group>
      <Block at={[0, 1.5, r - 0.05]} size={[0.9, 1.8, 0.1]} colour={trim} />
      <Block at={[0, 3.6, r * 0.9]} size={[0.5, 0.7, 0.1]} colour="#fff2b0" emissive="#ffd040" />
    </group>
  );
}

/** The Thorn Hall: a dome grown out of bramble, thorns standing out all over it. */
export function BrambleDome({ w, d, level, trim }: Props) {
  const r = Math.min(w, d) * (0.34 + level * 0.04);
  const thorns = useMemo(() => {
    const out: [number, number, number, number, number][] = [];
    const n = 36 + level * 16;
    for (let i = 0; i < n; i++) {
      // Spread evenly over the upper half of the dome.
      const y = 0.08 + (i / n) * 0.88;
      const ring = Math.sqrt(1 - y * y);
      const a = i * 2.399963;
      out.push([Math.cos(a) * ring, y, Math.sin(a) * ring, a, Math.acos(y)]);
    }
    return out;
  }, [level]);
  return (
    <group position={[0, 0, -0.6]}>
      <mesh scale={[1.1, 0.9, 1]} castShadow receiveShadow>
        <sphereGeometry args={[r, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#4a3a5a" roughness={1} />
      </mesh>
      {thorns.map(([x, y, z, a, tilt], i) => (
        <group key={i} position={[x * r * 1.1, y * r * 0.9, z * r]} rotation={[0, -a, 0]}>
          <mesh rotation={[0, 0, -tilt]} position={[0, 0, 0]}>
            <coneGeometry args={[0.1, 0.55, 5]} />
            <meshStandardMaterial color={i % 3 ? '#6a8a3a' : '#9ad36a'} roughness={0.8} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.9, r * 0.98]}>
        <circleGeometry args={[0.75, 3]} />
        <meshStandardMaterial color="#1a1020" />
      </mesh>
      <Block at={[0, 1.8, r * 0.95]} size={[0.3, 0.3, 0.1]} colour={trim} emissive="#7aff5a" />
    </group>
  );
}

/** The Ship's Hold: a tarred shed roofed with an upturned boat, keel to the sky. */
export function BoatShed({ w, d, level, wall }: Props) {
  const length = w - 1;
  const depth = d - 1.6;
  return (
    <group position={[0, 0, -0.5]}>
      <Block at={[0, 0.9, 0]} size={[length - 0.6, 1.8, depth - 0.6]} colour={wall} />
      {/* The hull: half a long cylinder, planked dark, with its keel along the top. */}
      <mesh
        position={[0, 1.8, 0]}
        rotation={[0, 0, Math.PI / 2]}
        scale={[1, 1, depth / 2 / 1.2]}
        castShadow
      >
        <cylinderGeometry args={[1.2, 1.2, length, 16, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#3a2c22" roughness={0.9} side={2} />
      </mesh>
      <Block at={[0, 1.8 + 1.2, 0]} size={[length + 0.4, 0.16, 0.2]} colour="#7a5232" />
      {count(4).map((i) => (
        <mesh
          key={i}
          position={[-length / 2 + ((i + 0.5) * length) / 4, 1.8, 0]}
          rotation={[0, 0, Math.PI / 2]}
          scale={[1, 1, depth / 2 / 1.2]}
        >
          <cylinderGeometry args={[1.23, 1.23, 0.08, 16, 1, true, 0, Math.PI]} />
          <meshStandardMaterial color="#7a5232" side={2} />
        </mesh>
      ))}
      <Block at={[0, 0.85, depth / 2 - 0.28]} size={[1.4, 1.7, 0.06]} colour="#5a3a22" />
      {/* Coiled rope, and at the second level an anchor leant by the door. */}
      <mesh position={[length / 2 - 0.6, 0.12, depth / 2 + 0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.35, 0.1, 6, 16]} />
        <meshStandardMaterial color="#c8a870" />
      </mesh>
      {level >= 2 && (
        <group position={[-length / 2 + 0.8, 0, depth / 2 + 0.1]} rotation={[0.2, 0, 0]}>
          <Post at={[0, 0, 0]} radius={0.07} height={1.6} colour="#3a3a40" />
          <Block at={[0, 1.45, 0]} size={[0.7, 0.1, 0.1]} colour="#3a3a40" />
          <mesh position={[0, 0.25, 0]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.45, 0.07, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#3a3a40" />
          </mesh>
        </group>
      )}
    </group>
  );
}

const signs = new Map<string, CanvasTexture>();
/** A painted board's face: the name in capitals, its level's name beneath in italics. */
function signTexture(name: string, rank: string, trim: string): CanvasTexture {
  const key = `${name}|${rank}|${trim}`;
  const cached = signs.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#ead9b4';
    g.fillRect(0, 0, 512, 192);
    g.strokeStyle = trim;
    g.lineWidth = 14;
    g.strokeRect(10, 10, 492, 172);
    g.fillStyle = '#3a2614';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 60px Georgia, "Times New Roman", serif';
    g.fillText(name.toUpperCase(), 256, rank ? 80 : 96, 460);
    if (rank) {
      g.font = 'italic 40px Georgia, "Times New Roman", serif';
      g.fillStyle = '#6a4a2a';
      g.fillText(rank, 256, 142, 440);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  signs.set(key, texture);
  return texture;
}

/** A painted signboard on a post by the path: what the building is, and how far it has come. */
export function Signboard({
  at,
  name,
  rank,
  trim,
}: {
  at: readonly [number, number, number];
  name: string;
  rank: string;
  trim: string;
}) {
  const map = useMemo(() => signTexture(name, rank, trim), [name, rank, trim]);
  return (
    <group position={at as [number, number, number]}>
      <Post at={[-1.25, 0, 0]} radius={0.07} height={2.1} colour="#5a4030" />
      <Post at={[1.25, 0, 0]} radius={0.07} height={2.1} colour="#5a4030" />
      <mesh position={[0, 1.55, 0.06]} castShadow>
        <boxGeometry args={[2.9, 1.06, 0.08]} />
        <meshStandardMaterial color="#6a4a2a" />
      </mesh>
      <mesh position={[0, 1.55, 0.105]}>
        <planeGeometry args={[2.8, 1]} />
        <meshStandardMaterial map={map} roughness={0.9} />
      </mesh>
    </group>
  );
}
