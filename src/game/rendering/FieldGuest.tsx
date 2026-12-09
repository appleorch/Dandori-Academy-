import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import type { Simulation } from '../simulation/Simulation';
import { CASTAWAYS } from '../story/castaways';
import { heightAt } from '../world/heightMap';
import { PersonFigure } from './PersonFigure';

/**
 * Escort's guest (J1a): the person seen along the route, walking, studying at a stop, or crouched
 * from a beast, with a ring of hearts over them that flashes when they are hurt.
 */
export function FieldGuest({ sim }: { sim: Simulation }) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  const hearts = useRef<Group>(null);
  const guest = sim.guest;
  useFrame(({ clock }) => {
    const node = group.current;
    if (!node || !guest) return;
    node.position.set(guest.x, heightAt(sim.level, guest.x, guest.z), guest.z);
    node.rotation.y = guest.facing;
    const t = clock.elapsedTime;
    if (body.current) {
      const cower = guest.held === 'beast';
      const study = guest.held === 'studying';
      body.current.scale.y = cower ? 0.7 : 1;
      body.current.rotation.x = study ? 0.35 + Math.sin(t * 2) * 0.05 : 0;
      body.current.position.y = guest.held === null ? Math.abs(Math.sin(t * 8)) * 0.05 : 0;
      // A hit flashes them.
      body.current.visible = guest.invuln <= 0 || Math.floor(t * 12) % 2 === 0;
    }
    if (hearts.current) {
      hearts.current.rotation.y = t * 1.5 - guest.facing;
      hearts.current.children.forEach((heart, i) => {
        heart.visible = i < guest.hp;
      });
    }
  });
  if (!guest) return null;
  const spec = CASTAWAYS[guest.who];
  return (
    <group ref={group}>
      <group ref={body}>
        <PersonFigure colour={spec.colour} hat={spec.hat} waving={false} />
      </group>
      <group ref={hearts} position={[0, 2.3, 0]}>
        {Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45]}>
              <sphereGeometry args={[0.09, 8, 6]} />
              <meshBasicMaterial color="#ff6a7a" toneMapped={false} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
