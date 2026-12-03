import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  BufferAttribute,
  FrontSide,
  type BufferGeometry,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshStandardMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Static scenery drawn once, then merged: every plain mesh under it (one colour, opaque, not
 * glowing) is baked into a single vertex-coloured mesh, so a room of furniture or a street of
 * houses costs one draw instead of hundreds. Glowing, see-through and already vertex-coloured
 * pieces, textured, double-sided and instanced ones, and lights, are left as they are; each
 * piece keeps its roughness, metalness, flat shading and shadow flags (one merged mesh per mix). Children must not move after the first frame; give
 * the component a new `key` to bake again when they change.
 */
export function Baked({ children, shadows = true }: { children: ReactNode; shadows?: boolean }) {
  const source = useRef<Group>(null);
  const [baked, setBaked] = useState<Batch[]>([]);
  useLayoutEffect(() => {
    const root = source.current;
    if (!root) return;
    root.updateWorldMatrix(true, true);
    const toLocal = root.matrixWorld.clone().invert();
    // Pieces grouped by how they are lit and shadowed, so each keeps its own look.
    const groups = new Map<string, { batch: Omit<Batch, 'geometry'>; pieces: BufferGeometry[] }>();
    const hidden: Mesh[] = [];
    root.traverseVisible((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh || (mesh as InstancedMesh).isInstancedMesh) return;
      const material = mesh.material as MeshStandardMaterial;
      if (
        Array.isArray(material) ||
        !(material as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial ||
        material.transparent ||
        material.vertexColors ||
        material.map ||
        material.side !== FrontSide ||
        (material.emissive.getHex() !== 0 && material.emissiveIntensity > 0)
      )
        return;
      const piece = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const name of Object.keys(piece.attributes))
        if (name !== 'position' && name !== 'normal') piece.deleteAttribute(name);
      if (!piece.getAttribute('normal')) piece.computeVertexNormals();
      piece.applyMatrix4(toLocal.clone().multiply(mesh.matrixWorld));
      const count = piece.getAttribute('position').count;
      const colours = new Float32Array(count * 3);
      const { r, g, b } = material.color;
      for (let i = 0; i < count; i++) {
        colours[i * 3] = r;
        colours[i * 3 + 1] = g;
        colours[i * 3 + 2] = b;
      }
      piece.setAttribute('color', new BufferAttribute(colours, 3));
      const batch = {
        cast: shadows && mesh.castShadow,
        receive: mesh.receiveShadow,
        roughness: Math.round(material.roughness * 20) / 20,
        metalness: Math.round(material.metalness * 20) / 20,
        flat: material.flatShading,
      };
      const key = JSON.stringify(batch);
      const group = groups.get(key) ?? { batch, pieces: [] };
      group.pieces.push(piece);
      groups.set(key, group);
      hidden.push(mesh);
    });
    const batches: Batch[] = [];
    for (const { batch, pieces } of groups.values()) {
      const geometry = mergeGeometries(pieces);
      for (const piece of pieces) piece.dispose();
      if (geometry) batches.push({ ...batch, geometry });
    }
    for (const mesh of hidden) mesh.visible = false;
    setBaked(batches);
    return () => {
      for (const batch of batches) batch.geometry.dispose();
      for (const mesh of hidden) mesh.visible = true;
    };
  }, [shadows]);
  return (
    <>
      <group ref={source}>{children}</group>
      {baked.map((batch, i) => (
        <mesh
          key={i}
          geometry={batch.geometry}
          castShadow={batch.cast}
          receiveShadow={batch.receive}
        >
          <meshStandardMaterial
            vertexColors
            roughness={batch.roughness}
            metalness={batch.metalness}
            flatShading={batch.flat}
          />
        </mesh>
      ))}
    </>
  );
}

interface Batch {
  geometry: BufferGeometry;
  cast: boolean;
  receive: boolean;
  roughness: number;
  metalness: number;
  flat: boolean;
}
