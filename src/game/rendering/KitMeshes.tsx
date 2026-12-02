import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  BoxGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
  type InstancedMesh,
  type Material,
} from 'three';
import { useGameStore } from '../core/gameStore';
import type { LevelDefinition, PropKind } from '../world/levelTypes';
import { wallLook } from './Architecture';
import {
  borderPieces,
  waterPieces,
  KIT_LOOKS,
  propPieces,
  wallPieces,
  type Finish,
  type Piece,
  type Shape,
  type WallPart,
} from './kit';
import { useFrame } from '@react-three/fiber';
import { useModelParts, type ModelParts } from './models/modelParts';

/** A pot's profile, base at 0 and rim at 1: tapered sides and a rolled rim. */
function potGeometry(): BufferGeometry {
  const profile = [
    [0, 0],
    [0.36, 0],
    [0.38, 0.04],
    [0.44, 0.8],
    [0.5, 0.82],
    [0.52, 0.9],
    [0.5, 1],
    [0.44, 1],
    [0.42, 0.9],
  ].map(([x, y]) => new Vector2(x, y));
  return new LatheGeometry(profile, 24);
}

/** A teacup's profile: a round bowl on a little foot, open at the top. */
function cupGeometry(): BufferGeometry {
  const profile = [
    [0, 0],
    [0.22, 0],
    [0.24, 0.06],
    [0.2, 0.1],
    [0.36, 0.3],
    [0.46, 0.6],
    [0.5, 1],
    [0.46, 1],
    [0.42, 0.62],
  ].map(([x, y]) => new Vector2(x, y));
  return new LatheGeometry(profile, 24);
}

/** One unit-sized geometry per shape, shared by every kit mesh. */
const GEOMETRIES: Record<Shape, () => BufferGeometry> = {
  box: () => new BoxGeometry(1, 1, 1),
  cylinder: () => new CylinderGeometry(0.5, 0.5, 1, 18),
  sphere: () => new SphereGeometry(0.5, 16, 12),
  ico: () => new IcosahedronGeometry(0.5, 1),
  cone: () => new ConeGeometry(0.5, 1, 12),
  pot: potGeometry,
  cup: cupGeometry,
  torus: () => new TorusGeometry(0.5, 0.08, 8, 24),
  capsule: () => new CapsuleGeometry(0.5, 1, 4, 10),
};

/** Seconds of wind, shared by every swaying kit material. */
const windTime = { value: 0 };

/**
 * A material that bends in the wind by world height, after the instance is placed, so a flower's
 * head moves with the top of its stem whatever their sizes.
 */
