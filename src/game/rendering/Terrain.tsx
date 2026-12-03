import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Group, Mesh, MeshStandardMaterial } from 'three';
import type { LevelDefinition } from '../world/level';
import { wallLook } from './Architecture';
import { rockGeometry } from './rocks';
import { gameTextures, turfTextures } from './textures';
import { themeOf } from './theme';
import { useGameStore } from '../core/gameStore';
import { cosmeticById } from '../campaign/homeBase';
import { groundMaterial, splatMap } from './ground';
import { useModelParts } from './models/modelParts';
import { heightAt } from '../world/heightMap';
import { BufferAttribute, PlaneGeometry } from 'three';
import { heightFieldOf, MAX_GRADE, type HeightField } from '../world/terrain';

/** World units covered by one repeat of the grass texture. */
const GRASS_TILE = 7;
const LEG_ANGLES = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];

/**
 * The Kiln: a clay furnace on three legs with a glowing mouth and a smoking
 * chimney. Hauls are delivered to the glowing ring beneath it.
 */
function KilnMesh({ x, z }: { x: number; z: number }) {
  const { clay } = gameTextures();
  // The story's Kiln paint, bought at the home base's Trading Post.
  const paintId = useGameStore((state) =>
    state.playMode === 'campaign' ? state.save.campaign.looks.kiln : undefined,
  );
  const paint = cosmeticById(paintId);
  const lowGraphics = useGameStore((state) => state.settings.graphics === 'low');
  // The modelled Kiln (art/scripts/field_parts.py): legs, coiled dome and brick chimney.
  const model = useModelParts('field-parts', !lowGraphics);
  const legs = model?.['kiln-legs'];
  const dome = model?.['kiln-dome'];
  const chimney = model?.['kiln-chimney'];
  const glow = useRef<MeshStandardMaterial>(null);
  const smoke = useRef<Group>(null);
  const flames = useRef<Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (glow.current)
      glow.current.emissiveIntensity = 1.6 + Math.sin(t * 3.1) * 0.25 + Math.sin(t * 7.7) * 0.15;
    flames.current?.children.forEach((flame, i) => {
      const lick = 0.75 + Math.sin(t * (9 + i * 2.3) + i * 1.7) * 0.25;
      flame.scale.set(lick, 0.7 + lick * 0.6, lick);
      flame.rotation.z = Math.sin(t * 5 + i * 2) * 0.15;
    });
    smoke.current?.children.forEach((puff, i) => {
      const life = (t * 0.35 + i / 4) % 1;
      puff.position.set(Math.sin(t + i) * 0.2 * life, 4.3 + life * 3, life * 0.5);
      puff.scale.setScalar(0.25 + life * 0.7);
      ((puff as Mesh).material as MeshStandardMaterial).opacity = 0.45 * (1 - life);
    });
  });

  return (
    <group position={[x, 0, z]}>
      {legs && dome && chimney ? (
        <>
          <mesh geometry={legs} castShadow>
            <meshStandardMaterial vertexColors color="#5b4636" roughness={0.9} />
          </mesh>
          <mesh geometry={dome} castShadow receiveShadow>
            <meshStandardMaterial
              vertexColors
              color={paint?.colour ?? '#d27a48'}
              roughness={0.85}
            />
          </mesh>
          <mesh geometry={chimney} castShadow>
            <meshStandardMaterial vertexColors color="#a85a34" roughness={0.9} />
          </mesh>
        </>
      ) : (
        <>
          {LEG_ANGLES.map((angle) => (
            <mesh
              key={angle}
              position={[Math.sin(angle) * 1.5, 1.1, Math.cos(angle) * 1.5]}
              rotation={[Math.cos(angle) * 0.25, 0, -Math.sin(angle) * 0.25]}
              castShadow
            >
              <cylinderGeometry args={[0.13, 0.2, 2.3, 10]} />
              <meshStandardMaterial color="#5b4636" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 2.5, 0]} castShadow receiveShadow>
            <sphereGeometry args={[1.55, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              map={paint ? null : clay.color}
              bumpMap={clay.bump}
              bumpScale={2}
              roughness={0.85}
              color={paint?.colour ?? '#ffffff'}
            />
          </mesh>
          <mesh position={[0, 3.95, 0]} castShadow>
            <cylinderGeometry args={[0.28, 0.38, 0.8, 16]} />
            <meshStandardMaterial map={clay.color} roughness={0.9} />
          </mesh>
        </>
      )}
      <mesh position={[0, 2.35, 0]}>
        <cylinderGeometry args={[1.55, 1.2, 0.3, 32]} />
        <meshStandardMaterial
          ref={glow}
          color={paint?.trim ?? '#ffb347'}
          emissive={paint?.trim ?? '#ff7a1a'}
          emissiveIntensity={1.6}
        />
      </mesh>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.25, 1.55, 48]} />
        <meshBasicMaterial color="#ffc06a" transparent opacity={0.75} toneMapped={false} />
      </mesh>
      <group ref={flames} position={[0, 1.55, 0]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh
            key={i}
            position={[
              Math.sin(i * 1.26) * 0.55 * (i ? 1 : 0),
              0,
              Math.cos(i * 1.26) * 0.55 * (i ? 1 : 0),
            ]}
          >
            <coneGeometry args={[i ? 0.24 : 0.36, i ? 0.9 : 1.2, 7]} />
            <meshBasicMaterial color={i % 2 ? '#ffb347' : '#ff7a1a'} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <group ref={smoke}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color="#d8d0c4" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <pointLight position={[0, 1.6, 0]} color="#ff9a3c" intensity={14} distance={10} decay={1.6} />
    </group>
  );
}

/**
 * The ground of a level with terrain: one mesh over the height field's grid points, tinted by
 * vertex colour where it is steep (bare rock) and where it lies low (riverbed silt).
 */
function terrainGeometry(field: HeightField, width: number, depth: number): PlaneGeometry {
  const geometry = new PlaneGeometry(width, depth, field.cols, field.rows);
  // The plane lies in x/y and is turned flat; its y runs against the world's z.
  const position = geometry.attributes.position;
  const colours = new Float32Array(position.count * 3);
  const rocks = new Float32Array(position.count);
  const stride = field.cols + 1;
  const corner = (vx: number, vz: number): number =>
    field.corners[
      Math.max(0, Math.min(field.rows, vz)) * stride + Math.max(0, Math.min(field.cols, vx))
    ];
  for (let i = 0; i < position.count; i++) {
    const vx = i % stride;
    const vz = Math.floor(i / stride);
    const h = corner(vx, vz);
    position.setZ(i, h);
    const grade = Math.max(
      Math.abs(corner(vx + 1, vz) - corner(vx - 1, vz)) / 2,
      Math.abs(corner(vx, vz + 1) - corner(vx, vz - 1)) / 2,
    );
    // Rock on faces too steep to walk; silt in the low ground; high ground sunlit and dry,
    // low ground deeper and damper, so the shape of the land reads from above.
    const rock = Math.min(1, Math.max(0, (grade - MAX_GRADE * 0.45) / (MAX_GRADE * 0.6)));
    const silt = Math.min(1, Math.max(0, -h / 1.2));
    const lift = Math.max(-1, Math.min(1, h / 6));
    let r = 1 + 0.16 * lift;
    let g = 1 + 0.1 * lift;
    let b = 1 - 0.04 * lift;
    // Slopes catch shade: the steeper, the darker, before they turn to rock.
    const shade = 1 - Math.min(0.25, grade * 0.35);
    r *= shade;
    g *= shade;
    b *= shade;
    r += (1 - r) * rock + (0.9 - r) * silt * 0.8;
    g += (1 - g) * rock + (0.78 - g) * silt * 0.8;
    b += (1 - b) * rock + (0.58 - b) * silt * 0.8;
    rocks[i] = rock;
    colours[i * 3] = r;
    colours[i * 3 + 1] = g;
    colours[i * 3 + 2] = b;
  }
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  geometry.setAttribute('rock', new BufferAttribute(rocks, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/** The world round a field, as four strips about it (a sheet under it would show in its valleys). */
function OuterGround({
  level,
  map,
  color,
}: {
  level: LevelDefinition;
  map: unknown;
  color: string;
}) {
  const m = 120;
  const w = level.width;
  const d = level.depth;
  const strips: [number, number, number, number][] = [
    [0, -d / 2 - m / 2, w + 2 * m, m],
    [0, d / 2 + m / 2, w + 2 * m, m],
    [-w / 2 - m / 2, 0, m, d],
    [w / 2 + m / 2, 0, m, d],
  ];
  return (
    <>
      {strips.map(([x, z, sw, sd]) => (
        <mesh
          key={`${x}:${z}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[x, -0.03, z]}
          receiveShadow
        >
          <planeGeometry args={[sw, sd]} />
          <meshStandardMaterial map={map as never} color={color} roughness={1} />
        </mesh>
      ))}
    </>
  );
}

/** Static level geometry: textured lawn, the Kiln's clearing, boulders and the Kiln. */
export function Terrain({ level }: { level: LevelDefinition }) {
  const { stone, soil } = gameTextures();
  const look = themeOf(level.theme);
  const ROCK_HEIGHT = look.rockHeight;
  const floor = look.stoneFloor ? stone : turfTextures(look.turf);
  const rocks = useMemo(
    () =>
      level.obstacles
        .filter((box) => wallLook(level, box) === 'rock')
        .map((box) => ({ box, geometry: rockGeometry(box, ROCK_HEIGHT) })),
    [level, ROCK_HEIGHT],
  );
  const [fieldMap, outerMap, fieldBump] = useMemo(() => {
    const field = floor.color.clone();
    field.repeat.set(level.width / GRASS_TILE, level.depth / GRASS_TILE);
    const bump = floor.bump.clone();
    bump.repeat.copy(field.repeat);
    const outer = floor.color.clone();
    outer.repeat.set((level.width + 240) / GRASS_TILE, (level.depth + 240) / GRASS_TILE);
    for (const texture of [field, bump, outer]) texture.needsUpdate = true;
    return [field, outer, bump];
  }, [floor, level]);

  // Turf, worn soil and moss blended by the field's splat map (caves keep their stone floor).
  const fieldMaterial = useMemo(() => {
    const splat = look.stoneFloor ? null : splatMap(level);
    return groundMaterial({
      turf: fieldMap,
      bump: fieldBump,
      soil: soil.color,
      splat,
      color: look.ground,
      bumpScale: look.stoneFloor ? 2.5 : 1.5,
      repeat: [level.width / GRASS_TILE, level.depth / GRASS_TILE],
      rock: stone.color,
    });
  }, [level, look, fieldMap, fieldBump, soil, stone]);
  useEffect(() => () => fieldMaterial.dispose(), [fieldMaterial]);

  // Terrain with depth: the field's ground is shaped by its height field.
  const field = heightFieldOf(level);
  const shaped = useMemo(
    () => (field ? terrainGeometry(field, level.width, level.depth) : null),
    [field, level.width, level.depth],
  );
  useEffect(() => () => shaped?.dispose(), [shaped]);
  useEffect(() => {
    fieldMaterial.vertexColors = shaped !== null;
    fieldMaterial.needsUpdate = true;
  }, [fieldMaterial, shaped]);

  return (
    <group>
      {shaped ? (
        <>
          <OuterGround level={level} map={outerMap} color={look.outer} />
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
            castShadow
            material={fieldMaterial}
            geometry={shaped}
          />
        </>
      ) : (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} receiveShadow>
            <planeGeometry args={[level.width + 240, level.depth + 240]} />
            <meshStandardMaterial map={outerMap} color={look.outer} roughness={1} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={fieldMaterial}>
            <planeGeometry args={[level.width, level.depth]} />
          </mesh>
        </>
      )}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[level.kiln.x, heightAt(level, level.kiln.x, level.kiln.z) + 0.01, level.kiln.z]}
        receiveShadow
      >
        <circleGeometry args={[3.6, 48]} />
        <meshStandardMaterial
          map={soil.color}
          bumpMap={soil.bump}
          roughness={1}
          transparent
          opacity={0.92}
        />
      </mesh>
      {rocks.map(({ box, geometry }) => (
        <mesh
          key={`${box.x}:${box.z}`}
          geometry={geometry}
          position={[box.x, ROCK_HEIGHT / 2, box.z]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={stone.color}
            bumpMap={stone.bump}
            bumpScale={3}
            vertexColors
            color={look.rock}
            roughness={0.92}
          />
        </mesh>
      ))}
      <group position={[0, heightAt(level, level.kiln.x, level.kiln.z), 0]}>
        <KilnMesh x={level.kiln.x} z={level.kiln.z} />
      </group>
    </group>
  );
}
