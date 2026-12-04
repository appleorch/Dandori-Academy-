import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from 'three';
import type { Diorama } from '../../game/hub/diorama';

/** Ground colours by a section's look: low ground and high ground. */
const GROUND: Record<string, [string, string]> = {
  meadow: ['#4f9a3c', '#a8c86a'],
  marsh: ['#3e7a5a', '#8aa86a'],
  dusk: ['#5a4a8a', '#a08ac0'],
  autumn: ['#b0702a', '#e0b060'],
  terrarium: ['#a88a3a', '#d8c070'],
  cave: ['#5a4a3a', '#8a7a68'],
};
const GREY = new Color('#8c8a86');
/** The table-top model is this many units across its longer side. */
const SIZE = 4;
/** How much taller than life the ground stands, so its shape reads at this size. */
const LIFT = 6;

/** A colour faded towards grey the less of the section has come back (life 0 to 1). */
function faded(hex: string, life: number): Color {
  return new Color(hex).lerp(GREY, 0.7 * (1 - life));
}

function useGround(model: Diorama, scale: number): BufferGeometry {
  return useMemo(() => {
    const { cols, rows, heights, width, depth, life } = model;
    const [lowHex, highHex] = GROUND[model.theme] ?? GROUND.meadow;
    const low = faded(lowHex, life);
    const high = faded(highHex, life);
    const min = Math.min(...heights);
    const max = Math.max(...heights);
    const positions = new Float32Array(cols * rows * 3);
    const colours = new Float32Array(cols * rows * 3);
    const tint = new Color();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const h = heights[i];
        positions[i * 3] = (-width / 2 + (c / (cols - 1)) * width) * scale;
        positions[i * 3 + 1] = h * scale * LIFT;
        positions[i * 3 + 2] = (-depth / 2 + (r / (rows - 1)) * depth) * scale;
        tint.copy(low).lerp(high, max > min ? (h - min) / (max - min) : 0.5);
        colours.set([tint.r, tint.g, tint.b], i * 3);
      }
    }
    const index: number[] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colours, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }, [model, scale]);
}

/** Water that breathes a little, livelier the more the section has come back. */
function Water({
  box,
  y,
  scale,
  life,
}: {
  box: { x: number; z: number; w: number; d: number };
  y: number;
  scale: number;
  life: number;
}) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const material = ref.current.material as MeshStandardMaterial;
    material.opacity = 0.7 + 0.12 * life * Math.sin(clock.elapsedTime * 2 + box.x);
  });
  return (
    <mesh
      ref={ref}
      position={[box.x * scale, y * scale * LIFT + 0.01, box.z * scale]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[box.w * scale, box.d * scale]} />
      <meshStandardMaterial
        color={faded('#3a8ad0', life)}
        transparent
        opacity={0.75}
        roughness={0.15}
        metalness={0.1}
      />
    </mesh>
  );
}

/** A lake's water: a square of surface over each grid point where the ground lies under it. */
function LakeWater({
  lake,
  model,
  scale,
}: {
  lake: Diorama['lakes'][number];
  model: Diorama;
  scale: number;
}) {
  const ref = useRef<Mesh>(null);
  const geometry = useMemo(() => {
    const cw = (model.width / (model.cols - 1)) * scale;
    const cd = (model.depth / (model.rows - 1)) * scale;
    const y = lake.surface * scale * LIFT + 0.005;
    const positions: number[] = [];
    for (const cell of lake.cells) {
      const c = cell % model.cols;
      const r = Math.floor(cell / model.cols);
      const x = (-model.width / 2 + (c / (model.cols - 1)) * model.width) * scale;
      const z = (-model.depth / 2 + (r / (model.rows - 1)) * model.depth) * scale;
      const [x0, x1, z0, z1] = [x - cw / 2, x + cw / 2, z - cd / 2, z + cd / 2];
      positions.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1);
    }
    const built = new BufferGeometry();
    built.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    built.computeVertexNormals();
    return built;
  }, [lake, model, scale]);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const material = ref.current.material as MeshStandardMaterial;
    material.opacity = 0.72 + 0.12 * model.life * Math.sin(clock.elapsedTime * 2 + lake.x);
  });
  if (lake.cells.length === 0) return null;
  return (
    <mesh ref={ref} geometry={geometry}>
      <meshStandardMaterial
        color={faded(lake.drained ? '#5a90b0' : '#3a8ad0', model.life)}
        transparent
        opacity={0.75}
        roughness={0.15}
        metalness={0.1}
      />
    </mesh>
  );
}

