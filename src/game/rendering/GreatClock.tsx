import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { DoubleSide, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { allPartsHome } from '../campaign/campaign';
import { CLOCK_SLOTS, slotColour, storyPartIds, type ClockSlot } from '../campaign/greatClock';
import { useGameStore } from '../core/gameStore';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';
import { TextSprite } from './TextSprite';

/** Seconds a part takes to fly from the Kiln into its place, and the glint once it is in. */
export const PART_FLIGHT = 2.2;
const GLINT = 0.8;
/** How much bigger than its own units the Clock is drawn. */
const SCALE = 1.15;

/** A part not yet home: one faint outline where it will go, round or long by its shape. */
function GhostShape({ slot }: { slot: ClockSlot }) {
  const long = slot.shape === 'hand' || slot.shape === 'bar' || slot.shape === 'key' || slot.shape === 'weights';
  const r = slot.size;
  return (
    <mesh position={long && slot.shape === 'hand' ? [0, r / 2, 0] : [0, 0, 0]}>
      {long ? (
        <planeGeometry args={slot.shape === 'hand' ? [0.1, r] : [r, 0.1]} />
      ) : (
        <ringGeometry args={[r * 0.82, r, 28]} />
      )}
      <meshBasicMaterial color="#d8e8ff" transparent opacity={0.16} depthWrite={false} side={DoubleSide} />
    </mesh>
  );
}

/** One part's shape, in brass or as a faint outline. */
function PartShape({ slot, ghost }: { slot: ClockSlot; ghost: boolean }) {
  if (ghost) return <GhostShape slot={slot} />;
  const colour = slotColour(slot);
  const material = (
    <meshStandardMaterial
      color={ghost ? '#9fb8d0' : colour}
      emissive={ghost ? '#000000' : colour}
      emissiveIntensity={ghost ? 0 : 0.25}
      metalness={ghost ? 0 : 0.6}
      roughness={ghost ? 1 : 0.35}
      transparent={ghost}
      opacity={ghost ? 0.07 : 1}
      depthWrite={!ghost}
      side={DoubleSide}
    />
  );
  const r = slot.size;
  switch (slot.shape) {
    case 'gear':
      return (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[r * 0.82, r * 0.82, 0.08, 20]} />
            {material}
          </mesh>
          {Array.from({ length: 10 }, (_, i) => (
            <mesh key={i} rotation={[0, 0, (i / 10) * Math.PI * 2]} position={[0, 0, 0]}>
              <boxGeometry args={[r * 0.2, r * 2, 0.07]} />
              {material}
            </mesh>
          ))}
        </group>
      );
    case 'wheel':
      return (
        <group>
          <mesh>
            <torusGeometry args={[r, r * 0.12, 8, 24]} />
            {material}
          </mesh>
          <mesh>
            <boxGeometry args={[r * 2, r * 0.12, 0.05]} />
            {material}
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[r * 2, r * 0.12, 0.05]} />
            {material}
          </mesh>
        </group>
      );
    case 'disc':
      return (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[r, r, 0.05, 36]} />
          {material}
        </mesh>
      );
    case 'ring':
      return (
        <mesh>
          <torusGeometry args={[r, 0.07, 8, 48]} />
          {material}
        </mesh>
      );
    case 'hand':
      return (
        <group>
          <mesh position={[0, r / 2, 0]}>
            <boxGeometry args={[0.07, r, 0.03]} />
            {material}
          </mesh>
          <mesh position={[0, r, 0]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.14, 0.14, 0.03]} />
            {material}
          </mesh>
        </group>
      );
    case 'bar':
      return (
        <mesh>
          <boxGeometry args={[r, 0.08, 0.06]} />
          {material}
        </mesh>
      );
    case 'cone':
      return (
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[r, r * 2.2, 14]} />
          {material}
        </mesh>
      );
    case 'spring':
      return (
        <group>
          {[1, 0.72, 0.46, 0.22].map((k) => (
            <mesh key={k}>
              <torusGeometry args={[r * k, 0.025, 6, 24]} />
              {material}
            </mesh>
          ))}
        </group>
      );
    case 'arch':
      return (
        <group>
          <mesh position={[0, 0.2, 0]}>
            <sphereGeometry args={[r * 0.55, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            {material}
          </mesh>
          <mesh position={[0, 0.3, 0]}>
            <torusGeometry args={[r, 0.1, 8, 24, Math.PI]} />
            {material}
          </mesh>
        </group>
      );
    case 'fan':
      return (
        <group>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} rotation={[0, 0, (i * Math.PI) / 2]} position={[0, 0, 0]}>
              <boxGeometry args={[r * 0.35, r * 2, 0.03]} />
              {material}
            </mesh>
          ))}
        </group>
      );
    case 'star':
      return (
        <group>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} rotation={[0, 0, (i / 5) * Math.PI * 2]} position={[0, 0, 0]}>
              <coneGeometry args={[r * 0.28, r * 2, 4]} />
              {material}
            </mesh>
          ))}
        </group>
      );
    case 'gem':
      return (
        <mesh>
          <octahedronGeometry args={[r, 0]} />
          <meshStandardMaterial
            color={ghost ? '#9fb8d0' : colour}
            emissive={ghost ? '#000000' : colour}
            emissiveIntensity={ghost ? 0 : 1.4}
            transparent={ghost}
            opacity={ghost ? 0.07 : 1}
          />
        </mesh>
      );
    case 'key':
      return (
        <group>
          <mesh position={[-r * 0.5, 0, 0]}>
            <torusGeometry args={[r * 0.3, 0.06, 8, 16]} />
            {material}
          </mesh>
          <mesh position={[r * 0.15, 0, 0]}>
            <boxGeometry args={[r, 0.08, 0.08]} />
            {material}
          </mesh>
        </group>
      );
    case 'weights':
      return (
        <group>
          {[-r * 1.4, r * 1.4].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <cylinderGeometry args={[0.22, 0.22, r, 14]} />
              {material}
            </mesh>
          ))}
        </group>
      );
    case 'cam':
      return (
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.7]}>
          <cylinderGeometry args={[r, r, 0.06, 24]} />
          {material}
        </mesh>
      );
  }
}

