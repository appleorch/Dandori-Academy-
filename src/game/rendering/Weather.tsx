import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  LineBasicMaterial,
  CanvasTexture,
  DoubleSide,
  MeshBasicMaterial,
  ShaderMaterial,
  type Group,
} from 'three';
import { Rng } from '../core/rng';
import type { Simulation } from '../simulation/Simulation';

/**
 * Weather that belongs to a setting, on top of the drifting motes every setting has (see
 * Atmosphere.tsx): low banks of mist creeping over the marsh and at dusk, and shafts of light
 * slanting through the glasshouse roof of the Terrarium.
 */

/** A soft round puff, painted once. */
function puffTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  const gradient = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
  gradient.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

/** How many banks of mist, per thousand square units of field. */
const MIST_PER_AREA = 2.5;

/** Low banks of mist that creep across the field and wrap round at its edges. */
function Mist({ sim, color, opacity }: { sim: Simulation; color: string; opacity: number }) {
  const group = useRef<Group>(null);
  const { width, depth, seed } = sim.level;
  const banks = useMemo(() => {
    const rng = new Rng(seed * 71 + 9);
    const count = Math.max(4, Math.round(((width * depth) / 1000) * MIST_PER_AREA));
    return Array.from({ length: count }, () => ({
      x: rng.range(-width / 2, width / 2),
      z: rng.range(-depth / 2, depth / 2),
      y: rng.range(0.35, 1.4),
      size: rng.range(9, 20),
      speed: rng.range(0.25, 0.6),
      turn: rng.range(0, Math.PI),
    }));
  }, [width, depth, seed]);
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        map: puffTexture(),
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      }),
    [color, opacity],
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    node.children.forEach((child, i) => {
      const bank = banks[i];
      bank.x += bank.speed * delta;
      if (bank.x > width / 2 + 10) bank.x = -width / 2 - 10;
      child.position.set(bank.x, bank.y, bank.z);
    });
  });
  return (
    <group ref={group}>
      {banks.map((bank, i) => (
        <mesh
          key={i}
          material={material}
          position={[bank.x, bank.y, bank.z]}
          rotation={[-Math.PI / 2, 0, bank.turn]}
          renderOrder={2}
        >
          <planeGeometry args={[bank.size, bank.size * 0.6]} />
        </mesh>
      ))}
    </group>
  );
}

/** Shafts of light through the glasshouse roof, slanting with the sun, near wherever the Warden is. */
function LightShafts({ sim }: { sim: Simulation }) {
  const group = useRef<Group>(null);
  const shafts = useMemo(() => {
    const rng = new Rng(sim.level.seed * 41 + 2);
    return Array.from({ length: 6 }, () => ({
      dx: rng.range(-22, 22),
      dz: rng.range(-16, 16),
      radius: rng.range(1.6, 3.2),
      phase: rng.range(0, Math.PI * 2),
    }));
  }, [sim.level.seed]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: { strength: { value: 0.1 } },
        vertexShader: `varying float vHeight;
          varying float vFacing;
          void main() {
            vHeight = uv.y;
            // How squarely this side of the shaft faces the camera: the edges fade to nothing.
            vFacing = abs( normalize( normalMatrix * normal ).z );
            gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
          }`,
        fragmentShader: `uniform float strength;
          varying float vHeight;
          varying float vFacing;
          void main() {
            // Brightest high up where it comes through the glass, fading to nothing at the floor,
            // and soft at the sides, so it reads as light and not as a tube.
            float alpha = strength * smoothstep( 0.15, 0.85, vHeight ) * vFacing * vFacing;
            gl_FragColor = vec4( 1.0, 0.95, 0.8, alpha );
          }`,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock }) => {
    const node = group.current;
    if (!node) return;
    const { x, z } = sim.captainTransform;
    node.position.set(x, 0, z);
    material.uniforms.strength.value = 0.1 + Math.sin(clock.elapsedTime * 0.3) * 0.02;
  });
  return (
    <group ref={group}>
      {shafts.map((shaft, i) => (
        <mesh
          key={i}
          material={material}
          position={[shaft.dx + 6, 14, shaft.dz]}
          rotation={[0.18, 0, -0.42]}
          renderOrder={3}
        >
          <cylinderGeometry args={[shaft.radius * 0.7, shaft.radius, 30, 16, 1, true]} />
        </mesh>
      ))}
    </group>
  );
}

