import { Canvas, useFrame } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';
import { HubWorld, type HubWorldProps } from '../../game/hub/HubWorld';
import { Interior } from '../../game/hub/Interior';
import type { HubSpot } from '../../game/hub/layout';

/** Runs the screen's own step every frame, inside the canvas. */
function Loop({ onFrame }: { onFrame: (dt: number) => void }) {
  useFrame((_, delta) => onFrame(Math.min(0.25, delta)));
  return null;
}

/** The home base's 3D view: the grounds, and the room of whatever building the Warden is in. */
export default function HubCanvas({
  paused,
  inside,
  insideLevel,
  relics,
  onFrame,
  ...world
}: HubWorldProps & {
  paused: boolean;
  inside: HubSpot | null;
  insideLevel: number;
  relics: number;
  onFrame: (dt: number) => void;
}) {
  return (
    <Canvas
      className="hub-canvas"
      shadows="soft"
      dpr={[1, 1.75]}
      frameloop={paused ? 'never' : 'always'}
      gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
      camera={{
        fov: 42,
        near: 0.5,
        far: 400,
        position: [world.warden.current.x, 30, world.warden.current.z + 30],
      }}
    >
      <Loop onFrame={onFrame} />
      <HubWorld {...world} />
      {inside && <Interior spot={inside} level={insideLevel} relics={relics} />}
    </Canvas>
  );
}
