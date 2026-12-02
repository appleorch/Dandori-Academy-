import { useEffect, useState } from 'react';
import { BufferAttribute, BufferGeometry, type Mesh, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { load, modelUrl } from './modelLibrary';

/**
 * Models used as parts: a glTF file whose top-level nodes are named pieces (say `body`, `arm`,
 * `leaf`), each turned into one plain geometry in its node's own frame. The instanced renderers
 * (Sproutlings, the kit) swap these in for their built-in shapes; with no file, or while it loads,
 * they keep their own. Files are made by `art/scripts/game_parts.py`.
 */
export type ModelParts = Readonly<Record<string, BufferGeometry>>;

/** A copy with every attribute as plain floats, so it can be moved and merged freely. */
function floats(source: BufferGeometry): BufferGeometry {
  const out = new BufferGeometry();
  for (const name of ['position', 'normal', 'color'] as const) {
    const attribute = source.getAttribute(name);
    if (!attribute) continue;
    const size = attribute.itemSize;
    const values = new Float32Array(attribute.count * size);
    for (let i = 0; i < attribute.count; i++) {
      values[i * size] = attribute.getX(i);
      if (size > 1) values[i * size + 1] = attribute.getY(i);
      if (size > 2) values[i * size + 2] = attribute.getZ(i);
      if (size > 3) values[i * size + 3] = attribute.getW(i);
    }
    out.setAttribute(name, new BufferAttribute(values, size));
  }
  if (source.index) out.setIndex(Array.from(source.index.array));
  return out;
}

/** Every top-level node of a loaded scene as one geometry, its meshes merged in its frame. */
export function partsOf(scene: Object3D): ModelParts {
  scene.updateMatrixWorld(true);
  const parts: Record<string, BufferGeometry> = {};
  for (const node of scene.children) {
    const pieces: BufferGeometry[] = [];
    node.traverse((child) => {
      const mesh = child as Mesh;
      if (!mesh.isMesh) return;
      // Parts are made at the origin, so the scene's frame is the part's frame. Compressed
      // files store positions as small integers and keep the scale back on the node: the world
      // matrix carries that, so applying it gives real units.
      const geometry = floats(mesh.geometry);
      geometry.applyMatrix4(mesh.matrixWorld);
      pieces.push(geometry);
    });
    if (pieces.length === 0) continue;
    const merged = pieces.length === 1 ? pieces[0] : mergeGeometries(pieces);
    if (!merged) continue;
    if (!merged.getAttribute('color')) {
      // Every part is drawn with vertex colours on: a part without them is plain white.
      const white = new Float32Array(merged.getAttribute('position').count * 3).fill(1);
      merged.setAttribute('color', new BufferAttribute(white, 3));
    }
    merged.computeBoundingSphere();
    parts[node.name] = merged;
  }
  return parts;
}

const cache = new Map<string, Promise<ModelParts>>();

function loadParts(url: string): Promise<ModelParts> {
  let promise = cache.get(url);
  if (!promise) {
    promise = load(url).then(({ scene }) => partsOf(scene));
    cache.set(url, promise);
  }
  return promise;
}

/**
 * The named parts of `src/assets/models/<name>.glb` once loaded, or null: while loading, when
 * `enabled` is false, if there is no such file, or if it would not load.
 */
export function useModelParts(name: string, enabled = true): ModelParts | null {
  const [parts, setParts] = useState<{ name: string; parts: ModelParts } | null>(null);
  useEffect(() => {
    const url = modelUrl(name);
    if (!url || !enabled) return;
    let live = true;
    loadParts(url)
      .then((loaded) => {
        if (live) setParts({ name, parts: loaded });
      })
      .catch((error: unknown) => {
        console.warn(`Model ${name}.glb would not load; using the built-in shapes.`, error);
      });
    return () => {
      live = false;
    };
  }, [name, enabled]);
  return enabled && parts?.name === name ? parts.parts : null;
}
