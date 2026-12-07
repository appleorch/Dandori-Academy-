import type { CampaignState } from '../campaign/campaign';
import { Block, Post } from './BuildingMesh';
import { CASTAWAYS } from '../story/castaways';
import { PersonFigure } from '../rendering/PersonFigure';
import { dockCrates, EXPANSIONS, EXPANSION_IDS, groundsOf, type ExpansionId } from './expansions';

/**
 * The home's ways to new places (I3) on the grounds: a staked-out site with its sign until
 * built, then the bridge over the pond to the island, the lift up the cliff, or the stairs up
 * the Clock's tower. And by the pier, the spare parts brought home, heaped on the dock.
 */
export function Ways({ state }: { state: CampaignState }) {
  const grounds = groundsOf(state);
  return (
    <group>
      <DockHeap crates={dockCrates(grounds.spares)} />
      {(state.rescued ?? []).map((id) => (
        <group key={id} position={[CASTAWAYS[id].home.x, 0, CASTAWAYS[id].home.z]}>
          <PersonFigure colour={CASTAWAYS[id].colour} hat={CASTAWAYS[id].hat} />
        </group>
      ))}
      {EXPANSION_IDS.map((id) =>
        grounds.ways.includes(id) ? <Way key={id} id={id} /> : <WaySite key={id} id={id} />,
      )}
    </group>
  );
}

/** Spare parts on the dock beside the pier: crates stacked in a heap that grows. */
function DockHeap({ crates }: { crates: number }) {
  return (
    <group position={[5.2, 0, -40.2]}>
      {Array.from({ length: crates }, (_, i) => {
        const layer = i < 8 ? 0 : i < 13 ? 1 : 2;
        const at = layer === 0 ? i : layer === 1 ? i - 8 : i - 13;
        const across = layer === 0 ? 4 : layer === 1 ? 3 : 2;
        const x = (at % across) * 0.95 + layer * 0.45;
        const z = Math.floor(at / across) * 0.95 + layer * 0.3;
        return (
          <Block
            key={i}
            at={[x, 0.4 + layer * 0.8, z]}
            size={[0.8, 0.8, 0.8]}
            colour={i % 3 === 0 ? '#b88a56' : i % 3 === 1 ? '#a87a4a' : '#c89a62'}
            turn={((i * 37) % 9) * 0.04}
          />
        );
      })}
    </group>
  );
}

/** A way not yet built: stakes and string round its ground, and a sign. */
function WaySite({ id }: { id: ExpansionId }) {
  const { box } = EXPANSIONS[id];
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  return (
    <group position={[box.x, 0, box.z]}>
      {corners.map(([sx, sz]) => (
        <Post
          key={`${sx}${sz}`}
          at={[(sx * box.w) / 2, 0, (sz * box.d) / 2]}
          radius={0.06}
          height={0.8}
          colour="#c8a070"
        />
      ))}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Block at={[0, 0.7, (s * box.d) / 2]} size={[box.w, 0.03, 0.03]} colour="#f4ecd8" />
          <Block at={[(s * box.w) / 2, 0.7, 0]} size={[0.03, 0.03, box.d]} colour="#f4ecd8" />
        </group>
      ))}
      <Post
        at={[box.w / 2 + 0.6, 0, box.d / 2 + 0.4]}
        radius={0.06}
        height={1.4}
        colour="#6a4426"
      />
      <Block
        at={[box.w / 2 + 0.6, 1.25, box.d / 2 + 0.45]}
        size={[0.9, 0.5, 0.05]}
        colour="#e8d4b0"
      />
    </group>
  );
}

function Way({ id }: { id: ExpansionId }) {
  const { box } = EXPANSIONS[id];
  if (id === 'island')
    return (
      // Planks over the pond to the islet in its middle, with a tree.
      <group position={[box.x, 0, box.z]}>
        <Block at={[0, 0.25, -0.6]} size={[2.2, 0.14, box.d - 0.8]} colour="#9a7048" />
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <Block at={[sx * 1.1, 0.7, -0.6]} size={[0.1, 0.1, box.d - 0.8]} colour="#6a4426" />
            {[-2.2, 0, 1.4].map((z) => (
              <Post key={z} at={[sx * 1.1, -0.3, z]} radius={0.08} height={1.05} colour="#6a4426" />
            ))}
          </group>
        ))}
        <mesh position={[0, 0.05, 2.4]} scale={[1, 0.25, 0.8]}>
          <sphereGeometry args={[1.9, 14, 8]} />
          <meshStandardMaterial color="#6f9a52" roughness={1} />
        </mesh>
        <Post at={[0.3, 0, 2.6]} radius={0.14} height={1.6} colour="#6a4a2a" sides={6} />
        <mesh position={[0.3, 2.2, 2.6]} castShadow>
          <icosahedronGeometry args={[0.9, 0]} />
          <meshStandardMaterial color="#3f7a3a" roughness={1} flatShading />
        </mesh>
      </group>
    );
  if (id === 'hill')
    return (
      // A timber lift tower against the cliff, its cage waiting at the bottom.
      <group position={[box.x, 0, box.z]}>
        {[
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([sx, sz]) => (
          <Post
            key={`${sx}${sz}`}
            at={[sx * 1.6, 0, sz * 1.6]}
            radius={0.16}
            height={8}
            colour="#6a4426"
          />
        ))}
        <Block at={[0, 8, 0]} size={[3.8, 0.3, 3.8]} colour="#5a3a22" />
        <Post at={[0, 8.2, 0]} radius={0.5} height={0.5} colour="#8a8a96" />
        <Block at={[0, 4.5, 0]} size={[0.04, 7, 0.04]} colour="#d8c8a0" />
        <Block at={[0, 0.1, 0.4]} size={[2.4, 0.2, 2.4]} colour="#9a7048" />
        {[-1, 1].map((sx) => (
          <Block key={sx} at={[sx * 1.15, 1.1, 0.4]} size={[0.08, 2, 2.4]} colour="#8a6a48" />
        ))}
        <Block at={[0, 2.1, 0.4]} size={[2.4, 0.12, 2.4]} colour="#5a3a22" />
      </group>
    );
  return (
    // Stone stairs up the tower's west side to a door high in its wall.
    <group position={[box.x, 0, box.z]}>
      {Array.from({ length: 6 }, (_, i) => (
        <Block
          key={i}
          at={[0, 0.25 + i * 0.25, box.d / 2 - 0.25 - i * 0.5]}
          size={[box.w, 0.5 + i * 0.5, 0.5]}
          colour={i % 2 ? '#8a8278' : '#9a9288'}
        />
      ))}
      <Block at={[1.4, 2.6, -1]} size={[0.2, 1.8, 1.2]} colour="#3a3028" />
    </group>
  );
}
