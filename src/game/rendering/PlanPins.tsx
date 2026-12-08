import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, LinearFilter, SRGBColorSpace, type Group } from 'three';
import { MAX_PLAN } from '../commands/plan';
import { useGameStore } from '../core/gameStore';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';

const SIZE = 128;
/** The plan's colour: the mint of the guide, which also points the way. */
const MINT = '#7fe0b0';

/** A numbered badge, drawn once for each number. */
function numberBadge(n: number): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = 'rgba(28, 20, 16, 0.8)';
    context.beginPath();
    context.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 6, 0, Math.PI * 2);
    context.fill();
    context.lineWidth = 9;
    context.strokeStyle = MINT;
    context.stroke();
    context.font = 'bold 76px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = MINT;
    context.fillText(String(n), SIZE / 2, SIZE / 2 + 4);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/**
 * The day's plan in the field (L5): a faint mint ring and post at each pin, with its number
 * over it, facing the camera and growing with the zoom so it reads from the map as well.
 */
export function PlanPins({ sim, onField }: { sim: Simulation; onField: boolean }) {
  const plan = useGameStore((state) => state.dayPlan);
  const textures = useMemo(
    () => Array.from({ length: MAX_PLAN }, (_, i) => numberBadge(i + 1)),
    [],
  );
  useEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures]);
  const badges = useRef<(Group | null)[]>([]);

  useFrame(({ camera, clock }) => {
    plan.forEach((pin, i) => {
      const badge = badges.current[i];
      if (!badge) return;
      const ground = heightAt(sim.level, pin.x, pin.z);
      const size = Math.max(0.9, (camera.position.y - ground) * 0.04);
      badge.position.set(
        pin.x,
        ground + 1.6 + size * 0.6 + Math.sin(clock.elapsedTime * 2 + i) * 0.08,
        pin.z,
      );
      badge.quaternion.copy(camera.quaternion);
      badge.scale.setScalar(size);
    });
  });

  if (!onField || plan.length === 0) return null;
  return (
    <group>
      {plan.map((pin, i) => {
        const ground = heightAt(sim.level, pin.x, pin.z);
        return (
          <group key={`${pin.x}:${pin.z}`}>
            <mesh position={[pin.x, ground + 0.07, pin.z]} rotation-x={-Math.PI / 2}>
              <ringGeometry args={[1.1, 1.35, 32]} />
              <meshBasicMaterial color={MINT} transparent opacity={0.45} depthWrite={false} />
            </mesh>
            <mesh position={[pin.x, ground + 0.8, pin.z]}>
              <cylinderGeometry args={[0.05, 0.05, 1.6, 6]} />
              <meshBasicMaterial color={MINT} transparent opacity={0.5} depthWrite={false} />
            </mesh>
            <group
              ref={(group) => {
                badges.current[i] = group;
              }}
            >
              {/* Over the map's cloud of unexplored ground (FogOfWar, 50): a plan may go there. */}
              <mesh renderOrder={60}>
                <planeGeometry args={[1, 1]} />
                <meshBasicMaterial
                  map={textures[i]}
                  transparent
                  depthWrite={false}
                  depthTest={false}
                  toneMapped={false}
                />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}