/** Shapes that turn once fitted, and how fast. */
const SPIN: Partial<Record<ClockSlot['shape'], number>> = {
  gear: 0.6,
  wheel: 1.4,
  fan: 4,
  star: 0.25,
  spring: 0.3,
};

/** A part in its place: turning if it turns, the pendulum swinging. */
function FittedPart({ id, slot, ghost }: { id: string; slot: ClockSlot; ghost: boolean }) {
  const spin = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!spin.current || ghost) return;
    const t = clock.elapsedTime;
    const speed = SPIN[slot.shape] ?? 0;
    // Neighbouring wheels turn opposite ways.
    if (speed) spin.current.rotation.z = (slot.angle ?? 0) + t * speed * (slot.x > 0 ? 1 : -1);
    if (id === 'part-minute-hand') spin.current.rotation.z = (slot.angle ?? 0) - t * 0.05;
    if (id === 'part-hour-hand') spin.current.rotation.z = (slot.angle ?? 0) - t * 0.004;
  });
  return (
    <group position={[slot.x, slot.y, slot.z]}>
      <group ref={spin} rotation={[0, 0, slot.angle ?? 0]}>
        <PartShape slot={slot} ghost={ghost} />
      </group>
    </group>
  );
}

/**
 * The Great Clock, beside the Kiln in the story: every part has its place, a faint outline until
 * it is home and brass after. When a part comes home the camera turns to the Clock and the part
 * flies from the Kiln into its place (the scene's Skip ends it at once).
 */
