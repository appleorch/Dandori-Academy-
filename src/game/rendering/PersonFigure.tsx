import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

/**
 * Someone found in the world (I8): a small person in their own coat and hat, a head shorter than
 * a Warden. Waving, they wave one arm over their head; otherwise they stand and look about.
 */
export function PersonFigure({
  colour,
  hat,
  waving = false,
}: {
  colour: string;
  hat: string;
  waving?: boolean;
}) {
  const arm = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!arm.current) return;
    const t = clock.elapsedTime;
    arm.current.rotation.z = waving ? -2.4 + Math.sin(t * 7) * 0.5 : -0.2 + Math.sin(t) * 0.05;
  });
  return (
    <group>
      <mesh position={[0, 0.5, 0]} castShadow>
        <capsuleGeometry args={[0.24, 0.45, 4, 10]} />
        <meshStandardMaterial color={colour} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.02, 0]} castShadow>
        <sphereGeometry args={[0.2, 12, 10]} />
        <meshStandardMaterial color="#e8c0a0" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.22, 0.16, 12]} />
        <meshStandardMaterial color={hat} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.13, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.03, 16]} />
        <meshStandardMaterial color={hat} roughness={0.8} />
      </mesh>
      <group ref={arm} position={[0.26, 0.78, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.06, 0.3, 4, 6]} />
          <meshStandardMaterial color={colour} roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}