/** The weather a setting has, if any, on top of its motes. */
/** How many streaks of rain (or gusts of wind) fall round the Warden at once. */
const STREAKS = 700;
const STREAK_BOX = 46;

/**
 * Rain falling round the Warden (or, in wind, streaks of air and leaf blown across): thin lines
 * in a box that follows the Warden, each wrapping round when it leaves it.
 */
function Streaks({ sim, kind }: { sim: Simulation; kind: 'rain' | 'wind' }) {
  const rain = kind === 'rain';
  const geometry = useMemo(() => {
    const rng = new Rng(sim.level.seed * 13 + (rain ? 1 : 2));
    const drops = Array.from({ length: STREAKS }, () => [
      rng.range(-STREAK_BOX / 2, STREAK_BOX / 2),
      rng.range(0, 16),
      rng.range(-STREAK_BOX / 2, STREAK_BOX / 2),
    ]);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(STREAKS * 6), 3));
    geo.userData.drops = drops;
    return geo;
  }, [sim.level.seed, rain]);
  const material = useMemo(
    () =>
      new LineBasicMaterial({
        color: rain ? '#cfe0f0' : '#f2ead0',
        transparent: true,
        opacity: rain ? 0.45 : 0.3,
        depthWrite: false,
      }),
    [rain],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame((_, delta) => {
    const drops = geometry.userData.drops as number[][];
    const pos = geometry.getAttribute('position') as BufferAttribute;
    const { x: cx, z: cz } = sim.captainTransform;
    const step = Math.min(delta, 0.05);
    // Rain falls steeply with a little drift; wind blows nearly flat, east to west.
    const vx = rain ? -3 : -22;
    const vy = rain ? -26 : -1.5;
    const len = rain ? 0.05 : 0.06;
    const wrap = (v: number, c: number) =>
      c + ((((v - c + STREAK_BOX / 2) % STREAK_BOX) + STREAK_BOX) % STREAK_BOX) - STREAK_BOX / 2;
    drops.forEach((d, i) => {
      d[0] = wrap(d[0] + vx * step, cx);
      d[2] = wrap(d[2], cz);
      d[1] += vy * step;
      if (d[1] < 0) d[1] += 16;
      pos.setXYZ(i * 2, d[0], d[1], d[2]);
      pos.setXYZ(i * 2 + 1, d[0] - vx * len, d[1] - vy * len, d[2]);
    });
    pos.needsUpdate = true;
  });
  return <lineSegments geometry={geometry} material={material} frustumCulled={false} />;
}

export function Weather({ sim }: { sim: Simulation }) {
  // The day's weather (story days) comes first; the setting's own look below it.
  switch (sim.level.weather) {
    case 'rain':
      return (
        <>
          <Streaks sim={sim} kind="rain" />
          <Mist sim={sim} color="#c8d4dc" opacity={0.06} />
        </>
      );
    case 'wind':
      return <Streaks sim={sim} kind="wind" />;
    case 'mist':
      return <Mist sim={sim} color="#eef2f0" opacity={0.12} />;
    case 'frost':
      return <Mist sim={sim} color="#e8f2ff" opacity={0.06} />;
    default:
      break;
  }
  switch (sim.level.theme) {
    case 'marsh':
      return <Mist sim={sim} color="#e6f0ea" opacity={0.07} />;
    case 'dusk':
      return <Mist sim={sim} color="#d8d0f0" opacity={0.05} />;
    case 'terrarium':
      return <LightShafts sim={sim} />;
    default:
      return null;
  }
}