export function GreatClock({ sim }: { sim: Simulation }) {
  const campaign = useGameStore((state) => state.save.campaign);
  const scene = useGameStore((state) => state.scene);
  const flying = scene?.scene.part ?? null;
  const spot = sim.clockSpot;
  const ground = useMemo(() => (spot ? heightAt(sim.level, spot.x, spot.z) : 0), [sim, spot]);
  const ids = useMemo(() => storyPartIds().filter((id) => CLOCK_SLOTS[id]), []);
  // Parts home on earlier days anywhere, and those carried home today.
  const saved = useMemo(() => {
    const home = new Set(Object.keys(campaign.parts));
    for (const record of Object.values(campaign.others)) for (const id of Object.keys(record.parts)) home.add(id);
    return home;
  }, [campaign]);
  const pendulum = useRef<Group>(null);
  const flyer = useRef<Group>(null);
  const glint = useRef<Mesh>(null);
  const landed = useRef<Group>(null);
  const waiting = useRef<Group>(null);
  const sceneStart = useRef<{ id: string; at: number } | null>(null);
  const today = useRef(new Set<string>());

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (const id of sim.stats.treasuresCollected) if (CLOCK_SLOTS[id]) today.current.add(id);
    if (pendulum.current && (saved.has('part-pendulum') || today.current.has('part-pendulum'))) {
      pendulum.current.rotation.z = Math.sin(t * 2.2) * 0.22;
    }
    // The part flying in: from above the Kiln, arcing up and over into its place.
    const fly = flyer.current;
    if (!fly || !spot) return;
    if (!flying || !CLOCK_SLOTS[flying]) {
      fly.visible = false;
      sceneStart.current = null;
      return;
    }
    if (sceneStart.current?.id !== flying) sceneStart.current = { id: flying, at: t };
    const u = Math.min(1, (t - sceneStart.current.at) / PART_FLIGHT);
    const slot = CLOCK_SLOTS[flying];
    const from = { x: sim.level.kiln.x - spot.x, y: 3 - ground, z: sim.level.kiln.z - spot.z };
    const to = { x: slot.x * SCALE, y: slot.y * SCALE, z: slot.z * SCALE + 0.05 };
    const ease = u * u * (3 - 2 * u);
    fly.visible = u < 1;
    if (landed.current) landed.current.visible = u >= 1;
    if (waiting.current) waiting.current.visible = u < 1;
    fly.position.set(
      from.x + (to.x - from.x) * ease,
      from.y + (to.y - from.y) * ease + Math.sin(u * Math.PI) * 6,
      from.z + (to.z - from.z) * ease,
    );
    fly.rotation.set(0, (1 - u) * Math.PI * 4, (1 - u) * Math.PI * 2);
    fly.scale.setScalar(SCALE * (1 + (1 - u) * 0.8));
    const g = glint.current;
    if (g) {
      const after = (t - sceneStart.current.at - PART_FLIGHT) / GLINT;
      g.visible = after > 0 && after < 1;
      g.position.set(to.x, to.y, to.z + 0.1);
      g.scale.setScalar(0.4 + Math.max(0, after) * 2.2);
      (g.material as MeshStandardMaterial).opacity = 1 - Math.max(0, after);
    }
  });

  if (!sim.story || !spot) return null;
  const installed = (id: string) =>
    (saved.has(id) || today.current.has(id) || sim.stats.treasuresCollected.includes(id)) && id !== flying;
  return (
    <group position={[spot.x, ground, spot.z]}>
      <group scale={SCALE}>
        {/* The case: plinth, body, the face's frame and window, the belfry's posts and roof. */}
        <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.8, 1.4, 2.8]} />
          <meshStandardMaterial color="#5e4230" roughness={0.85} />
        </mesh>
        <mesh position={[0, 4.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 5.8, 2.2]} />
          <meshStandardMaterial color="#7b573b" roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.95, 1.105]}>
          <planeGeometry args={[2.9, 2.75]} />
          <meshStandardMaterial color="#2a1f17" roughness={1} />
        </mesh>
        {[-1.55, 1.55].map((x) => (
          <mesh key={x} position={[x, 7.85, 0]} castShadow>
            <boxGeometry args={[0.22, 1.3, 0.22]} />
            <meshStandardMaterial color="#5e4230" />
          </mesh>
        ))}
        <mesh position={[0, 8.75, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.5, 1.0, 4]} />
          <meshStandardMaterial color="#4a3426" roughness={0.9} />
        </mesh>
        {ids.map((id) => {
          const slot = CLOCK_SLOTS[id];
          if (id === 'part-pendulum' || id === 'part-pendulum-rod' || id === 'part-regulator') return null;
          if (id === flying)
            return (
              <group key={id}>
                <group ref={landed} visible={false}>
                  <FittedPart id={id} slot={slot} ghost={false} />
                </group>
                <group ref={waiting}>
                  <FittedPart id={id} slot={slot} ghost />
                </group>
              </group>
            );
          return <FittedPart key={id} id={id} slot={slot} ghost={!installed(id)} />;
        })}
        {/* The pendulum, rod and regulator swing together from the cock bridge. */}
        <group position={[0, 4.0, 0]}>
          <group ref={pendulum}>
            {(['part-pendulum-rod', 'part-regulator', 'part-pendulum'] as const).map((id) => {
              const slot = CLOCK_SLOTS[id];
              return (
                <group key={id} position={[slot.x, slot.y - 4.0, slot.z]}>
                  <group rotation={[0, 0, slot.angle ?? 0]}>
                    <PartShape slot={slot} ghost={!installed(id)} />
                  </group>
                </group>
              );
            })}
          </group>
        </group>
      </group>
      <group ref={flyer} visible={false}>
        {flying && CLOCK_SLOTS[flying] && (
          <group rotation={[0, 0, CLOCK_SLOTS[flying].angle ?? 0]}>
            <PartShape slot={{ ...CLOCK_SLOTS[flying], x: 0, y: 0, z: 0 }} ghost={false} />
          </group>
        )}
      </group>
      <mesh ref={glint} visible={false}>
        <ringGeometry args={[0.5, 0.7, 32]} />
        <meshStandardMaterial
          color="#fff2b0"
          emissive="#ffd257"
          emissiveIntensity={2}
          transparent
          depthWrite={false}
        />
      </mesh>
      <TextSprite
        y={11.6}
        color="#ffe2a0"
        getText={() => `The Great Clock · ${allPartsHome(useGameStore.getState().save.campaign) + countToday(sim, saved)} of ${ids.length}`}
      />
    </group>
  );
}

/** Parts carried home today that were not home before. */
function countToday(sim: Simulation, saved: ReadonlySet<string>): number {
  const seen = new Set<string>();
  for (const id of sim.stats.treasuresCollected) if (CLOCK_SLOTS[id] && !saved.has(id)) seen.add(id);
  return seen.size;
}
