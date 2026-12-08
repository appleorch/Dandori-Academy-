import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Object3D, type InstancedMesh } from 'three';
import { THROW } from '../core/config';
import { useGameStore } from '../core/gameStore';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';
import { isLob } from '../throwing/throwSystem';
import type { MeshBasicMaterial } from 'three';

const FLAT_DOT = '#fff6dc';
const LOB_DOT = '#ffa21a';
/** A lob's dots are bigger as well as golder, to read at a glance. */
const LOB_SIZE = 1.35;

const DOTS = 12;
const dummy = new Object3D();

/**
 * Dotted preview of the arc a thrown worker will follow to the cursor. It shows while there is
 * someone to throw and the whistle is not blowing, or always if the player asked for that.
 */
export function AimArc({ sim }: { sim: Simulation }) {
  const mesh = useRef<InstancedMesh>(null);
  const always = useGameStore((state) => state.settings.alwaysShowArc);
  const paint = useRef<MeshBasicMaterial>(null);
  const check = useRef({ x: Infinity, z: Infinity, fx: Infinity, fz: Infinity, lob: false });

  useFrame(({ clock }) => {
    const node = mesh.current;
    if (!node) return;
    node.visible = always || (sim.squadSize > 0 && sim.captainState.whistleRadius === 0);
    if (!node.visible) return;
    const from = sim.captainTransform;
    const slide = (clock.elapsedTime * 1.5) % 1;
    const low = heightAt(sim.level, from.x, from.z);
    const high = heightAt(sim.level, sim.cursor.x, sim.cursor.z);
    // A lob (L3) shows as a tall golden arc, a flat throw as a low pale one. Asked again only
    // once the aim or the Warden has moved.
    const seen = check.current;
    if (
      Math.abs(seen.x - sim.cursor.x) + Math.abs(seen.z - sim.cursor.z) > 0.2 ||
      Math.abs(seen.fx - from.x) + Math.abs(seen.fz - from.z) > 0.2
    ) {
      seen.x = sim.cursor.x;
      seen.z = sim.cursor.z;
      seen.fx = from.x;
      seen.fz = from.z;
      seen.lob = isLob(sim, from.x, from.z, sim.cursor.x, sim.cursor.z);
      paint.current?.color.set(seen.lob ? LOB_DOT : FLAT_DOT);
    }
    const rise = seen.lob ? THROW.arcHeight : THROW.flatArc;
    for (let i = 0; i < DOTS; i++) {
      const u = (i + slide) / DOTS;
      dummy.position.set(
        from.x + (sim.cursor.x - from.x) * u,
        0.6 + low + (high - low) * u + 4 * rise * u * (1 - u),
        from.z + (sim.cursor.z - from.z) * u,
      );
      dummy.scale.setScalar((0.5 + 0.5 * Math.sin(u * Math.PI)) * (seen.lob ? LOB_SIZE : 1));
      dummy.updateMatrix();
      node.setMatrixAt(i, dummy.matrix);
    }
    node.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, DOTS]} frustumCulled={false}>
      <sphereGeometry args={[0.11, 8, 6]} />
      <meshBasicMaterial
        ref={paint}
        color={FLAT_DOT}
        transparent
        opacity={0.65}
        depthWrite={false}
      />
    </instancedMesh>
  );
}
