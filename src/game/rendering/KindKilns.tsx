import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import type { Group, MeshStandardMaterial } from 'three';
import { useGameStore } from '../core/gameStore';
import { kindKilnSpot } from '../kiln/kilns';
import type { Simulation } from '../simulation/Simulation';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';
import { heightAt } from '../world/heightMap';
import { useModelParts } from './models/modelParts';
import { PALETTE_SETS, mix } from './palette';
import { TextSprite } from './TextSprite';

const LEGS = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
/** The field Kiln's model at this Kiln's size: its dome 1.3 across where the big one's is 1.55. */
const KIND_SCALE = 0.82;

/** One kind's Kiln: a small clay dome in the kind's colour, glowing while it shoots out seeds. */
function KindKiln({ sim, kind }: { sim: Simulation; kind: SproutKind }) {
  const palette = useGameStore((state) => state.settings.palette);
  const colours = PALETTE_SETS[palette].kinds[kind];
  const spot = useMemo(() => kindKilnSpot(sim.level.kiln, kind), [sim, kind]);
  const ground = useMemo(() => heightAt(sim.level, spot.x, spot.z), [sim, spot]);
  const lowGraphics = useGameStore((state) => state.settings.graphics === 'low');
  // The field Kiln's modelled legs and dome, at this Kiln's smaller size.
  const model = useModelParts('field-parts', !lowGraphics);
  const legs = model?.['kiln-legs'];
  const dome = model?.['kiln-dome'];
  const glow = useRef<MeshStandardMaterial>(null);
  const body = useRef<Group>(null);
  const puff = useRef(0);
  const launched = useRef(0);
  useFrame(({ clock }, dt) => {
    // A puff each time a seed of this kind leaves: the dome swells and the band flares.
    let flying = 0;
    for (const [, worker] of sim.workers.entries()) {
      if (worker.seed && worker.kind === kind && worker.throwTime < 0.12) flying++;
    }
    if (flying > launched.current) puff.current = 1;
    launched.current = flying;
    puff.current = Math.max(0, puff.current - dt * 4);
    const t = clock.elapsedTime;
    if (glow.current)
      glow.current.emissiveIntensity = 1.1 + Math.sin(t * 3 + kind.length) * 0.2 + puff.current * 2;
    if (body.current) body.current.scale.setScalar(1 + puff.current * 0.12);
  });
  return (
    <group position={[spot.x, ground, spot.z]} scale={0.62}>
      {legs ? (
        <mesh geometry={legs} scale={KIND_SCALE} castShadow>
          <meshStandardMaterial vertexColors color="#5b4636" roughness={0.9} />
        </mesh>
      ) : (
        <>
          {LEGS.map((angle) => (
            <mesh
              key={angle}
              position={[Math.sin(angle) * 1.2, 0.9, Math.cos(angle) * 1.2]}
              rotation={[Math.cos(angle) * 0.25, 0, -Math.sin(angle) * 0.25]}
              castShadow
            >
              <cylinderGeometry args={[0.12, 0.18, 1.9, 8]} />
              <meshStandardMaterial color="#5b4636" roughness={0.9} />
            </mesh>
          ))}
        </>
      )}
      <group ref={body} position={[0, 2, 0]}>
        {dome ? (
          <mesh geometry={dome} position={[0, -2.5 * KIND_SCALE, 0]} scale={KIND_SCALE} castShadow>
            <meshStandardMaterial
              vertexColors
              color={mix(colours.body, '#c8a27a', 0.25)}
              roughness={0.8}
            />
          </mesh>
        ) : (
          <mesh castShadow>
            <sphereGeometry args={[1.3, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={mix(colours.body, '#c8a27a', 0.25)} roughness={0.8} />
          </mesh>
        )}
        <mesh position={[0, -0.1, 0]}>
          <cylinderGeometry args={[1.3, 1.05, 0.26, 28]} />
          <meshStandardMaterial
            ref={glow}
            color={colours.crown}
            emissive={colours.crown}
            emissiveIntensity={1.2}
          />
        </mesh>
        <mesh position={[0, 1.45, 0]} castShadow>
          <sphereGeometry args={[0.3, 12, 10]} />
          <meshStandardMaterial
            color={colours.crown}
            emissive={colours.crown}
            emissiveIntensity={0.6}
          />
        </mesh>
      </group>
      <TextSprite
        y={5}
        color={colours.text}
        getText={() => {
          let inside = 0;
          for (const sprout of sim.kilnStore) if (sprout.kind === kind) inside++;
          return `${inside}`;
        }}
      />
    </group>
  );
}

/**
 * The story's coloured Kilns, one for each kind the day has: so it is plain which kind is being
 * grown, where its seeds come from, and how many of it wait inside.
 */
export function KindKilns({ sim }: { sim: Simulation }) {
  const [kinds, setKinds] = useState<SproutKind[]>([]);
  const checked = useRef(-1);
  useFrame(({ clock }) => {
    if (!sim.story || clock.elapsedTime - checked.current < 0.5) return;
    checked.current = clock.elapsedTime;
    const have = SPROUT_KINDS.filter(
      (kind) =>
        (sim.level.squad?.[kind] ?? 0) > 0 ||
        sim.knownKinds.has(kind) ||
        sim.kilnStore.some((sprout) => sprout.kind === kind),
    );
    if (have.length !== kinds.length) setKinds(have);
  });
  if (!sim.story) return null;
  return (
    <>
      {kinds.map((kind) => (
        <KindKiln key={kind} sim={sim} kind={kind} />
      ))}
    </>
  );
}
