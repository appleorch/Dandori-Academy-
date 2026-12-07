import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import type { PerspectiveCamera } from 'three';
import { DOOR_STEP } from './placement';
import { hubZoom } from './hubZoom';
import { buildPan } from './buildPan';

/** A press that moves this far is a drag, not a tap. */
const DRAG_START = 8;

/** Drags on the grounds pan the view; only mounted in build mode. */
export function BuildPan() {
  const { gl, camera, size } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    let press: { id: number; x: number; y: number; dragging: boolean } | null = null;
    // World units a screen pixel covers at the middle of the view, across and up the screen.
    const scale = (): { across: number; deep: number } => {
      const cam = camera as PerspectiveCamera;
      const dx = cam.position.x - buildPan.x;
      const dz = cam.position.z - buildPan.z;
      const flat = Math.hypot(dx, dz);
      const far = Math.hypot(flat, cam.position.y);
      const fov = ((cam.fov ?? 50) * Math.PI) / 180;
      const across = (2 * far * Math.tan(fov / 2)) / Math.max(1, size.height);
      // Up the screen runs along the ground at a slant: stretched by how low the camera looks.
      const sin = Math.max(0.3, cam.position.y / Math.max(1e-3, far));
      return { across, deep: across / sin };
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
    };
    const move = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      if (hubZoom.pinching) {
        press = null;
        buildPan.draggedAt = performance.now();
        return;
      }
      const dx = e.clientX - press.x;
      const dy = e.clientY - press.y;
      if (!press.dragging && Math.hypot(dx, dy) < DRAG_START) return;
      press.dragging = true;
      const { across, deep } = scale();
      buildPan.x -= dx * across;
      buildPan.z -= dy * deep;
      press.x = e.clientX;
      press.y = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      if (press.dragging) buildPan.draggedAt = performance.now();
      press = null;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [gl, camera, size]);
  return null;
}

/**
 * The pad under a building being carried: its footprint, green where it fits and red where it
 * won't, with an arrow at the door. Drawn in the building's own turned frame (door to +z).
 */
export function FitPad({ w, d, ok }: { w: number; d: number; ok: boolean }) {
  const colour = ok ? '#4fd06a' : '#ff5a4a';
  return (
    <group position={[0, 0.06, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w + 1, d + 1]} />
        <meshBasicMaterial color={colour} transparent opacity={0.38} depthWrite={false} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, -Math.PI / 2]}
        position={[0, 0.01, d / 2 + DOOR_STEP / 2 + 0.2]}
      >
        <circleGeometry args={[0.7, 3]} />
        <meshBasicMaterial color={colour} transparent opacity={0.85} depthWrite={false} />
      </mesh>
    </group>
  );
}
