import { Canvas, useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Object3D, Quaternion, Vector3, type Group, type InstancedMesh } from 'three';
import { direction, globeGeometry } from './globeLand';

/** One place on the globe: a section, open or not, how far it is found, and its colour. */
export interface GlobePlace {
  id: string;
  open: boolean;
  here: boolean;
  /** 0 to 1. */
  found: number;
  colour: string;
  /** Where it sits: longitude and latitude, in radians. */
  lon: number;
  lat: number;
  /** The section's look (meadow, marsh, dusk, autumn, terrarium, cave), for its little island. */
  theme?: string;
}

const RADIUS = 2.4;
/** How far a place's island stands off the sea: on the land the globe raises under it. */
const ISLAND_LIFT = 0.07;

/** A few tiny things on each island in its section's look, standing up from the globe (+Y). */
function Scenery({ theme, open }: { theme: string; open: boolean }) {
  const grey = '#8a8a90';
  const c = (colour: string) => (open ? colour : grey);
  switch (theme) {
    case 'marsh':
      return (
        <group>
          <mesh position={[0.06, 0.07, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.13, 12]} />
            <meshStandardMaterial color={c('#3a8aa8')} roughness={0.3} />
          </mesh>
          {[-0.14, -0.1, -0.05, 0.16, 0.2].map((x, i) => (
            <mesh key={i} position={[x, 0.15 + (i % 2) * 0.03, -0.12 + i * 0.05]}>
              <cylinderGeometry args={[0.008, 0.012, 0.18 + (i % 2) * 0.06, 4]} />
              <meshStandardMaterial color={c('#7a9a3a')} />
            </mesh>
          ))}
        </group>
      );
    case 'dusk':
      return (
        <group>
          {[
            [-0.1, 0.05, 0.1, 0.09],
            [0.08, -0.06, -0.2, 0.07],
            [0.02, 0.12, 0.3, 0.06],
          ].map(([x, z, tilt, s], i) => (
            <mesh
              key={i}
              position={[x, 0.07 + s, z]}
              rotation={[tilt, i, tilt]}
              scale={[s, s * 2, s]}
            >
              <octahedronGeometry args={[1, 0]} />
              <meshStandardMaterial
                color={c('#b88aff')}
                emissive={open ? '#6a3ab8' : '#000000'}
                emissiveIntensity={0.7}
                flatShading
              />
            </mesh>
          ))}
        </group>
      );
    case 'terrarium':
      return (
        <group>
          <mesh position={[0, 0.1, 0]}>
            <coneGeometry args={[0.07, 0.16, 6]} />
            <meshStandardMaterial color={c('#4a9a46')} flatShading />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <sphereGeometry args={[0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#cfefff" transparent opacity={0.35} roughness={0.1} />
          </mesh>
        </group>
      );
    case 'cave':
      return (
        <group>
          <mesh position={[0, 0.07, 0]}>
            <torusGeometry args={[0.1, 0.045, 5, 10, Math.PI]} />
            <meshStandardMaterial color={c('#7a6a5a')} flatShading />
          </mesh>
          {[
            [0.17, 0.08],
            [-0.15, -0.1],
          ].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.1, z]}>
              <dodecahedronGeometry args={[0.06, 0]} />
              <meshStandardMaterial color={c('#8a7a6a')} flatShading />
            </mesh>
          ))}
        </group>
      );
    default: {
      // Meadow and autumn: a little copse, green or turning.
      const autumn = theme === 'autumn';
      return (
        <group>
          {[
            [-0.12, 0.06, 1],
            [0.1, -0.1, 0.8],
            [0.05, 0.14, 0.7],
          ].map(([x, z, s], i) => (
            <group key={i} position={[x, 0.06, z]} scale={s}>
              <mesh position={[0, 0.05, 0]}>
                <cylinderGeometry args={[0.012, 0.016, 0.1, 4]} />
                <meshStandardMaterial color="#5a3a20" />
              </mesh>
              <mesh position={[0, autumn ? 0.14 : 0.16, 0]}>
                {autumn ? (
                  <icosahedronGeometry args={[0.07, 0]} />
                ) : (
                  <coneGeometry args={[0.07, 0.18, 6]} />
                )}
                <meshStandardMaterial
                  color={c(autumn ? ['#e07a2a', '#d8502a', '#e8b030'][i] : '#3f8a3a')}
                  flatShading
                />
              </mesh>
            </group>
          ))}
        </group>
      );
    }
  }
}

