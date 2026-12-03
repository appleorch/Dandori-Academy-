import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Vector3, type Mesh } from 'three';

/**
 * Live performance figures for the F3 overlay: frame rate and frame time, what the last frame
 * drew, and how long the simulation's steps took. Smoothed, so the numbers can be read.
 */
export const perf = {
  fps: 0,
  frameMs: 0,
  drawCalls: 0,
  triangles: 0,
  /** Milliseconds spent stepping the simulation in the last frame, smoothed. */
  simMs: 0,
  steps: 0,
};

/** How quickly the smoothed figures follow the raw ones. */
const EASE = 0.1;

const ease = (from: number, to: number): number => from + (to - from) * EASE;

/** Records a frame's simulation work. Called by the game loop. */
export function recordSteps(ms: number, steps: number): void {
  perf.simMs = ease(perf.simMs, ms);
  perf.steps = steps;
}

/**
 * Inside the canvas: totals what each whole frame drew (every pass of the post-processing
 * included, which three.js would otherwise count one render at a time) and the frame time.
 */
export function PerfProbe(): null {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    // Development builds only: lets browser checks look through the scene.
    if (import.meta.env.DEV) (window as unknown as { __scene?: unknown }).__scene = scene;
  }, [scene]);
  useEffect(() => {
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
    };
  }, [gl]);
  // Runs first in each frame: what was counted since the last reset is the previous frame.
  useFrame((_, delta) => {
    perf.drawCalls = gl.info.render.calls;
    perf.triangles = gl.info.render.triangles;
    gl.info.reset();
    const ms = delta * 1000;
    perf.frameMs = ease(perf.frameMs || ms, ms);
    perf.fps = perf.frameMs > 0 ? 1000 / perf.frameMs : 0;
  }, -2);
  return null;
}

/** Parts smaller than this (world units, bounding radius) cast no shadow: eyes, teeth, trims. */
const SHADOW_MIN_RADIUS = 0.35;
/** Frames between looks for newly arrived meshes. */
const SHADOW_SCAN_FRAMES = 30;
const scale = new Vector3();

/**
 * Keeps the shadow pass to what shows in a shadow from the camera's height: every few frames,
 * meshes that arrived since the last look and are too small to cast a visible shadow stop
 * casting one. Each saves a draw call in the shadow pass.
 */
export function ShadowBudget(): null {
  const scene = useThree((state) => state.scene);
  const frame = useRef(0);
  useFrame(() => {
    if (frame.current++ % SHADOW_SCAN_FRAMES !== 0) return;
    scene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh || !mesh.castShadow || mesh.userData.shadowChecked) return;
      mesh.userData.shadowChecked = true;
      // Instanced meshes stand for many objects at once; they keep their shadows.
      if ((mesh as { isInstancedMesh?: boolean }).isInstancedMesh) return;
      const geometry = mesh.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      mesh.getWorldScale(scale);
      const radius =
        (geometry.boundingSphere?.radius ?? Infinity) * Math.max(scale.x, scale.y, scale.z);
      if (radius < SHADOW_MIN_RADIUS) mesh.castShadow = false;
    });
  });
  return null;
}

/** Frame time over which the picture's resolution steps down (about 45 fps), and under which
 * it may step back up (about 57 fps). */
const SLOW_FRAME_MS = 22;
const FAST_FRAME_MS = 17.5;
/** Seconds of frames averaged before each decision. */
const WINDOW_S = 1;
/** Fast windows in a row needed before stepping back up, so it does not flicker. */
const FAST_WINDOWS = 4;
const STEP_DOWN = 0.15;
const STEP_UP = 0.1;

/**
 * The next resolution (device pixel ratio) for an average frame time: down a step when slow, up
 * a step after several fast windows, within [min, max]. Pure, for the tests.
 */
export function nextDpr(
  dpr: number,
  averageMs: number,
  fastStreak: number,
  min: number,
  max: number,
): { dpr: number; fastStreak: number } {
  if (averageMs > SLOW_FRAME_MS && dpr > min) {
    return { dpr: Math.max(min, Math.round((dpr - STEP_DOWN) * 100) / 100), fastStreak: 0 };
  }
  if (averageMs < FAST_FRAME_MS) {
    const streak = fastStreak + 1;
    if (streak >= FAST_WINDOWS && dpr < max) {
      return { dpr: Math.min(max, Math.round((dpr + STEP_UP) * 100) / 100), fastStreak: 0 };
    }
    return { dpr, fastStreak: streak };
  }
  return { dpr, fastStreak: 0 };
}

/**
 * Dynamic resolution: while a day runs, the picture is drawn at fewer pixels when frames come
 * slowly and at more when there is time to spare, between `min` and `max` times the CSS pixel
 * size. Most of a frame's cost on a phone is filling pixels, so this is what keeps a day smooth
 * on a slow device without dropping a graphics level's look.
 */
export function AdaptiveResolution({ min, max }: { min: number; max: number }): null {
  const setDpr = useThree((state) => state.setDpr);
  const state = useRef({ dpr: max, fastStreak: 0, time: 0, frames: 0, skip: 30 });
  useEffect(() => {
    state.current.dpr = Math.min(max, Math.max(min, window.devicePixelRatio || 1));
    setDpr(state.current.dpr);
  }, [min, max, setDpr]);
  useFrame((_, delta) => {
    const s = state.current;
    // Leave out the first frames after a change, and long hitches (a tab switch, a load).
    if (s.skip > 0) {
      s.skip--;
      return;
    }
    if (delta > 0.25) return;
    s.time += delta;
    s.frames++;
    if (s.time < WINDOW_S) return;
    const next = nextDpr(s.dpr, (s.time / s.frames) * 1000, s.fastStreak, min, max);
    s.time = 0;
    s.frames = 0;
    s.fastStreak = next.fastStreak;
    if (next.dpr !== s.dpr) {
      s.dpr = next.dpr;
      s.skip = 20;
      setDpr(next.dpr);
    }
  });
  return null;
}

/** Seconds after the field appears during which its shaders are warmed, and how often. */
const WARM_FOR_S = 12;
const WARM_EVERY_S = 2;

/**
 * Compiles the field's shaders ahead of time. A material is otherwise compiled the first frame
 * it is drawn, which on a phone can take long enough to show as a hitch: the Kiln coming into
 * view, a model arriving and replacing its stand-in shape. For the first seconds of a day (the
 * camera's swoop and the briefing) every visible material is compiled in the background, where
 * the browser can, so play starts with them ready.
 */
export function ShaderWarmup(): null {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const clock = useRef({ time: 0, next: 0, busy: false });
  useFrame((_, delta) => {
    const c = clock.current;
    c.time += delta;
    if (c.time > WARM_FOR_S || c.busy || c.time < c.next) return;
    c.next = c.time + WARM_EVERY_S;
    c.busy = true;
    gl.compileAsync(scene, camera)
      .catch(() => undefined)
      .finally(() => {
        c.busy = false;
      });
  });
  return null;
}
