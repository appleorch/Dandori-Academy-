import { useFrame } from '@react-three/fiber';
import { createContext, useContext, useMemo, useRef } from 'react';
import { DoubleSide, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import {
  CLOCK_SLOTS,
  PART_FLIGHT,
  PART_STAGGER,
  slotColour,
  storyPartIds,
  type ClockSlot,
} from '../campaign/greatClock';
import { useGameStore } from '../core/gameStore';
import { useModelParts, type ModelParts } from './models/modelParts';

/**
 * The modelled Clock (art/scripts/home_parts.py), or null for the built-in shapes. Each kind of
 * part is modelled at size 1: flat ones are scaled across by the part's size and keep their
 * thickness, bars only along their length, the rest all over.
 */
const ClockParts = createContext<ModelParts | null>(null);
const PART_SCALE: Partial<Record<ClockSlot['shape'], 'flat' | 'long' | 'all'>> = {
  gear: 'flat',
  wheel: 'flat',
  disc: 'flat',
  ring: 'flat',
  hand: 'flat',
  spring: 'flat',
  fan: 'flat',
  star: 'flat',
  key: 'flat',
  cam: 'flat',
  bar: 'long',
  cone: 'all',
  arch: 'all',
};

/** The glint once a part is in. */
const GLINT = 0.8;
/** How much bigger than its own units the Clock is drawn. */
const SCALE = 1.15;

/** A part not yet home: one faint outline where it will go, round or long by its shape. */
function GhostShape({ slot }: { slot: ClockSlot }) {
  const long =
    slot.shape === 'hand' ||
    slot.shape === 'bar' ||
    slot.shape === 'key' ||
    slot.shape === 'weights';
  const r = slot.size;
  return (
    <mesh position={long && slot.shape === 'hand' ? [0, r / 2, 0] : [0, 0, 0]}>
      {long ? (
        <planeGeometry args={slot.shape === 'hand' ? [0.1, r] : [r, 0.1]} />
      ) : (
        <ringGeometry args={[r * 0.82, r, 28]} />
      )}
      <meshBasicMaterial
        color="#d8e8ff"
        transparent
        opacity={0.16}
        depthWrite={false}
        side={DoubleSide}
      />
    </mesh>
  );
}

/** One part's shape, in brass or as a faint outline. */
function PartShape({ slot, ghost }: { slot: ClockSlot; ghost: boolean }) {
  const parts = useContext(ClockParts);
  if (ghost) return <GhostShape slot={slot} />;
  const colour = slotColour(slot);
  const fit = PART_SCALE[slot.shape];
  const model = fit && parts?.[`clockpart-${slot.shape}`];
  if (fit && model) {
    const r = slot.size;
    const scale: [number, number, number] =
      fit === 'flat' ? [r, r, 1] : fit === 'long' ? [r, 1, 1] : [r, r, r];
    return (
      <mesh geometry={model} scale={scale}>
        <meshStandardMaterial
          vertexColors
          color={colour}
          emissive={colour}
          emissiveIntensity={0.25}
          metalness={0.6}
          roughness={0.35}
          side={DoubleSide}
        />
      </mesh>
    );
  }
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
 * The Great Clock, at the home base: every part has its place, a faint outline until it is home
 * and brass after. `flying` are the parts coming home now: they fly up together, each a little
 * after the one before, from `from` (in the Clock's own units, from its foot) into their places,
 * then glint. `onLanded` is told as each one is in.
 */
export function ClockModel({
  installed,
  flying,
  from = [0, -6, 14],
  onLanded,
}: {
  installed: ReadonlySet<string>;
  flying: readonly string[];
  from?: readonly [number, number, number];
  onLanded?: (id: string) => void;
}) {
  const ids = useMemo(() => storyPartIds().filter((id) => CLOCK_SLOTS[id]), []);
  const lowGraphics = useGameStore((state) => state.settings.graphics === 'low');
  const model = useModelParts('home-parts', !lowGraphics);
  const caseParts =
    model && (['case', 'trim', 'roof', 'detail'] as const).map((p) => model[`clock-${p}`]);
  const modelledCase = caseParts?.every(Boolean) ? caseParts : null;
  const pendulum = useRef<Group>(null);
  // Per part in flight: the part flying, its glint, and its place fitted or still an outline.
  const flyers = useRef(new Map<string, Group>());
  const glints = useRef(new Map<string, Mesh>());
  const landed = useRef(new Map<string, Group>());
  const waiting = useRef(new Map<string, Group>());
  const told = useRef(new Set<string>());
  const batch = useRef<{ key: string; at: number } | null>(null);
  const key = flying.join(',');
  const into =
    <T,>(map: Map<string, T>, id: string) =>
    (node: T | null) => {
      if (node) map.set(id, node);
      else map.delete(id);
    };

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (pendulum.current && installed.has('part-pendulum')) {
      pendulum.current.rotation.z = Math.sin(t * 2.2) * 0.22;
    }
    if (flying.length === 0) {
      batch.current = null;
      return;
    }
    if (batch.current?.key !== key) {
      batch.current = { key, at: t };
      told.current = new Set();
    }
    flying.forEach((id, i) => {
      const slot = CLOCK_SLOTS[id];
      const fly = flyers.current.get(id);
      if (!slot || !fly || !batch.current) return;
      const since = t - batch.current.at - i * PART_STAGGER;
      const u = Math.min(1, Math.max(0, since / PART_FLIGHT));
      const to = { x: slot.x * SCALE, y: slot.y * SCALE, z: slot.z * SCALE + 0.05 };
      const ease = u * u * (3 - 2 * u);
      fly.visible = since > 0 && u < 1;
      const fitted = landed.current.get(id);
      if (fitted) fitted.visible = u >= 1;
      const outline = waiting.current.get(id);
      if (outline) outline.visible = u < 1;
      fly.position.set(
        from[0] + (to.x - from[0]) * ease,
        from[1] + (to.y - from[1]) * ease + Math.sin(u * Math.PI) * 4,
        from[2] + (to.z - from[2]) * ease,
      );
      fly.rotation.set(0, (1 - u) * Math.PI * 4, (1 - u) * Math.PI * 2);
      fly.scale.setScalar(SCALE * (1 + (1 - u) * 0.8));
      const g = glints.current.get(id);
      if (g) {
        const after = (since - PART_FLIGHT) / GLINT;
        g.visible = after > 0 && after < 1;
        g.position.set(to.x, to.y, to.z + 0.1);
        g.scale.setScalar(0.4 + Math.max(0, after) * 2.2);
        (g.material as MeshStandardMaterial).opacity = 1 - Math.max(0, after);
        if (after >= 1 && !told.current.has(id)) {
          told.current.add(id);
          onLanded?.(id);
        }
      }
    });
  });

  const inFlight = (id: string) => flying.includes(id);
  const fitted = (id: string) => installed.has(id) && !inFlight(id);
  return (
    <ClockParts.Provider value={model}>
      <group>
        <group scale={SCALE}>
          {modelledCase ? (
            <>
              <mesh geometry={modelledCase[0]} castShadow receiveShadow>
                <meshStandardMaterial vertexColors color="#7b573b" roughness={0.8} />
              </mesh>
              <mesh geometry={modelledCase[1]} castShadow receiveShadow>
                <meshStandardMaterial vertexColors color="#5e4230" roughness={0.8} />
              </mesh>
              <mesh geometry={modelledCase[2]} castShadow>
                <meshStandardMaterial vertexColors color="#4a3426" roughness={0.9} />
              </mesh>
              <mesh geometry={modelledCase[3]}>
                <meshStandardMaterial vertexColors roughness={1} />
              </mesh>
            </>
          ) : (
            <>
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
            </>
          )}
          {ids.map((id) => {
            const slot = CLOCK_SLOTS[id];
            if (id === 'part-pendulum' || id === 'part-pendulum-rod' || id === 'part-regulator')
              return null;
            if (inFlight(id))
              return (
                <group key={id}>
                  <group ref={into(landed.current, id)} visible={false}>
                    <FittedPart id={id} slot={slot} ghost={false} />
                  </group>
                  <group ref={into(waiting.current, id)}>
                    <FittedPart id={id} slot={slot} ghost />
                  </group>
                </group>
              );
            return <FittedPart key={id} id={id} slot={slot} ghost={!fitted(id)} />;
          })}
          {/* The pendulum, rod and regulator swing together from the cock bridge. */}
          <group position={[0, 4.0, 0]}>
            <group ref={pendulum}>
              {(['part-pendulum-rod', 'part-regulator', 'part-pendulum'] as const).map((id) => {
                const slot = CLOCK_SLOTS[id];
                return (
                  <group key={id} position={[slot.x, slot.y - 4.0, slot.z]}>
                    <group rotation={[0, 0, slot.angle ?? 0]}>
                      <PartShape slot={slot} ghost={!fitted(id) && !inFlight(id)} />
                    </group>
                  </group>
                );
              })}
            </group>
          </group>
        </group>
        {flying.map((id) =>
          CLOCK_SLOTS[id] ? (
            <group key={id}>
              <group ref={into(flyers.current, id)} visible={false}>
                <group rotation={[0, 0, CLOCK_SLOTS[id].angle ?? 0]}>
                  <PartShape slot={{ ...CLOCK_SLOTS[id], x: 0, y: 0, z: 0 }} ghost={false} />
                </group>
              </group>
              <mesh ref={into(glints.current, id)} visible={false}>
                <ringGeometry args={[0.5, 0.7, 32]} />
                <meshStandardMaterial
                  color="#fff2b0"
                  emissive="#ffd257"
                  emissiveIntensity={2}
                  transparent
                  depthWrite={false}
                />
              </mesh>
            </group>
          ) : null,
        )}
      </group>
    </ClockParts.Provider>
  );
}
