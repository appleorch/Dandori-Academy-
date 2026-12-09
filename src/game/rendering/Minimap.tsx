import { CASTAWAYS } from '../story/castaways';
import { CAUSE_ICONS } from '../workers/causes';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Vector3 } from 'three';
import { ENEMY_SPECS } from '../enemies/enemyKinds';
import type { Box } from '../navigation/NavGrid';
import { twinStyle } from '../world/twins';
import type { Simulation } from '../simulation/Simulation';
import type { GateSpawn } from '../world/levelTypes';
import { waysDown } from '../world/level';
import { inDanger } from './danger';
import { FOG_CELL, fogSize } from '../campaign/fog';

const MAP_WIDTH = 190;
const REDRAW_FRAMES = 4;

/** How long a loss stays marked on the map: three seconds of play. */
const LOSS_TICKS = 180;
/** Idle Sproutlings this close together share one off-screen marker. */
const IDLE_CELL = 16;
const probe = new Vector3();

function makeCanvas(className: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

/**
 * A minimap of the whole field in the corner, and red arrows at the screen edge
 * pointing to any Emberling in danger that the camera cannot see. Both are plain
 * canvases laid over the game, drawn from the simulation each frame.
 */
export function Minimap({
  sim,
  rival,
  mapHeld,
}: {
  sim: Simulation;
  rival?: string;
  /** Whether the full-map key is held. */
  mapHeld?: () => boolean;
}) {
  const heldMap = useRef(false);
  useFrame(() => {
    heldMap.current = mapHeld?.() ?? false;
  });
  const gl = useThree((state) => state.gl);
  const { width, depth } = sim.level;
  const scale = MAP_WIDTH / width;
  const height = Math.round(depth * scale);
  const { map, arrows } = useMemo(
    () => ({
      map: makeCanvas(rival ? 'minimap rival-map' : 'minimap'),
      arrows: makeCanvas('threat-arrows'),
    }),
    [rival],
  );

  useEffect(() => {
    const host = gl.domElement.closest('.game') ?? document.body;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    map.width = MAP_WIDTH * ratio;
    map.height = height * ratio;
    map.style.width = `${MAP_WIDTH}px`;
    map.style.height = `${height}px`;
    map.getContext('2d')?.scale(ratio, ratio);
    // The rival's map is a window on their field: no danger arrows for their Sproutlings.
    if (rival) host.append(map);
    else host.append(map, arrows);
    return () => {
      map.remove();
      arrows.remove();
    };
  }, [gl, map, arrows, height, rival]);

  useFrame(({ camera, clock, size }) => {
    // Held, the map key opens the full map: the same drawing, laid over the middle of the screen.
    const big = !rival && heldMap.current;
    if (map.classList.contains('big') !== big) map.classList.toggle('big', big);
    const time = clock.elapsedTime;
    const frame = Math.round(time * 60);
    if (rival) {
      if (frame % REDRAW_FRAMES === 0) drawMap(camera.position.x, camera.position.z);
      return;
    }

    // Edge arrows for threatened workers off screen.
    if (arrows.width !== size.width || arrows.height !== size.height) {
      arrows.width = size.width;
      arrows.height = size.height;
    }
    const pen = arrows.getContext('2d');
    if (pen) {
      pen.clearRect(0, 0, size.width, size.height);
      const pulse = 0.55 + Math.abs(Math.sin(time * 8)) * 0.45;
      for (const [entity, worker] of sim.workers.entries()) {
        if (worker.state === 'thrown' || worker.state === 'attacking') continue;
        const at = sim.transforms.require(entity);
        if (!inDanger(sim, at.x, at.z)) continue;
        probe.set(at.x, 0.4, at.z).project(camera);
        if (Math.abs(probe.x) <= 0.95 && Math.abs(probe.y) <= 0.95 && probe.z < 1) continue;
        const angle = Math.atan2(-probe.y, probe.x);
        const edge = 0.9 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
        const sx = size.width / 2 + Math.cos(angle) * edge * (size.width / 2);
        const sy = size.height / 2 + Math.sin(angle) * edge * (size.height / 2);
        pen.save();
        pen.translate(sx, sy);
        pen.rotate(angle);
        pen.fillStyle = `rgba(255, 70, 50, ${pulse})`;
        pen.strokeStyle = '#1c1410';
        pen.lineWidth = 3;
        pen.beginPath();
        pen.moveTo(18, 0);
        pen.lineTo(-10, -13);
        pen.lineTo(-10, 13);
        pen.closePath();
        pen.stroke();
        pen.fill();
        pen.restore();
      }
    }

    // Idle Sproutlings off screen, gathered by where they stand: a ringed count at the edge.
    if (pen) {
      const groups = new Map<string, { x: number; z: number; count: number }>();
      for (const [entity, worker] of sim.workers.entries()) {
        if (worker.state !== 'idle') continue;
        const at = sim.transforms.require(entity);
        const key = `${Math.floor(at.x / IDLE_CELL)},${Math.floor(at.z / IDLE_CELL)}`;
        const group = groups.get(key);
        if (group) {
          group.x += at.x;
          group.z += at.z;
          group.count++;
        } else groups.set(key, { x: at.x, z: at.z, count: 1 });
      }
      pen.font = '700 13px system-ui, sans-serif';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      for (const group of groups.values()) {
        probe.set(group.x / group.count, 0.4, group.z / group.count).project(camera);
        const behind = probe.z > 1;
        if (!behind && Math.abs(probe.x) <= 0.95 && Math.abs(probe.y) <= 0.95) continue;
        const px = behind ? -probe.x : probe.x;
        const py = behind ? -probe.y : probe.y;
        const angle = Math.atan2(-py, px);
        const edge = 0.86 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
        const sx = Math.min(
          size.width - 30,
          Math.max(30, size.width / 2 + Math.cos(angle) * edge * (size.width / 2)),
        );
        const sy = Math.min(
          size.height - 110,
          Math.max(70, size.height / 2 + Math.sin(angle) * edge * (size.height / 2)),
        );
        pen.fillStyle = 'rgba(28, 20, 16, 0.85)';
        pen.strokeStyle = '#d9a79c';
        pen.lineWidth = 2;
        pen.beginPath();
        pen.arc(sx, sy, 13, 0, Math.PI * 2);
        pen.fill();
        pen.stroke();
        pen.fillStyle = '#fff6dc';
        pen.fillText(String(group.count), sx, sy + 1);
      }
      pen.textAlign = 'start';
      pen.textBaseline = 'alphabetic';
    }

    // Compass markers: home, and the nearest relic nobody has lifted yet, when off screen.
    if (pen) {
      const captain = sim.captainTransform;
      const marker = (x: number, z: number, color: string, label: string): void => {
        probe.set(x, 0.5, z).project(camera);
        const behind = probe.z > 1;
        if (!behind && Math.abs(probe.x) <= 0.92 && Math.abs(probe.y) <= 0.92) return;
        const px = behind ? -probe.x : probe.x;
        const py = behind ? -probe.y : probe.y;
        const angle = Math.atan2(-py, px);
        const edge = 0.84 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
        // Kept clear of the HUD along the top and bottom, and of the minimap in the corner.
        const sx = Math.min(
          size.width - 34,
          Math.max(34, size.width / 2 + Math.cos(angle) * edge * (size.width / 2)),
        );
        let sy = Math.min(
          size.height - 96,
          Math.max(116, size.height / 2 + Math.sin(angle) * edge * (size.height / 2)),
        );
        if (sx > size.width - 220 && sy < 260) sy = 260;
        const metres = Math.round(Math.hypot(x - captain.x, z - captain.z));
        pen.save();
        pen.translate(sx, sy);
        pen.fillStyle = 'rgba(28, 20, 16, 0.78)';
        pen.strokeStyle = color;
        pen.lineWidth = 2;
        pen.beginPath();
        pen.arc(0, 0, 15, 0, Math.PI * 2);
        pen.fill();
        pen.stroke();
        pen.rotate(angle);
        pen.fillStyle = color;
        pen.beginPath();
        pen.moveTo(24, 0);
        pen.lineTo(16, -6);
        pen.lineTo(16, 6);
        pen.closePath();
        pen.fill();
        pen.rotate(-angle);
        pen.font = '700 13px system-ui, sans-serif';
        pen.textAlign = 'center';
        pen.textBaseline = 'middle';
        pen.fillText(label, 0, 1);
        pen.font = '600 10px system-ui, sans-serif';
        pen.fillStyle = '#fff6dc';
        pen.fillText(`${metres}m`, 0, 25);
        pen.restore();
      };
      marker(sim.level.kiln.x, sim.level.kiln.z, '#ffb347', '\u2302');
      let nearest: { x: number; z: number } | null = null;
      let best = Infinity;
      for (const [entity, haul] of sim.carryables.entries()) {
        if (haul.kind !== 'treasure' || haul.carriers.length > 0) continue;
        const at = sim.transforms.require(entity);
        const dist = Math.hypot(at.x - captain.x, at.z - captain.z);
        if (dist < best) {
          best = dist;
          nearest = at;
        }
      }
      if (nearest) marker(nearest.x, nearest.z, '#ffd257', '\u25c6');
    }

    // The minimap itself, redrawn a few times a second.
    if (frame % REDRAW_FRAMES === 0) drawMap(camera.position.x, camera.position.z);
  });

  const drawMap = (cameraX: number, cameraZ: number): void => {
    const ink = map.getContext('2d');
    if (!ink) return;
    const toX = (x: number): number => (x + width / 2) * scale;
    const toY = (z: number): number => (z + depth / 2) * scale;
    const box = (b: Box, color: string): void => {
      ink.fillStyle = color;
      ink.fillRect(toX(b.x - b.w / 2), toY(b.z - b.d / 2), b.w * scale, b.d * scale);
    };
    const dot = (x: number, z: number, radius: number, color: string): void => {
      ink.fillStyle = color;
      ink.beginPath();
      ink.arc(toX(x), toY(z), radius, 0, Math.PI * 2);
      ink.fill();
    };
    ink.clearRect(0, 0, MAP_WIDTH, height);
    const cave = sim.level.theme === 'cave';
    ink.fillStyle = cave ? 'rgba(70, 74, 96, 0.9)' : 'rgba(40, 70, 40, 0.85)';
    ink.fillRect(0, 0, MAP_WIDTH, height);
    const wet = cave ? '#08080e' : '#3d86b0';
    for (const plateau of sim.level.plateaus ?? []) box(plateau, 'rgba(150, 190, 110, 0.75)');
    for (const ramp of sim.level.ramps ?? []) box(ramp, '#c8bca0');
    for (const wall of sim.level.obstacles) box(wall, cave ? '#1c1e2a' : '#8a8f98');
    for (const ledge of sim.level.ledges ?? []) box(ledge, '#ffe08a');
    for (const water of sim.level.water ?? []) box(water, wet);
    for (const site of sim.bridges) box(site.box, site.built ? '#8a6a46' : wet);
    for (const beacon of sim.beacons)
      dot(beacon.x, beacon.z, 3, beacon.lit ? '#ffc06a' : '#6aa8ff');
    for (const [, enemy] of sim.enemies.entries()) {
      if (enemy.shape) {
        const style = (enemy.shape as GateSpawn).style;
        // A hidden wall looks like any other wall on the map, too.
        box(
          enemy.shape,
          style === 'crystal' ? '#7acaff' : style === 'hidden' ? '#8a8f98' : '#4a5a22',
        );
      }
    }
    for (const way of waysDown(sim.level)) dot(way.x, way.z, 3, '#6a8aff');
    const { kiln } = sim.level;
    dot(kiln.x, kiln.z, 4, '#ffb347');
    // Escort's guest (J1a), in their coat's colour.
    if (sim.guest && !sim.guest.arrived)
      dot(sim.guest.x, sim.guest.z, 4, CASTAWAYS[sim.guest.who].colour);
    for (const [entity, carryable] of sim.carryables.entries()) {
      const at = sim.transforms.require(entity);
      // Twin halves show in their pair's colour, so the two can be found on the map.
      const color = carryable.twin
        ? twinStyle(sim.level, carryable.twin).colour
        : carryable.kind === 'treasure'
          ? '#ffd257'
          : carryable.kind === 'log'
            ? '#c9a46a'
            : '#ff8a3d';
      dot(at.x, at.z, carryable.kind === 'treasure' ? 2.5 : 1.8, color);
    }
    for (const [entity, enemy] of sim.enemies.entries()) {
      if (enemy.shape || enemy.hp <= 0) continue;
      const at = sim.transforms.require(entity);
      const spec = ENEMY_SPECS[enemy.kind];
      dot(
        at.x,
        at.z,
        spec.boss ? 5 : spec.attack === 'none' ? 2 : 3,
        spec.attack === 'none' ? '#a08060' : '#e5533d',
      );
    }
    for (const [entity, worker] of sim.workers.entries()) {
      const at = sim.transforms.require(entity);
      const danger = inDanger(sim, at.x, at.z);
      dot(at.x, at.z, 1.1, danger ? '#ffffff' : worker.state === 'idle' ? '#d9a79c' : '#ff6a4a');
    }
    // Losses of the last few seconds, by what took them (J6): where the trouble is.
    ink.font = '9px sans-serif';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    for (const lost of sim.fallen) {
      if (sim.tick - lost.tick > LOSS_TICKS) continue;
      ink.fillText(CAUSE_ICONS[lost.cause], toX(lost.x), toY(lost.z));
    }
    const captain = sim.captainTransform;
    dot(captain.x, captain.z, 3.2, '#7fe3ff');
    // The part of the field the camera is looking at.
    ink.strokeStyle = 'rgba(255, 246, 220, 0.6)';
    ink.lineWidth = 1;
    if (!rival) {
      ink.strokeRect(toX(cameraX) - 26, toY(cameraZ - 16) - 14, 52, 28);
    } else {
      ink.fillStyle = 'rgba(255, 246, 220, 0.9)';
      ink.font = '600 11px system-ui, sans-serif';
      ink.fillText(rival, 6, height - 6);
    }
    // Story: ground the Warden has not seen yet stays dark.
    const seen = sim.explored;
    if (seen) {
      const { cols, rows } = fogSize(sim.level);
      ink.fillStyle = 'rgba(16, 12, 10, 0.88)';
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          if (seen[row * cols + col]) continue;
          ink.fillRect(
            col * FOG_CELL * scale,
            row * FOG_CELL * scale,
            FOG_CELL * scale + 0.5,
            FOG_CELL * scale + 0.5,
          );
        }
      }
    }
  };

  return null;
}
