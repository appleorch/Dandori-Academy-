import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { useGameStore } from '../core/gameStore';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';

/** The Story's day from which the moth is about (zero-based: the third). */
export const MOTH_DAY = 2;
/** Catches it takes before it leads the way down. */
const CATCHES = 3;
/** How near the Warden must come to catch it. */
const REACH = 1.6;

/**
 * A secret of the Story: a very small pale moth flitting about the field, from the third day.
 * Walk the Warden into it and it darts off to somewhere else; the third time, it leads down to
 * Lantern Hollow (the day waits). It is art and a secret only: no rule knows it is there.
 */
export function HollowMoth({ sim }: { sim: Simulation }) {
  const day = useGameStore((state) => state.save.campaign.day);
  const openHollow = useGameStore((state) => state.openHollow);
  const group = useRef<Group>(null);
  const caught = useRef(0);
  // Three resting places, far from the Kiln, picked from the field itself.
  const spots = useMemo(() => {
    const { kiln, width, depth } = sim.level;
    const offsets = [
      [0.32, -0.3],
      [-0.28, 0.34],
      [0.38, 0.36],
    ];
    return offsets.map(([fx, fz]) =>
      sim.nav.nearestWalkable(kiln.x + width * fx, kiln.z + depth * fz),
    );
  }, [sim]);
  useFrame(({ clock }) => {
    const moth = group.current;
    if (!moth) return;
    const spot = spots[caught.current % spots.length];
    const t = clock.elapsedTime;
    const x = spot.x + Math.sin(t * 1.3) * 1.2;
    const z = spot.z + Math.cos(t * 0.9) * 1.2;
    moth.position.set(x, heightAt(sim.level, x, z) + 1.1 + Math.sin(t * 7) * 0.12, z);
    moth.rotation.y = t * 1.3;
    // Wings beating.
    const wing = Math.sin(t * 28) * 0.7;
    moth.children[0].rotation.z = wing;
    moth.children[1].rotation.z = -wing;
    const { x: wx, z: wz } = sim.captainTransform;
    if (Math.hypot(wx - x, wz - z) < REACH) {
      caught.current++;
      if (caught.current >= CATCHES) {
        caught.current = 0;
        openHollow();
      }
    }
  });
  if (!sim.story || day < MOTH_DAY) return null;
  return (
    <group ref={group} scale={0.22}>
      <mesh position={[-0.5, 0, 0]}>
        <circleGeometry args={[0.55, 10]} />
        <meshBasicMaterial color="#f3e7c6" side={2} transparent opacity={0.85} />
      </mesh>
      <mesh position={[0.5, 0, 0]}>
        <circleGeometry args={[0.55, 10]} />
        <meshBasicMaterial color="#f3e7c6" side={2} transparent opacity={0.85} />
      </mesh>
    </group>
  );
}