function swayMaterial(): MeshStandardMaterial {
  const sway = new MeshStandardMaterial({ roughness: 0.8 });
  sway.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uWindTime;`)
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        float rise = max( mvPosition.y, 0.0 );
        float gust = sin( uWindTime * 1.2 + mvPosition.x * 0.13 + mvPosition.z * 0.09 )
          + 0.35 * sin( uWindTime * 2.7 + mvPosition.z * 0.31 );
        mvPosition.x += gust * rise * rise * 0.006;
        mvPosition.z += gust * rise * rise * 0.0025;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  return sway;
}

function material(finish: Finish): Material {
  switch (finish) {
    case 'sway':
      return swayMaterial();
    case 'metal':
      return new MeshStandardMaterial({ metalness: 0.6, roughness: 0.38 });
    case 'glass':
      return new MeshPhysicalMaterial({
        transparent: true,
        opacity: 0.32,
        roughness: 0.05,
        clearcoat: 1,
        depthWrite: false,
      });
    case 'glow':
      return new MeshBasicMaterial({ toneMapped: false });
    default:
      return new MeshStandardMaterial({ roughness: 0.85 });
  }
}

interface Batch {
  shape: Shape;
  finish: Finish;
  pieces: Piece[];
  /** A part of the garden model drawn instead of the shape (see models/modelParts.ts). */
  model?: string;
}

/** Kit shapes the garden model has a better version of, by the part that replaces them. */
const MODELLED_SHAPES: Partial<Record<Shape, string>> = { pot: 'pot' };
/**
 * Props drawn whole by parts of the garden model, rather than piece by piece: each part in the
 * finish its material wants (a trowel's steel blade shines, its wooden handle does not).
 */
interface ModelledPart {
  part: string;
  finish: Finish;
  /** Tint, for a part with shading only (default white: the part carries its own colours). */
  color?: string;
  /** Size and height at scale 1, for a unit part (default 1 and 0: built at its game size). */
  size?: readonly [number, number, number];
  y?: number;
}

const MODELLED_PROPS: Partial<Record<PropKind, readonly ModelledPart[]>> = {
  flowerpot: [{ part: 'flowerpot', finish: 'matte' }],
  'watering-can': [{ part: 'watering-can', finish: 'metal' }],
  trowel: [
    { part: 'trowel-blade', finish: 'metal' },
    { part: 'trowel-handle', finish: 'matte' },
  ],
  glove: [{ part: 'glove', finish: 'matte' }],
  'croquet-hoop': [{ part: 'croquet-hoop', finish: 'matte' }],
  button: [{ part: 'button', finish: 'matte' }],
  teacup: [{ part: 'teacup', finish: 'matte' }],
  'acorn-cap': [{ part: 'acorn-cap', finish: 'matte' }],
  conker: [{ part: 'conker', finish: 'metal' }],
  spool: [{ part: 'spool', finish: 'matte' }],
  'pocket-watch': [
    { part: 'watch-case', finish: 'metal' },
    { part: 'watch-face', finish: 'matte' },
  ],
  thimble: [{ part: 'thimble', finish: 'metal' }],
  coin: [{ part: 'coin', finish: 'metal' }],
  candle: [{ part: 'candle', finish: 'matte' }],
  'book-stack': [{ part: 'book-stack', finish: 'matte' }],
  'plant-label': [{ part: 'plant-label', finish: 'matte' }],
  'lily-pad': [{ part: 'lily-pad', finish: 'matte' }],
  // The walls' gear part, laid flat at the prop's size.
  gear: [{ part: 'gear', finish: 'metal', color: '#b08a48', size: [6, 0.6, 6], y: 0.3 }],
};

/** Every part of the garden model the kit asks for, by name (for the file's own test). */
export function gardenPartNames(): string[] {
  const props = Object.values(MODELLED_PROPS).flatMap(
    (parts) => parts?.map(({ part }) => part) ?? [],
  );
  const walls: WallPart[] = ['brick', 'plank', 'clump', 'bark', 'book', 'slate', 'gear'];
  return [...new Set([...Object.values(MODELLED_SHAPES), ...props, ...walls])];
}

const dummy = new Object3D();
dummy.rotation.order = 'YXZ';
const tint = new Color();

/** One shape in one finish: every piece of it in the field, as a single instanced mesh. */
function KitBatch({ batch, model }: { batch: Batch; model: ModelParts | null }) {
  const mesh = useRef<InstancedMesh>(null);
  const part = model?.[batch.model ?? MODELLED_SHAPES[batch.shape] ?? ''];
  const built = useMemo(() => (part ? null : GEOMETRIES[batch.shape]()), [part, batch.shape]);
  const geometry = part ?? built ?? GEOMETRIES[batch.shape]();
  const surface = useMemo(() => {
    const made = material(batch.finish);
    // A modelled part carries its shading (or, for a whole prop, its colours) per vertex.
    if (part && made instanceof MeshStandardMaterial) made.vertexColors = true;
    return made;
  }, [batch.finish, part]);
  useLayoutEffect(() => {
    const node = mesh.current;
    if (!node) return;
    batch.pieces.forEach((piece, i) => {
      dummy.position.set(piece.x, piece.y, piece.z);
      // Turned about the vertical last, so a piece's own tilt stays relative to its wall or prop.
      dummy.rotation.set(piece.rx ?? 0, piece.ry ?? 0, piece.rz ?? 0);
      dummy.scale.set(piece.sx, piece.sy, piece.sz);
      dummy.updateMatrix();
      node.setMatrixAt(i, dummy.matrix);
      node.setColorAt(i, tint.set(piece.color));
    });
    node.instanceMatrix.needsUpdate = true;
    if (node.instanceColor) node.instanceColor.needsUpdate = true;
    node.computeBoundingSphere();
  }, [batch]);
  useLayoutEffect(
    () => () => {
      // A model's parts are shared by every field; only shapes made here are freed.
      built?.dispose();
      surface.dispose();
    },
    [built, surface],
  );
  const solid = batch.finish !== 'glass' && batch.finish !== 'glow';
  // The giant border stands outside the field; its shadows would fall across play as dark wedges.
  const casts = solid && batch.finish !== 'sway';
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, surface, batch.pieces.length]}
      castShadow={casts}
      receiveShadow={solid}
    />
  );
}

/**
 * Every piece of a field's kit walls and props, grouped by shape and finish. With the garden
 * model loaded, props it has whole (a potted plant, a watering can, a trowel...) are one piece
 * each per part, drawn by those parts.
 */
export function kitBatches(
  level: LevelDefinition,
  density = 1,
  model: ModelParts | null = null,
): Batch[] {
  const pieces: Piece[] = [...borderPieces(level, density), ...waterPieces(level, density)];
  const whole = new Map<string, Batch>();
  for (const wall of level.obstacles) {
    const look = wallLook(level, wall);
    if (KIT_LOOKS.includes(look)) pieces.push(...wallPieces(wall, look));
  }
  for (const prop of level.props ?? []) {
    const parts = MODELLED_PROPS[prop.kind];
    if (parts && model && parts.every(({ part }) => model[part])) {
      const scale = prop.scale ?? 1;
      // Light stays the kit's own (a candle's flame): the models carry no glow.
      pieces.push(...propPieces(prop).filter((piece) => piece.finish === 'glow'));
      for (const { part, finish, color = '#ffffff', size = [1, 1, 1], y = 0 } of parts) {
        const key = `${part}|${finish}`;
        let batch = whole.get(key);
        if (!batch) {
          batch = { shape: 'pot', finish, pieces: [], model: part };
          whole.set(key, batch);
        }
        batch.pieces.push({
          shape: 'pot',
          color,
          x: prop.x,
          y: y * scale,
          z: prop.z,
          sx: size[0] * scale,
          sy: size[1] * scale,
          sz: size[2] * scale,
          ry: prop.turn ?? 0,
        });
      }
    } else pieces.push(...propPieces(prop));
  }
  // Glass floors over drops: the dark below, then a pane with a brass frame.
  for (const pane of level.glassFloors ?? []) {
    pieces.push(
      {
        shape: 'box',
        color: '#0a0f1a',
        x: pane.x,
        y: 0.012,
        z: pane.z,
        sx: pane.w,
        sy: 0.02,
        sz: pane.d,
      },
      {
        shape: 'box',
        color: '#bfe8ff',
        finish: 'glass',
        x: pane.x,
        y: 0.05,
        z: pane.z,
        sx: pane.w,
        sy: 0.04,
        sz: pane.d,
      },
    );
  }
  const batches = new Map<string, Batch>();
  for (const piece of pieces) {
    if (piece.hiddenBy && model?.[piece.hiddenBy]) continue;
    const finish = piece.finish ?? 'matte';
    // A piece with a modelled part is drawn by it once the model is in; until then, by its shape.
    const part = piece.part && model?.[piece.part] ? piece.part : undefined;
    const key = `${piece.shape}|${finish}|${part ?? ''}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { shape: piece.shape, finish, pieces: [], model: part };
      batches.set(key, batch);
    }
    batch.pieces.push(piece);
  }
  return [...batches.values(), ...whole.values()];
}

/**
 * The miniature-world kit in a field: walls drawn as giant everyday objects and the props that
 * dress the field (see kit.ts and docs-design/ART_DIRECTION.md).
 */
export function KitMeshes({ level, density = 1 }: { level: LevelDefinition; density?: number }) {
  // The modelled pots (art/scripts/game_parts.py) from medium graphics up.
  const lowGraphics = useGameStore((state) => state.settings.graphics === 'low');
  const model = useModelParts('garden-props', !lowGraphics);
  const batches = useMemo(() => kitBatches(level, density, model), [level, density, model]);
  useFrame(({ clock }) => {
    windTime.value = clock.elapsedTime;
  });
  return (
    <group>
      {batches.map((batch) => (
        <KitBatch
          key={`${batch.shape}|${batch.finish}|${batch.model ?? ''}|${model ? 'm' : 'b'}`}
          batch={batch}
          model={model}
        />
      ))}
    </group>
  );
}
