import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { DoubleSide, Object3D, type InstancedMesh, type MeshBasicMaterial } from 'three';
import { gustBlowing, gustRising, type GustSpawn } from '../enemies/gustSystem';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';

/** Streaks per lane. */
const STREAKS = 40;
/** Each streak's length and breadth, in units. */
const STREAK = 2.6;
const BREADTH = 0.14;

/**
 * The wind over a gust lane (C6): a few pale ribbons drifting through it while the wind is
 * rising, and many bright ones racing downwind while it blows, so a burst is seen coming.
 */
function Lane({ sim, gust }: { sim: Simulation; gust: GustSpawn }) {
  const ribbons = useRef<InstancedMesh>(null);
  const length = Math.hypot(gust.dx, gust.dz) || 1;
  const ux = gust.dx / length;
  const uz = gust.dz / length;
  const seeds = useMemo(
    () =>
      Array.from({ length: STREAKS }, (_, i) => ({
        along: (i * 0.6180339) % 1,
        across: ((i * 0.7548776) % 1) - 0.5,
        height: 0.3 + ((i * 0.5698403) % 1) * 1.4,
        speed: 0.7 + ((i * 0.381966) % 1) * 0.6,
      })),
    [],
  );
  const dummy = useMemo(() => new Object3D(), []);
  // The lane's extent along the wind and across it.
  const span = Math.abs(ux) * gust.w + Math.abs(uz) * gust.d;
  const width = Math.abs(uz) * gust.w + Math.abs(ux) * gust.d;
  const heading = Math.atan2(ux, uz);
  useFrame(({ clock }) => {
    const mesh = ribbons.current;
    if (!mesh) return;
    const blowing = gustBlowing(gust, sim.elapsed);
    const rising = gustRising(gust, sim.elapsed);
    mesh.visible = blowing || rising;
    if (!mesh.visible) return;
    (mesh.material as MeshBasicMaterial).opacity = blowing ? 0.7 : 0.25;
    const pace = blowing ? 14 : 4;
    const shown = blowing ? STREAKS : STREAKS / 4;
    const t = clock.elapsedTime;
    seeds.forEach((seed, i) => {
      const along = (((seed.along + (t * pace * seed.speed) / span) % 1) - 0.5) * span;
      const across = seed.across * width;
      const x = gust.x + ux * along - uz * across;
      const z = gust.z + uz * along + ux * across;
      dummy.position.set(x, heightAt(sim.level, x, z) + seed.height, z);
      dummy.rotation.set(-Math.PI / 2, 0, heading, 'YXZ');
      dummy.scale.setScalar(i < shown ? 1 : 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={ribbons}
      args={[undefined, undefined, STREAKS]}
      frustumCulled={false}
      visible={false}
    >
      <planeGeometry args={[BREADTH, STREAK]} />
      <meshBasicMaterial
        color="#ffffff"
        transparent
        opacity={0.6}
        depthWrite={false}
        side={DoubleSide}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
/** Every gust lane on the field. */
export function GustLanes({ sim }: { sim: Simulation }) {
  const gusts = sim.level.gusts ?? [];
  return (
    <>
      {gusts.map((gust, i) => (
        <Lane key={i} sim={sim} gust={gust} />
      ))}
    </>
  );
}
