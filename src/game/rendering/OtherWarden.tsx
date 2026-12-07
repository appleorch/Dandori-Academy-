import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import type { Simulation } from '../simulation/Simulation';
import { CaptainMesh, type WardenSource } from './CaptainMesh';
import type { WardenIndex } from '../captain/wardens';

/**
 * The Warden not in play, standing (or walking by themself) where they were left: drawn as
 * themself (I8), the first in the player's outfit, Fern in her own, whichever is aside.
 */
export function OtherWarden({ sim, aside }: { sim: Simulation; aside: WardenIndex }) {
  const group = useRef<Group>(null);
  const last = useRef({ x: 0, z: 0, facing: 0 });
  // The other Warden as a Warden to draw: where they are, read fresh every frame.
  const source = useMemo<WardenSource>(() => {
    const at = last.current;
    return {
      level: sim.level,
      captainState: { invuln: 0 },
      captainTransform: {
        get x() {
          return sim.otherWarden?.x ?? at.x;
        },
        get z() {
          return sim.otherWarden?.z ?? at.z;
        },
        get facing() {
          return at.facing;
        },
      } as WardenSource['captainTransform'],
    };
  }, [sim]);
  useFrame(() => {
    const node = group.current;
    if (!node) return;
    const at = sim.otherWarden;
    node.visible = at !== null;
    if (!at) return;
    // Face the way they walk; standing, keep the last way they faced.
    const l = last.current;
    const dx = at.x - l.x;
    const dz = at.z - l.z;
    if (Math.hypot(dx, dz) > 0.01) l.facing = Math.atan2(dx, dz);
    l.x = at.x;
    l.z = at.z;
  });
  return (
    <group ref={group} visible={false}>
      <CaptainMesh key={aside} sim={source} who={aside} />
    </group>
  );
}