/** A conveyor belt: slats that crawl along it while it runs, still and rusty while it is jammed. */
function Belt({
  belt,
  scale,
  ground,
}: {
  belt: Diorama['belts'][number];
  scale: number;
  ground: number;
}) {
  const slats = useRef<Group>(null);
  const along = Math.abs(belt.dx) > Math.abs(belt.dz) ? belt.w : belt.d;
  const count = Math.max(2, Math.round(along / 3));
  useFrame((_, dt) => {
    if (!slats.current || !belt.running) return;
    for (const slat of slats.current.children) {
      slat.userData.t = (((slat.userData.t as number) ?? 0) + dt * 0.25) % 1;
      const t = slat.userData.t as number;
      slat.position.x = belt.dx * (t - 0.5) * belt.w * scale;
      slat.position.z = belt.dz * (t - 0.5) * belt.d * scale;
    }
  });
  const y = ground * scale * LIFT + 0.02;
  return (
    <group position={[belt.x * scale, y, belt.z * scale]}>
      <mesh>
        <boxGeometry args={[belt.w * scale, 0.025, belt.d * scale]} />
        <meshStandardMaterial color={belt.running ? '#4a4a52' : '#7a4a32'} roughness={0.8} />
      </mesh>
      <group ref={slats}>
        {Array.from({ length: count }, (_, i) => {
          const t = i / count;
          return (
            <mesh
              key={i}
              userData={{ t }}
              position={[
                belt.dx * (t - 0.5) * belt.w * scale,
                0.02,
                belt.dz * (t - 0.5) * belt.d * scale,
              ]}
            >
              <boxGeometry
                args={[
                  Math.abs(belt.dx) > 0.5 ? 0.02 : belt.w * scale * 0.9,
                  0.015,
                  Math.abs(belt.dz) > 0.5 ? 0.02 : belt.d * scale * 0.9,
                ]}
              />
              <meshStandardMaterial color={belt.running ? '#d9aa4c' : '#6a5a4a'} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

/** A gold pin over a part of the Clock still out there, bobbing to catch the eye. */
function PartPin({ x, y, z }: { x: number; y: number; z: number }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = y + 0.05 * Math.sin(clock.elapsedTime * 3 + x * 7);
  });
  return (
    <group ref={ref} position={[x, y, z]}>
      <mesh position={[0, 0.12, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.04, 0.16, 8]} />
        <meshStandardMaterial color="#ffd04a" emissive="#a87a10" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <sphereGeometry args={[0.055, 12, 8]} />
        <meshStandardMaterial color="#ffd04a" emissive="#c89020" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Model({ model }: { model: Diorama }) {
  const scale = SIZE / Math.max(model.width, model.depth);
  const ground = useGround(model, scale);
  const spin = useRef<Group>(null);
  const groundAt = (x: number, z: number): number => {
    const c = Math.round(((x + model.width / 2) / model.width) * (model.cols - 1));
    const r = Math.round(((z + model.depth / 2) / model.depth) * (model.rows - 1));
    const cc = Math.min(model.cols - 1, Math.max(0, c));
    const rr = Math.min(model.rows - 1, Math.max(0, r));
    return model.heights[rr * model.cols + cc];
  };
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.y += dt * 0.12;
  });
  const life = model.life;
  const min = Math.min(...model.heights);
  const baseTop = min * scale * LIFT - 0.02;
  return (
    <group ref={spin}>
      {/* The model's wooden stand. */}
      <mesh position={[0, baseTop - 0.12, 0]}>
        <boxGeometry args={[model.width * scale + 0.16, 0.24, model.depth * scale + 0.16]} />
        <meshStandardMaterial color="#7a5432" roughness={0.7} />
      </mesh>
      <mesh geometry={ground}>
        <meshStandardMaterial vertexColors roughness={0.9} flatShading />
      </mesh>
      {model.walls.map((wall, i) => (
        <mesh
          key={`w${i}`}
          position={[
            wall.x * scale,
            groundAt(wall.x, wall.z) * scale * LIFT + 0.06,
            wall.z * scale,
          ]}
        >
          <boxGeometry
            args={[Math.max(0.02, wall.w * scale), 0.12, Math.max(0.02, wall.d * scale)]}
          />
          <meshStandardMaterial color={faded('#8a6a4a', life)} roughness={0.85} />
        </mesh>
      ))}
      {model.water.map((box, i) => (
        <Water
          key={`r${i}`}
          box={box}
          y={groundAt(box.x, box.z) + 0.05}
          scale={scale}
          life={life}
        />
      ))}
      {model.bridges.map((bridge, i) =>
        bridge.built ? (
          <mesh
            key={`b${i}`}
            position={[
              bridge.x * scale,
              groundAt(bridge.x, bridge.z) * scale * LIFT + 0.03,
              bridge.z * scale,
            ]}
          >
            <boxGeometry args={[bridge.w * scale, 0.03, bridge.d * scale]} />
            <meshStandardMaterial color="#b08050" />
          </mesh>
        ) : (
          <Water
            key={`b${i}`}
            box={bridge}
            y={groundAt(bridge.x, bridge.z) + 0.05}
            scale={scale}
            life={life}
          />
        ),
      )}
      {model.lakes.map((lake, i) => (
        <LakeWater key={`l${i}`} lake={lake} model={model} scale={scale} />
      ))}
      {model.belts.map((belt, i) => (
        <Belt key={`c${i}`} belt={belt} scale={scale} ground={groundAt(belt.x, belt.z)} />
      ))}
      {model.beacons.map((beacon, i) => {
        const y = groundAt(beacon.x, beacon.z) * scale * LIFT;
        return (
          <group key={`n${i}`} position={[beacon.x * scale, y, beacon.z * scale]}>
            <mesh position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.02, 0.03, 0.2, 6]} />
              <meshStandardMaterial color="#6a6a72" />
            </mesh>
            <mesh position={[0, 0.23, 0]}>
              <sphereGeometry args={[0.045, 10, 8]} />
              <meshStandardMaterial
                color={beacon.lit ? '#fff0a0' : '#4a4a52'}
                emissive={beacon.lit ? '#ffc840' : '#000000'}
                emissiveIntensity={beacon.lit ? 2 : 0}
              />
            </mesh>
            {beacon.lit && (
              <pointLight position={[0, 0.3, 0]} color="#ffc860" intensity={0.6} distance={0.8} />
            )}
          </group>
        );
      })}
      <mesh
        position={[
          model.kiln.x * scale,
          groundAt(model.kiln.x, model.kiln.z) * scale * LIFT + 0.05,
          model.kiln.z * scale,
        ]}
      >
        <sphereGeometry args={[0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#e07a3a" emissive="#a03a10" emissiveIntensity={0.5} />
      </mesh>
      {model.partsOut.map((part, i) => (
        <PartPin
          key={`p${i}`}
          x={part.x * scale}
          y={groundAt(part.x, part.z) * scale * LIFT}
          z={part.z * scale}
        />
      ))}
    </group>
  );
}

/**
 * A section as a tabletop model, turning slowly on its stand (E5): grey and still while little
 * of it is found, greener, wetter and busier as it comes back, with gold pins over the parts of
 * the Clock still out there.
 */
export default function SectionDiorama({ model }: { model: Diorama }) {
  return (
    <Canvas camera={{ position: [0, 2.5, 3.1], fov: 40 }} dpr={[1, 1.5]}>
      <hemisphereLight args={['#fff4dc', '#2a3a4a', 1.1]} />
      <directionalLight position={[3, 6, 4]} intensity={1.5} />
      <group position={[0, -0.3, 0]}>
        <Model model={model} />
      </group>
    </Canvas>
  );
}
