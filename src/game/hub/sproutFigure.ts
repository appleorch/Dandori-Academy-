import { useMemo } from 'react';
import { Color, Euler, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGameStore } from '../core/gameStore';
import { useModelParts, type ModelParts } from '../rendering/models/modelParts';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import { KIND_TINT } from './BuildingMesh';

/**
 * A Sproutling standing, from the field's modelled parts (art/scripts/game_parts.py), posed as
 * the printable figure is (art/scripts/stl.py's sproutling_kind) and baked into one mesh with its
 * colours, so a crowd of them costs one draw each.
 */
export function sproutFigure(parts: ModelParts, tint: string): BufferGeometry | null {
  const pieces: BufferGeometry[] = [];
  const m = new Matrix4();
  const e = new Euler();
  const colour = new Color();
  const put = (
    name: string,
    hex: string,
    x: number,
    y: number,
    z: number,
    rot = [0, 0, 0],
    at?: Matrix4,
  ) => {
    const source = parts[name];
    if (!source) return;
    const piece = source.clone();
    m.compose(
      new Vector3(x, y, z),
      new Quaternion().setFromEuler(e.set(rot[0], rot[1], rot[2])),
      new Vector3(1, 1, 1),
    );
    if (at) m.premultiply(at);
    piece.applyMatrix4(m);
    colour.set(hex);
    const shade = piece.getAttribute('color');
    for (let i = 0; i < shade.count; i++)
      shade.setXYZ(i, shade.getX(i) * colour.r, shade.getY(i) * colour.g, shade.getZ(i) * colour.b);
    pieces.push(piece);
  };
  put('body', tint, 0, 0, 0);
  for (const sign of [-1, 1]) {
    put('leg', '#6e1d12', sign * 0.1, 0.13, 0);
    put('foot', '#4a140c', sign * 0.1, 0.01, 0.05);
    put('arm', tint, sign * 0.24, 0.36, 0.02, [0.2, 0, sign * 0.35]);
    put('eye', '#fffaf0', sign * 0.09, 0.46, 0.22);
    put('pupil', '#ffffff', sign * 0.09, 0.46, 0.275);
    const stalk = new Matrix4().makeTranslation(0, 0.73, 0);
    put('leaf', '#7ad36a', sign * 0.012, 0.09, 0, [0, sign < 0 ? Math.PI - 0.4 : 0.4, 0.45], stalk);
  }
  put('stalk', '#3a6a2a', 0, 0.73, 0);
  const merged = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return merged;
}

const SPROUT_PARTS = ['body', 'leg', 'foot', 'arm', 'eye', 'pupil', 'stalk', 'leaf'];

/**
 * One baked figure per kind, on high graphics as in the field; null otherwise (and while the
 * parts load), when plain shapes stand in.
 */
export function useSproutFigures(): Map<SproutKind, BufferGeometry> | null {
  const highGraphics = useGameStore((store) => store.settings.graphics === 'high');
  const loaded = useModelParts('sproutling-parts', highGraphics);
  return useMemo(() => {
    if (!loaded || !SPROUT_PARTS.every((name) => loaded[name])) return null;
    const out = new Map<SproutKind, BufferGeometry>();
    for (const kind of SPROUT_KINDS) {
      const figure = sproutFigure(loaded, KIND_TINT[kind]);
      if (figure) out.set(kind, figure);
    }
    return out;
  }, [loaded]);
}
