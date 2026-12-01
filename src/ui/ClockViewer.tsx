import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ClockModel } from '../game/rendering/GreatClock';

/** The camera drifts a little from side to side, so the Clock reads as a thing standing there. */
function Drift() {
  const { camera } = useThree();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.25;
    camera.position.set(Math.sin(t) * 4, 6.2, 14.5 + Math.cos(t) * 1.2);
    camera.lookAt(0, 5.2, 0);
  });
  return null;
}

/**
 * The Great Clock at the home base, in its own small view: every part in its place or a faint
 * outline, and, while a day's parts come home, each one flying up into place.
 */
export default function ClockViewer({
  installed,
  flying,
  onLanded,
}: {
  installed: ReadonlySet<string>;
  flying: string | null;
  onLanded?: (id: string) => void;
}) {
  return (
    <Canvas
      camera={{ position: [0, 6.5, 19], fov: 40 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#1d2a1c']} />
      <hemisphereLight args={['#fff4dc', '#2a3a24', 1.1]} />
      <directionalLight position={[6, 12, 10]} intensity={1.6} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[9, 40]} />
        <meshStandardMaterial color="#4f7a3c" roughness={1} />
      </mesh>
      <ClockModel installed={installed} flying={flying} onLanded={onLanded} from={[0, -2, 14]} />
      <Drift />
    </Canvas>
  );
}
