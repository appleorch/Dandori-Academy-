import { SPLIT_AT, wardensApart } from './SplitScreen';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { InputController } from '../commands/input';
import { useGameStore } from '../core/gameStore';
import type { Feedback } from '../rendering/feedback';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';
import { mapRange, playMax } from './zoomLadder';

interface CameraRigProps {
  sim: Simulation;
  input: InputController;
  fx: Feedback;
}

/** How far the view leans toward where the Warden is aiming, as a share of the aim distance. */
const LOOK_AHEAD = 0.28;
/** How much closer a full camera punch brings the view, as a share of the zoom. */
const PUNCH = 0.12;
/** Co-op: the zoom needed per unit between the Wardens to keep both in view, and its limit. */
const COOP_FRAME = 0.95;
const COOP_MAX_ZOOM = 70;
/** Seconds the camera moves quickly after a jump to the map or back, so it reads as a jump. */
const JUMP_TIME = 0.45;
/** Map panning with the movement controls, in field widths of view per second. */
const MAP_PAN_SPEED = 0.9;
/** Half the camera's field of view, up and down (see GameCanvas). */
const HALF_FOV = (42 / 2) * (Math.PI / 180);

/**
 * The zoom at which the map view shows the whole field on a screen of this shape. The camera sits
 * 0.85 × zoom up and 0.6 × zoom back, so it sees about 0.98 × zoom of ground from top to bottom
 * and 0.8 × zoom × aspect across.
 */
export function mapFit(width: number, depth: number, aspect: number): number {
  const across = 2 * Math.hypot(0.85, 0.6) * Math.tan(HALF_FOV);
  const along = across / Math.sin(Math.atan2(0.85, 0.6));
  return Math.max(depth / along, width / (across * Math.max(0.3, aspect))) * 1.05;
}

/** Middle of the idle Emberlings, or the Kiln when nobody is idle: where Tab looks. */
function idleSpot(sim: Simulation): { x: number; z: number } {
  let x = 0;
  let z = 0;
  let count = 0;
  for (const [entity, worker] of sim.workers.entries()) {
    if (worker.state !== 'idle') continue;
    const at = sim.transforms.require(entity);
    x += at.x;
    z += at.z;
    count++;
  }
  return count > 0 ? { x: x / count, z: z / count } : sim.level.kiln;
}

/**
 * Fixed-angle overhead camera that eases after the captain and leans a little toward
 * where it is aiming. The wheel changes the distance, big moments punch it in, hits
 * shake it, and holding Tab swings it over to the idle Emberlings. While the briefing
 * is up it circles high over the whole field, so the player sees the day's map first.
 */
