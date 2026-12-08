import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, LinearFilter, Object3D, SRGBColorSpace, type InstancedMesh } from 'three';
import { WORKER } from '../core/config';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';
import { IdleClock } from './idleClock';

const SIZE = 128;

/** A "?" on a round dark badge, drawn once. */
function badge(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = 'rgba(28, 20, 16, 0.85)';
    context.beginPath();
    context.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 6, 0, Math.PI * 2);
    context.fill();
    context.lineWidth = 8;
    context.strokeStyle = '#fff6dc';
    context.stroke();
    context.font = 'bold 84px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#fff6dc';
    context.fillText('?', SIZE / 2, SIZE / 2 + 4);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/**
 * Idle you can see (L2): a small "?" over every Sproutling left idle, facing the camera and
 * growing as the camera rises, so they can still be picked out from the map zoom.
 */
export function IdleMarks({ sim }: { sim: Simulation }) {
  const mesh = useRef<InstancedMesh>(null);
  const texture = useMemo(badge, []);
  useEffect(() => () => texture.dispose(), [texture]);
  const clock = useMemo(() => new IdleClock(), []);
  const dummy = useMemo(() => new Object3D(), []);

  useFrame(({ camera }) => {
    const marks = mesh.current;
    if (!marks) return;
    const idle = clock.settled(sim);
    const count = Math.min(idle.length, WORKER.maxOnField);
    for (let i = 0; i < count; i++) {
      const at = sim.transforms.require(idle[i]);
      const ground = heightAt(sim.level, at.x, at.z);
      // Readable at every zoom: a fixed share of the camera's height over the ground.
      const size = Math.max(0.42, (camera.position.y - ground) * 0.032);
      dummy.position.set(at.x, ground + 0.75 + size * 0.6, at.z);
      dummy.quaternion.copy(camera.quaternion);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      marks.setMatrixAt(i, dummy.matrix);
    }
    marks.count = count;
    marks.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, WORKER.maxOnField]} renderOrder={60}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        depthTest={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
