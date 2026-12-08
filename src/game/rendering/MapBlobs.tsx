import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import { Color, Object3D, type Group, type InstancedMesh } from 'three';
import { isSeen } from '../campaign/fog';
import { useGameStore } from '../core/gameStore';
import { ENEMY_SPECS, type EnemyKind } from '../enemies/enemyKinds';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import { PALETTE_SETS } from './palette';

/** Sproutlings this close together on the map draw as one blob. */
export const BLOB_CELL = 6;
const MAX_BLOBS = 160;
const MAX_BEASTS = 64;
/** Not beasts: gates and mounds are drawn as they are, and a mimic keeps its secret. */
const NOT_BEASTS = new Set<EnemyKind>(['gate', 'mound', 'mimic']);

/** One blob: where a crowd stands, how many, and the kind most of them are. */
export interface Blob {
  x: number;
  z: number;
  count: number;
  kind: SproutKind;
}

/** Gathers the Sproutlings on the field into crowds, one per map cell they stand in. */
export function gatherBlobs(
  workers: Iterable<{ x: number; z: number; kind: SproutKind }>,
  cell = BLOB_CELL,
): Blob[] {
  const cells = new Map<
    string,
    { x: number; z: number; count: number; kinds: Map<SproutKind, number> }
  >();
  for (const worker of workers) {
    const key = `${Math.floor(worker.x / cell)}:${Math.floor(worker.z / cell)}`;
    const crowd = cells.get(key) ?? { x: 0, z: 0, count: 0, kinds: new Map() };
    crowd.x += worker.x;
    crowd.z += worker.z;
    crowd.count++;
    crowd.kinds.set(worker.kind, (crowd.kinds.get(worker.kind) ?? 0) + 1);
    cells.set(key, crowd);
  }
  return [...cells.values()].map((crowd) => {
    let kind: SproutKind = SPROUT_KINDS[0];
    let most = 0;
    for (const [k, n] of crowd.kinds) {
      if (n > most) {
        most = n;
        kind = k;
      }
    }
    return { x: crowd.x / crowd.count, z: crowd.z / crowd.count, count: crowd.count, kind };
  });
}

/** Shows its children only at play zoom: the map draws blobs instead, cheaper on a phone. */
export function HiddenOnMap({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (group.current) group.current.visible = !useGameStore.getState().mapView;
  });
  return <group ref={group}>{children}</group>;
}

/**
 * Readable at every zoom (L14): on the map, the Sproutlings are drawn as blobs in their kind's
 * colour, one per crowd, bigger the more there are, and every beast as a red disc (a boss's
 * bigger), only where the Warden has seen. Sized to the camera's height so they never shrink
 * to specks.
 */
export function MapBlobs({ sim }: { sim: Simulation }) {
  const group = useRef<Group>(null);
  const crowds = useRef<InstancedMesh>(null);
  const beasts = useRef<InstancedMesh>(null);
  const hearts = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const colour = useMemo(() => new Color(), []);
  const frame = useRef(0);

  useFrame(({ camera }) => {
    const store = useGameStore.getState();
    const shown = store.mapView;
    if (group.current) group.current.visible = shown;
    if (!shown || !crowds.current || !beasts.current || !hearts.current) return;
    // A few times a second is plenty at the map zoom.
    if (frame.current++ % 6 !== 0) return;
    const kinds = PALETTE_SETS[store.settings.palette].kinds;
    const unit = Math.max(1, camera.position.y * 0.006);
    const workers: { x: number; z: number; kind: SproutKind }[] = [];
    for (const [entity, worker] of sim.workers.entries()) {
      const at = sim.transforms.require(entity);
      workers.push({ x: at.x, z: at.z, kind: worker.kind });
    }
    const blobs = gatherBlobs(workers).slice(0, MAX_BLOBS);
    blobs.forEach((blob, i) => {
      dummy.position.set(blob.x, heightAt(sim.level, blob.x, blob.z) + 0.3, blob.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.setScalar(unit * (1 + Math.sqrt(blob.count) * 0.45));
      dummy.updateMatrix();
      crowds.current?.setMatrixAt(i, dummy.matrix);
      crowds.current?.setColorAt(i, colour.set(kinds[blob.kind].body));
    });
    crowds.current.count = blobs.length;
    crowds.current.instanceMatrix.needsUpdate = true;
    if (crowds.current.instanceColor) crowds.current.instanceColor.needsUpdate = true;

    let n = 0;
    for (const [entity, enemy] of sim.enemies.entries()) {
      if (n >= MAX_BEASTS || enemy.hp <= 0 || NOT_BEASTS.has(enemy.kind)) continue;
      const at = sim.transforms.require(entity);
      if (sim.explored && !isSeen(sim.explored, sim.level, at.x, at.z)) continue;
      dummy.position.set(at.x, heightAt(sim.level, at.x, at.z) + 0.35, at.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.setScalar(unit * (ENEMY_SPECS[enemy.kind].boss ? 3.2 : 1.8));
      dummy.updateMatrix();
      beasts.current.setMatrixAt(n, dummy.matrix);
      hearts.current.setMatrixAt(n++, dummy.matrix);
    }
    beasts.current.count = n;
    hearts.current.count = n;
    beasts.current.instanceMatrix.needsUpdate = true;
    hearts.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={group} visible={false}>
      <instancedMesh ref={crowds} args={[undefined, undefined, MAX_BLOBS]} renderOrder={55}>
        <circleGeometry args={[1, 20]} />
        <meshBasicMaterial transparent opacity={0.92} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      {/* A beast: a dark heart in a red ring, never mistaken for a crowd of Emberlings. */}
      <instancedMesh ref={hearts} args={[undefined, undefined, MAX_BEASTS]} renderOrder={56}>
        <circleGeometry args={[0.6, 20]} />
        <meshBasicMaterial
          color="#1c1410"
          transparent
          opacity={0.9}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh ref={beasts} args={[undefined, undefined, MAX_BEASTS]} renderOrder={57}>
        <ringGeometry args={[0.6, 1, 20]} />
        <meshBasicMaterial
          color="#e0503a"
          transparent
          opacity={0.95}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
