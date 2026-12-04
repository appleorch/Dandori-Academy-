import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { hubZoom, zoomBy } from '../../game/hub/hubZoom';
import type { MutableRefObject } from 'react';
import { ACESFilmicToneMapping } from 'three';
import { HubWorld, type HubWorldProps } from '../../game/hub/HubWorld';
import { Interior } from '../../game/hub/Interior';
import type { Room, Station } from '../../game/hub/rooms';
import { useGameStore } from '../../game/core/gameStore';
import type { GraphicsLevel } from '../../game/core/settings';
import { AdaptiveResolution } from '../../game/rendering/perf';

/**
 * Resolution ranges (device pixels per CSS pixel) by graphics level, moved within by how fast
 * frames come; phones and tablets get lower ones, their dense screens hiding the difference.
 */
const DESKTOP_DPR: Record<GraphicsLevel, [number, number]> = {
  low: [1, 1],
  medium: [1, 1.5],
  high: [1, 1.75],
};
const TOUCH_DPR: Record<GraphicsLevel, [number, number]> = {
  low: [0.85, 1],
  medium: [0.85, 1.25],
  high: [0.85, 1.5],
};
const touchScreen = (): boolean => {
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
};

/**
 * Zoom by gesture: two fingers pinched in or out on a phone, the wheel or a trackpad pinch on a
 * desktop. Taps made while pinching neither walk nor pick (see `hubZoom.pinching`).
 */
function ZoomGestures() {
  const { gl } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const touches = new Map<number, { x: number; y: number }>();
    let spread = 0;
    const gap = () => {
      const [a, b] = [...touches.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        hubZoom.pinching = true;
        spread = gap();
      }
    };
    const move = (e: PointerEvent) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size < 2 || spread <= 0) return;
      const now = gap();
      if (now > 0) zoomBy(spread / now);
      spread = now;
    };
    const up = (e: PointerEvent) => {
      touches.delete(e.pointerId);
      if (touches.size < 2) spread = 0;
      // The pinch ends with the last finger, so the one left behind does not walk.
      if (touches.size === 0) hubZoom.pinching = false;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012)));
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
  }, [gl]);
  return null;
}

/** Runs the screen's own step every frame, inside the canvas. */
function Loop({ onFrame }: { onFrame: (dt: number) => void }) {
  useFrame((_, delta) => onFrame(Math.min(0.25, delta)));
  return null;
}

/** The home base's 3D view: the grounds, and the room of whatever building the Warden is in. */
export default function HubCanvas({
  paused,
  inside,
  onFrame,
  ...world
}: HubWorldProps & {
  paused: boolean;
  /** The room the Warden is in, if any: where it stands in it, what is in reach, and floor taps. */
  inside: {
    room: Room;
    local: MutableRefObject<{ x: number; z: number }>;
    near: Station | null;
    onFloor: (x: number, z: number) => void;
  } | null;
  onFrame: (dt: number) => void;
}) {
  const graphics = useGameStore((state) => state.settings.graphics);
  const touch = touchScreen();
  const [min, max] = (touch ? TOUCH_DPR : DESKTOP_DPR)[graphics];
  // No shadows on low graphics; the plain filter on phones, the softest on desktops.
  const shadows = graphics === 'low' ? false : touch ? 'percentage' : 'soft';
  return (
    <Canvas
      key={graphics}
      className="hub-canvas"
      onCreated={({ gl }) => {
        // In development, the renderer for measuring: __hubGl.info.render.calls.
        if (import.meta.env.DEV) (window as unknown as { __hubGl?: unknown }).__hubGl = gl;
      }}
      shadows={shadows}
      dpr={max}
      frameloop={paused ? 'never' : 'always'}
      gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
      camera={{
        fov: 42,
        near: 0.5,
        far: 400,
        position: [world.warden.current.x, 30, world.warden.current.z + 30],
      }}
    >
      <Loop onFrame={onFrame} />
      <ZoomGestures />
      <AdaptiveResolution min={min} max={max} />
      <HubWorld {...world} />
      {inside && <Interior state={world.state} {...inside} />}
    </Canvas>
  );
}