export function CameraRig({ sim, input, fx }: CameraRigProps): null {
  const lean = useRef({ x: 0, z: 0 });
  const lift = useRef(0);
  // Mounted mid-day means the Warden just went down or came back up: cut, do not pan across.
  const cut = useRef(!useGameStore.getState().briefing);
  // The map view as it was last frame, and how long the jump to it or back still has to run.
  const wasMap = useRef(input.tactical);
  const jump = useRef(0);

  useFrame(({ camera, clock, size }, delta) => {
    const { level } = sim;
    // Photo mode has a camera of its own (PhotoCamera).
    if (useGameStore.getState().photo) return;
    if (useGameStore.getState().briefing) {
      const span = Math.max(level.width, level.depth);
      const angle = clock.elapsedTime * 0.08;
      const height = span * 0.75;
      const ease = 1 - Math.exp(-delta * 1.5);
      camera.position.x += (Math.sin(angle) * span * 0.18 - camera.position.x) * ease;
      camera.position.y += (height - camera.position.y) * ease;
      camera.position.z +=
        (height * 0.55 + Math.cos(angle) * span * 0.1 - camera.position.z) * ease;
      camera.lookAt(0, 0, 0);
      return;
    }

    // A story scene: the camera looks where the line says.
    const playing = useGameStore.getState().scene;
    const look = playing?.scene.lines[playing.line]?.camera;
    if (look && look !== 'warden') {
      const ease = 1 - Math.exp(-delta * 2);
      const spot = look === 'kiln' ? level.kiln : look === 'wide' ? { x: 0, z: 0 } : look;
      const span = Math.max(level.width, level.depth);
      const height = look === 'wide' ? span * 0.55 : 14;
      const ground = heightAt(level, spot.x, spot.z);
      camera.position.x += (spot.x - camera.position.x) * ease;
      camera.position.y += (ground + height - camera.position.y) * ease;
      camera.position.z += (spot.z + height * 0.7 - camera.position.z) * ease;
      camera.lookAt(spot.x, ground, spot.z);
      cut.current = false;
      return;
    }
    // A boss's intro: the camera swoops low over it.
    const intro = useGameStore.getState().bossIntro;
    if (intro) {
      const ease = 1 - Math.exp(-delta * 2.2);
      const swing = clock.elapsedTime * 0.35;
      const ground = heightAt(level, intro.x, intro.z);
      camera.position.x += (intro.x + Math.sin(swing) * 9 - camera.position.x) * ease;
      camera.position.y += (ground + 7 - camera.position.y) * ease;
      camera.position.z += (intro.z + 10 + Math.cos(swing) * 3 - camera.position.z) * ease;
      camera.lookAt(intro.x, ground + 1.5, intro.z);
      cut.current = false;
      return;
    }

    const captain = sim.captainTransform;
    const peek = input.peek;
    const tactical = input.tactical;
    // The tactical view looks down on the middle of the course, between it and the Warden.
    // Co-op frames both Wardens: the point between them, drawn back far enough to see both.
    const partner = sim.partnerWarden;
    // The map view has its own camera: panned by the movement controls or a drag, zoomed by
    // the wheel, a pinch or the zoom buttons, between close in and the whole field.
    // The fit is measured every frame (the screen can turn), and both zooms kept in range: play
    // zoom stops short of the map, so zooming out further is the way there.
    const fit = mapFit(level.width, level.depth, size.width / Math.max(1, size.height));
    input.fit = fit;
    input.zoom = Math.min(input.zoom, playMax(fit));
    if (tactical !== wasMap.current) {
      wasMap.current = tactical;
      jump.current = JUMP_TIME;
    }
    jump.current = Math.max(0, jump.current - delta);
    let mapZoom = 0;
    if (tactical) {
      const range = mapRange(fit);
      if (input.mapZoom <= 0) input.mapZoom = fit;
      input.mapZoom = Math.min(range.far, Math.max(range.near, input.mapZoom));
      mapZoom = input.mapZoom;
      const pan = (input.mapPan ??= { x: captain.x * 0.35, z: captain.z * 0.35 });
      const axis = input.panAxis();
      const view = mapZoom * 0.8;
      pan.x += axis.x * view * MAP_PAN_SPEED * delta;
      pan.z += axis.z * view * MAP_PAN_SPEED * delta;
      const drag = input.takeDrag();
      // Ground per screen pixel at this distance (a little more front to back, for the tilt).
      const perPixel = (mapZoom * 0.98) / Math.max(1, size.height);
      pan.x -= drag.x * perPixel;
      pan.z -= drag.y * perPixel * 1.2;
      pan.x = Math.max(-level.width / 2, Math.min(level.width / 2, pan.x));
      pan.z = Math.max(-level.depth / 2, Math.min(level.depth / 2, pan.z));
    }
    const target = tactical
      ? (input.mapPan ?? captain)
      : peek
        ? idleSpot(sim)
        : partner && wardensApart(sim) <= SPLIT_AT
          ? { x: (captain.x + partner.x) / 2, z: (captain.z + partner.z) / 2 }
          : captain;
    // Split (see SplitScreen), each half follows its own Warden; together, one view fits both.
    const apart = partner && wardensApart(sim) <= SPLIT_AT ? wardensApart(sim) : 0;
    // The lean is eased on its own, so a flick of the mouse does not jerk the view.
    const leanTo = peek || tactical || partner ? 0 : LOOK_AHEAD;
    const follow = 1 - Math.exp(-delta * 3);
    lean.current.x += ((sim.cursor.x - captain.x) * leanTo - lean.current.x) * follow;
    lean.current.z += ((sim.cursor.z - captain.z) * leanTo - lean.current.z) * follow;

    const rate = jump.current > 0 ? 9 : tactical ? 3 : 6;
    const ease = cut.current ? 1 : 1 - Math.exp(-delta * rate);
    cut.current = false;
    const framed = Math.min(COOP_MAX_ZOOM, Math.max(input.zoom, apart * COOP_FRAME));
    const zoom = (tactical ? mapZoom : framed) * (1 - fx.punch * PUNCH);
    // Drawn far out, the far plane goes with it so the field's far side is not cut off.
    const far = Math.max(320, zoom * 1.04 + Math.max(level.width, level.depth) * 1.2);
    if ('far' in camera && Math.abs(camera.far - far) > 20) {
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    const x = target.x + lean.current.x;
    const z = target.z + lean.current.z;
    // The view rises with the ground under it, so a terrace never fills the screen.
    lift.current += (heightAt(sim.level, target.x, target.z) - lift.current) * ease;
    camera.position.x += (x - camera.position.x) * ease;
    camera.position.y += (zoom * 0.85 + lift.current - camera.position.y) * ease;
    camera.position.z += (z + zoom * 0.6 - camera.position.z) * ease;
    camera.lookAt(camera.position.x, lift.current, camera.position.z - zoom * 0.6);
    // Shake is applied after aiming, so the view jolts without drifting.
    camera.position.x += Math.sin(clock.elapsedTime * 71) * fx.shake;
    camera.position.y += Math.sin(clock.elapsedTime * 93) * fx.shake * 0.6;
  });
  return null;
}
