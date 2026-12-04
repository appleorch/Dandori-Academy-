import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  RGBAFormat,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';
import { FOG_CELL, fogSize } from '../campaign/fog';
import type { Simulation } from '../simulation/Simulation';

/** How high the cloud layer floats: over every hill and terrace of a field. */
const CLOUD_HEIGHT = 16;
/** The camera heights between which the clouds fade in, from close play to the map view. */
const FADE_FROM = 34;
const FADE_TO = 70;

/**
 * Story fog of war, in the field: a soft cloud layer over the ground the Warden has not seen yet.
 * Close in, at play height, it is out of sight; drawn out toward the map view it gathers, so the
 * explored ground shows clear and the rest lies under cloud.
 */
export function FogOfWar({ sim }: { sim: Simulation }) {
  const explored = sim.explored;
  const { width, depth } = sim.level;
  const { cols, rows } = fogSize(sim.level);
  const mesh = useRef<Mesh>(null);
  const texture = useMemo(() => {
    const data = new Uint8Array(cols * rows * 4);
    const tex = new DataTexture(data, cols, rows, RGBAFormat);
    tex.magFilter = LinearFilter;
    tex.minFilter = LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }, [cols, rows]);
  useEffect(() => () => texture.dispose(), [texture]);
  const frame = useRef(0);

  useFrame(({ camera }) => {
    if (!explored || !mesh.current) return;
    const above = camera.position.y - sim.captainTransform.y;
    const show = Math.min(1, Math.max(0, (above - FADE_FROM) / (FADE_TO - FADE_FROM)));
    mesh.current.visible = show > 0.01;
    (mesh.current.material as MeshBasicMaterial).opacity = show * 0.86;
    if (!mesh.current.visible || frame.current++ % 20 !== 0) return;
    const data = texture.image.data as Uint8Array;
    for (let i = 0; i < cols * rows; i++) {
      const o = i * 4;
      data[o] = 226;
      data[o + 1] = 232;
      data[o + 2] = 246;
      data[o + 3] = explored[i] ? 0 : 255;
    }
    texture.needsUpdate = true;
  });

  if (!explored) return null;
  return (
    <mesh
      ref={mesh}
      // Turned so the texture's row 0 lies along the field's -z edge, as the fog's rows do; the
      // cells start at the field's corner, so the layer is shifted by any part cell over.
      rotation={[Math.PI / 2, 0, 0]}
      position={[(cols * FOG_CELL - width) / 2, CLOUD_HEIGHT, (rows * FOG_CELL - depth) / 2]}
      renderOrder={50}
      visible={false}
    >
      <planeGeometry args={[cols * FOG_CELL, rows * FOG_CELL]} />
      <meshBasicMaterial
        map={texture}
        transparent
        side={DoubleSide}
        depthWrite={false}
        fog={false}
        toneMapped={false}
      />
    </mesh>
  );
}
