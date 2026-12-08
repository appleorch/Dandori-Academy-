import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { DoubleSide, type Group, type Mesh } from 'three';
import type { SunsetFate } from '../campaign/campaign';
import { useGameStore } from '../core/gameStore';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';

/** Each fate's colour: home safe, kept anyway (Relaxed, or Ashwick's lantern), left out. */
export const FATE_COLOURS: Record<SunsetFate, string> = {
  safe: '#7fe0b0',
  spared: '#f0c060',
  lantern: '#f0c060',
  left: '#e0503a',
};

/** Between one ring popping up and the next, in seconds: nearest the Kiln first. */
const STAGGER = 0.04;

/**
 * The story's sunset in the field (K3): a ring under every Sproutling still out, popping up
 * one after another from the Kiln outwards, mint for the safe and red for those left to the
 * night.
 */
export function SunsetMarks({ sim }: { sim: Simulation }) {
  const sunset = useGameStore((state) => state.sunset);
  const fates = useMemo(() => {
    if (!sunset) return [];
    const { kiln } = sim.level;
    return sunset.fates
      .map(([entity, fate]) => {
        const at = sim.transforms.get(entity);
        return at ? { entity, fate, x: at.x, z: at.z } : null;
      })
      .filter((mark): mark is NonNullable<typeof mark> => mark !== null)
      .sort(
        (a, b) => Math.hypot(a.x - kiln.x, a.z - kiln.z) - Math.hypot(b.x - kiln.x, b.z - kiln.z),
      );
  }, [sunset, sim]);
  const group = useRef<Group>(null);
  const began = useRef<number | null>(null);

  useFrame(({ clock }) => {
    if (!group.current) return;
    if (fates.length === 0) {
      began.current = null;
      return;
    }
    began.current ??= clock.elapsedTime;
    const age = clock.elapsedTime - began.current;
    group.current.children.forEach((child, i) => {
      const t = Math.min(1, Math.max(0, (age - i * STAGGER) / 0.25));
      // A little overshoot as each ring lands.
      child.scale.setScalar(t * (1 + 0.25 * Math.sin(t * Math.PI)));
    });
  });

  if (fates.length === 0) return null;
  return (
    <group ref={group}>
      {fates.map(({ entity, fate, x, z }) => (
        <mesh
          key={entity}
          position={[x, heightAt(sim.level, x, z) + 0.08, z]}
          rotation-x={-Math.PI / 2}
          scale={0}
          ref={(mesh: Mesh | null) => {
            if (mesh) mesh.renderOrder = 3;
          }}
        >
          <ringGeometry args={[0.45, 0.62, 24]} />
          <meshBasicMaterial
            color={FATE_COLOURS[fate]}
            transparent
            opacity={0.9}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