/** A few grey puffs hanging over a place not reached yet. */
function Fog() {
  return (
    <group position={[0, 0.2, 0]}>
      {[
        [0, 0, 0, 0.14],
        [0.13, -0.03, 0.05, 0.1],
        [-0.12, -0.02, -0.04, 0.11],
        [0.03, 0.04, -0.12, 0.09],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color="#d8dce4" transparent opacity={0.85} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Marker({
  place,
  selected,
  onHover,
  onPick,
}: {
  place: GlobePlace;
  selected: boolean;
  onHover: (id: string | null) => void;
  onPick: (id: string) => void;
}) {
  const pin = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!pin.current) return;
    const s = selected ? 1.25 + Math.sin(clock.elapsedTime * 5) * 0.08 : 1;
    pin.current.scale.setScalar(s);
  });
  const lift = RADIUS + ISLAND_LIFT;
  const x = Math.cos(place.lat) * Math.sin(place.lon) * lift;
  const y = Math.sin(place.lat) * lift;
  const z = Math.cos(place.lat) * Math.cos(place.lon) * lift;
  const colour = place.open ? place.colour : '#7a7a80';
  return (
    <group position={[x, y, z]} onUpdate={(g) => g.lookAt(0, 0, 0)}>
      <group ref={pin}>
        {/* An island patch on the sea, raised a little, with a flag. */}
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, 0, -0.02]}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(place.id);
          }}
          onPointerOut={() => onHover(null)}
          onClick={(e) => {
            e.stopPropagation();
            onPick(place.id);
          }}
        >
          <cylinderGeometry args={[0.24, 0.3, 0.1, 9]} />
          <meshStandardMaterial color={colour} roughness={0.8} flatShading />
        </mesh>
        {/* Outward from the globe is the marker's -Z: stand the scenery up along it. */}
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <Scenery theme={place.theme ?? 'meadow'} open={place.open} />
          {!place.open && <Fog />}
        </group>
        {/* How much is found: a ring of gold round the island. */}
        <mesh position={[0, 0, -0.1]}>
          <torusGeometry args={[0.4, 0.035, 6, 32, Math.PI * 2 * Math.max(0.02, place.found)]} />
          <meshStandardMaterial color="#ffd860" emissive="#a07a10" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[0, 0, -0.45]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.6, 6]} />
          <meshStandardMaterial color="#3a2a1a" />
        </mesh>
        <mesh position={[0.14, 0, -0.66]}>
          <boxGeometry args={[0.26, 0.02, 0.16]} />
          <meshStandardMaterial
            color={place.open ? (place.here ? '#ffffff' : '#c8432f') : '#4a4a50'}
          />
        </mesh>
      </group>
    </group>
  );
}

/** The voyage: a dotted line from each place to the next, gold where it is open. */
function Route({ places }: { places: readonly GlobePlace[] }) {
  const dots = useMemo(() => {
    const out: { at: Vector3; open: boolean }[] = [];
    const q = new Quaternion();
    for (let i = 0; i + 1 < places.length; i++) {
      const a = direction(places[i].lon, places[i].lat);
      const b = direction(places[i + 1].lon, places[i + 1].lat);
      const angle = a.angleTo(b);
      const steps = Math.max(2, Math.round(angle / 0.07));
      const axis = a.clone().cross(b).normalize();
      for (let k = 2; k < steps - 1; k++) {
        q.setFromAxisAngle(axis, (angle * k) / steps);
        const at = a
          .clone()
          .applyQuaternion(q)
          .multiplyScalar(RADIUS + 0.06 + 0.12 * Math.sin((Math.PI * k) / steps));
        out.push({ at, open: places[i + 1].open });
      }
    }
    return out;
  }, [places]);
  const gold = dots.filter((d) => d.open);
  const grey = dots.filter((d) => !d.open);
  return (
    <>
      <Dots dots={gold.map((d) => d.at)} colour="#ffd860" />
      <Dots dots={grey.map((d) => d.at)} colour="#9aa0aa" />
    </>
  );
}

