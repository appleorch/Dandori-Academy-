import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Mesh } from 'three';
import type { InputController } from '../commands/input';
import type { Point } from '../navigation/NavGrid';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';

interface RingProps {
  sim: Simulation;
  spot: () => Point | null;
  color: string;
}

/** One pulsing ring on the ground where a Warden is walking to by themself. */
function Ring({ sim, spot, color }: RingProps) {
  const mesh = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const ring = mesh.current;
    if (!ring) return;
    const at = spot();
    ring.visible = at !== null;
    if (!at) return;
    ring.position.set(at.x, heightAt(sim.level, at.x, at.z) + 0.08, at.z);
    ring.scale.setScalar(1 + Math.sin(clock.elapsedTime * 5) * 0.12);
  });
  return (
    <mesh ref={mesh} rotation-x={-Math.PI / 2} visible={false}>
      <ringGeometry args={[0.7, 1.1, 32]} />
      <meshBasicMaterial color={color} transparent opacity={0.85} depthWrite={false} />
    </mesh>
  );
}

/**
 * Rings where the Wardens are walking to by themselves, sent there from the map: gold for the
 * one in play, blue for the other.
 */
export function WalkMarkers({ sim, input }: { sim: Simulation; input: InputController }) {
  return (
    <>
      <Ring sim={sim} spot={() => input.walkTo} color="#ffe08a" />
      <Ring sim={sim} spot={() => sim.otherGoal} color="#9fd4ff" />
    </>
  );
}
