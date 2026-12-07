import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import type { Simulation } from '../simulation/Simulation';
import { CASTAWAYS } from '../story/castaways';
import { heightAt } from '../world/heightMap';
import { PersonFigure } from './PersonFigure';

/**
 * People held by a boss (I8), out on the field: each waves for help beside the beast that holds
 * them, with a cage of sticks about them until it is beaten, and is gone once found.
 */
export function FieldCastaways({ sim }: { sim: Simulation }) {
  if (sim.castaways.length === 0) return null;
  return (
    <>
      {sim.castaways.map((who, i) => (
        <Castaway key={who.id} sim={sim} index={i} />
      ))}
    </>
  );
}

function Castaway({ sim, index }: { sim: Simulation; index: number }) {
  const group = useRef<Group>(null);
  const cage = useRef<Group>(null);
  const beacon = useRef<Group>(null);
  const who = sim.castaways[index];
  const spec = CASTAWAYS[who.id];
  useFrame(({ clock }) => {
    const node = group.current;
    if (!node) return;
    node.visible = !who.found;
    node.position.set(who.x, heightAt(sim.level, who.x, who.z), who.z);
    node.rotation.y = Math.sin(clock.elapsedTime * 0.7 + index) * 0.5;
    if (beacon.current) beacon.current.position.y = 2 + Math.sin(clock.elapsedTime * 3) * 0.15;
    if (cage.current) {
      const held =
        who.boss !== null &&
        [...sim.enemies.entries()].some(([, e]) => e.spawn === who.boss && e.hp > 0);
      cage.current.visible = held;
    }
  });
  return (
    <group ref={group}>
      <PersonFigure colour={spec.colour} hat={spec.hat} waving />
      {/* A call for help over their head, seen from afar. */}
      <group ref={beacon} position={[0, 2, 0]}>
        <mesh position={[0, 0.18, 0]}>
          <capsuleGeometry args={[0.09, 0.28, 4, 8]} />
          <meshBasicMaterial color="#bfe6ff" toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.22, 0]}>
          <sphereGeometry args={[0.1, 10, 8]} />
          <meshBasicMaterial color="#bfe6ff" toneMapped={false} />
        </mesh>
      </group>
      <group ref={cage}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.sin(a) * 0.75, 0.8, Math.cos(a) * 0.75]}>
              <cylinderGeometry args={[0.04, 0.05, 1.6, 5]} />
              <meshStandardMaterial color="#5a3a22" roughness={1} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