function Dots({ dots, colour }: { dots: readonly Vector3[]; colour: string }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const dummy = new Object3D();
    dots.forEach((at, i) => {
      dummy.position.copy(at);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [dots]);
  if (dots.length === 0) return null;
  return (
    <instancedMesh key={dots.length} ref={mesh} args={[undefined, undefined, dots.length]}>
      <sphereGeometry args={[0.025, 6, 4]} />
      <meshBasicMaterial color={colour} />
    </instancedMesh>
  );
}

/** Soft puffs of cloud drifting round above the sea. */
function Clouds() {
  const puffs = useMemo(
    () =>
      [
        [0.4, 0.5],
        [1.6, -0.3],
        [2.6, 0.7],
        [3.5, 0.1],
        [4.4, -0.55],
        [5.5, 0.35],
      ].map(([lon, lat]) => direction(lon, lat).multiplyScalar(RADIUS + 0.32)),
    [],
  );
  return (
    <>
      {puffs.map((at, i) => (
        <group key={i} position={at} onUpdate={(g) => g.lookAt(0, 0, 0)}>
          {[
            [0, 0, 0.13],
            [0.14, 0.02, 0.1],
            [-0.13, 0.01, 0.09],
            [0.05, -0.08, 0.08],
          ].map(([x, y, r], k) => (
            <mesh key={k} position={[x, y, 0]} scale={[1, 1, 0.55]}>
              <icosahedronGeometry args={[r, 1]} />
              <meshStandardMaterial color="#ffffff" transparent opacity={0.8} flatShading />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

/** The globe, turning slowly until something is chosen, then turning that place to the front. */
function Globe({
  places,
  selected,
  onHover,
  onPick,
}: {
  places: readonly GlobePlace[];
  selected: string | null;
  onHover: (id: string | null) => void;
  onPick: (id: string) => void;
}) {
  const spin = useRef<Group>(null);
  const clouds = useRef<Group>(null);
  const spots = useMemo(() => places.map((p) => direction(p.lon, p.lat)), [places]);
  const key = spots.map((v) => `${v.x.toFixed(3)},${v.z.toFixed(3)}`).join(';');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuilt only when the places move
  const land = useMemo(() => globeGeometry(RADIUS, spots), [key]);
  useFrame((_, delta) => {
    if (clouds.current) clouds.current.rotation.y += delta * 0.05;
    const node = spin.current;
    if (!node) return;
    const chosen = places.find((p) => p.id === selected);
    if (chosen) {
      const want = -chosen.lon;
      const diff = Math.atan2(Math.sin(want - node.rotation.y), Math.cos(want - node.rotation.y));
      node.rotation.y += diff * Math.min(1, delta * 4);
      node.rotation.x += (chosen.lat * 0.8 - node.rotation.x) * Math.min(1, delta * 4);
    } else {
      node.rotation.y += delta * 0.15;
      node.rotation.x += (0.15 - node.rotation.x) * Math.min(1, delta * 2);
    }
  });
  return (
    <group ref={spin}>
      <mesh geometry={land}>
        <meshStandardMaterial vertexColors roughness={0.75} flatShading />
      </mesh>
      <Route places={places} />
      <group ref={clouds}>
        <Clouds />
      </group>
      {/* Lines of latitude and longitude, in brass. */}
      {[-0.6, 0, 0.6].map((lat) => (
        <mesh key={lat} position={[0, Math.sin(lat) * RADIUS, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[Math.cos(lat) * RADIUS + 0.005, 0.008, 4, 64]} />
          <meshBasicMaterial color="#d9c27a" transparent opacity={0.3} />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} rotation={[0, (i * Math.PI) / 4, 0]}>
          <torusGeometry args={[RADIUS + 0.005, 0.008, 4, 64]} />
          <meshBasicMaterial color="#d9c27a" transparent opacity={0.3} />
        </mesh>
      ))}
      {places.map((place) => (
        <Marker
          key={place.id}
          place={place}
          selected={place.id === selected}
          onHover={onHover}
          onPick={onPick}
        />
      ))}
    </group>
  );
}

/** The ship's globe in its own small view, on a brass stand. */
export default function GlobeView(props: {
  places: readonly GlobePlace[];
  selected: string | null;
  onHover: (id: string | null) => void;
  onPick: (id: string) => void;
}) {
  return (
    <Canvas camera={{ position: [0, 0.4, 10.5], fov: 40 }} dpr={[1, 1.5]}>
      <hemisphereLight args={['#fff4dc', '#1a2a3a', 1.2]} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} />
      <Globe {...props} />
      {/* The stand: a turned brass stem on a round wooden foot. */}
      <mesh position={[0, -2.75, 0]}>
        <cylinderGeometry args={[0.12, 0.2, 0.5, 12]} />
        <meshStandardMaterial color="#d9aa4c" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, -3.0, 0]}>
        <cylinderGeometry args={[0.55, 0.62, 0.12, 24]} />
        <meshStandardMaterial color="#d9aa4c" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, -3.17, 0]}>
        <cylinderGeometry args={[1.0, 1.15, 0.24, 28]} />
        <meshStandardMaterial color="#7a4a2a" roughness={0.6} />
      </mesh>
      <mesh rotation={[0, 0, 0.35]}>
        <torusGeometry args={[2.75, 0.05, 8, 64, Math.PI]} />
        <meshStandardMaterial color="#d9aa4c" metalness={0.6} roughness={0.3} />
      </mesh>
    </Canvas>
  );
}
