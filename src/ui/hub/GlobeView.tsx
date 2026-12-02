import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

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
}

const RADIUS = 2.4;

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
  const x = Math.cos(place.lat) * Math.sin(place.lon) * RADIUS;
  const y = Math.sin(place.lat) * RADIUS;
  const z = Math.cos(place.lat) * Math.cos(place.lon) * RADIUS;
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
          <cylinderGeometry args={[0.28, 0.34, 0.12, 18]} />
          <meshStandardMaterial color={colour} roughness={0.8} />
        </mesh>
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
  useFrame((_, delta) => {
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
      <mesh>
        <sphereGeometry args={[RADIUS, 48, 32]} />
        <meshStandardMaterial color="#3a78b0" roughness={0.6} />
      </mesh>
      {/* Lines of latitude and longitude, in brass. */}
      {[-0.6, 0, 0.6].map((lat) => (
        <mesh key={lat} position={[0, Math.sin(lat) * RADIUS, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[Math.cos(lat) * RADIUS + 0.005, 0.008, 4, 64]} />
          <meshBasicMaterial color="#d9c27a" transparent opacity={0.5} />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} rotation={[0, (i * Math.PI) / 4, 0]}>
          <torusGeometry args={[RADIUS + 0.005, 0.008, 4, 64]} />
          <meshBasicMaterial color="#d9c27a" transparent opacity={0.5} />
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
      <mesh position={[0, -2.9, 0]}>
        <cylinderGeometry args={[0.9, 1.2, 0.3, 24]} />
        <meshStandardMaterial color="#d9aa4c" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh rotation={[0, 0, 0.35]}>
        <torusGeometry args={[2.75, 0.05, 8, 64, Math.PI]} />
        <meshStandardMaterial color="#d9aa4c" metalness={0.6} roughness={0.3} />
      </mesh>
    </Canvas>
  );
}
