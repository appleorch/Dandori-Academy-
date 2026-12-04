import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { CanvasTexture, DoubleSide, RepeatWrapping, type Group } from 'three';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';

/** How far back from the lip the stream that feeds a fall is drawn. */
const STREAM = 10;

/** Pale streaks on clear water, tiled down the falling sheet and scrolled to make it pour. */
function streaks(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(190, 228, 248, 0.8)';
    ctx.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 26; i++) {
      const x = (i * 37) % 64;
      const y = (i * 53) % 128;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + ((i * 7) % 5) * 0.12})`;
      ctx.fillRect(x, y, 2 + (i % 3), 18 + ((i * 11) % 30));
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** One waterfall: a sheet off the cliff's lip down to the pool, and foam churning where it lands. */
function Waterfall({
  sim,
  fall,
}: {
  sim: Simulation;
  fall: NonNullable<Simulation['level']['falls']>[number];
}) {
  const texture = useMemo(streaks, []);
  const stream = useMemo(streaks, []);
  const foam = useRef<Group>(null);
  const top = heightAt(sim.level, fall.x - fall.dx * 1.5, fall.z - fall.dz * 1.5);
  const landX = fall.x + fall.dx * 1.2;
  const landZ = fall.z + fall.dz * 1.2;
  const bottom = sim.surfaceAt(landX, landZ) ?? heightAt(sim.level, landX, landZ);
  const height = Math.max(0.5, top - bottom);
  texture.repeat.set(fall.w / 4, height / 3);
  stream.repeat.set(fall.w / 5, STREAM / 4);
  useFrame(({ clock }, dt) => {
    texture.offset.y += dt * 1.6;
    stream.offset.y -= dt * 0.8;
    foam.current?.children.forEach((puff, i) => {
      const t = clock.elapsedTime * 2 + i * 1.7;
      puff.position.y = 0.15 + Math.abs(Math.sin(t)) * 0.35;
      puff.scale.setScalar(0.7 + 0.3 * Math.sin(t * 1.3));
    });
  });
  const angle = Math.atan2(fall.dx, fall.dz);
  const puffs = Math.max(3, Math.round(fall.w * 1.2));
  return (
    <group position={[fall.x, 0, fall.z]} rotation={[0, angle, 0]}>
      {/* The sheet, leaning out as it falls, so it reads from the camera above. */}
      <mesh position={[0, bottom + height / 2, 0.15 + height * 0.18]} rotation={[-0.36, 0, 0]}>
        <planeGeometry args={[fall.w, height * 1.07]} />
        <meshStandardMaterial
          map={texture}
          transparent
          opacity={0.95}
          roughness={0.1}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* The stream across the top, running to the lip. */}
      <mesh position={[0, top + 0.06, -STREAM / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[fall.w * 0.8, STREAM]} />
        <meshStandardMaterial
          map={stream}
          transparent
          opacity={0.9}
          roughness={0.1}
          depthWrite={false}
        />
      </mesh>
      <group ref={foam} position={[0, bottom, 1.2]}>
        {Array.from({ length: puffs }, (_, i) => (
          <mesh key={i} position={[(i / (puffs - 1) - 0.5) * fall.w, 0.2, (i % 2) * 0.6]}>
            <sphereGeometry args={[0.55, 10, 8]} />
            <meshStandardMaterial color="#f4fbff" transparent opacity={0.75} roughness={0.6} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** The level's waterfalls (drawn only: the pool below is an ordinary lake). */
export function Waterfalls({ sim }: { sim: Simulation }) {
  return (
    <>
      {(sim.level.falls ?? []).map((fall, i) => (
        <Waterfall key={i} sim={sim} fall={fall} />
      ))}
    </>
  );
}
