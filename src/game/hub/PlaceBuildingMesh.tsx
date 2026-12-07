import type { ReactNode } from 'react';
import { Block, Post } from './BuildingMesh';
import type { PlaceBuildingId } from './placeBuildings';

/**
 * The places' own buildings (I3), drawn on their plot (about three by three): small things put
 * together from boxes and posts, like the rest of the home.
 */
export function PlaceBuildingMesh({ id }: { id: PlaceBuildingId | null }): ReactNode {
  if (id === null) return <Plot />;
  switch (id) {
    case 'weir':
      return (
        <>
          <Block at={[0, 0.03, 0]} size={[3, 0.06, 2.6]} colour="#4f86a8" />
          {[-1.2, -0.6, 0, 0.6, 1.2].map((x, i) => (
            <Post
              key={i}
              at={[x, 0, -0.2 + (i % 2) * 0.4]}
              radius={0.06}
              height={0.9}
              colour="#6a4a2a"
            />
          ))}
          <Block at={[0, 0.45, 0]} size={[2.6, 0.5, 0.08]} colour="#b89a5a" turn={0.15} />
          <Block at={[0.9, 0.18, 0.8]} size={[0.6, 0.3, 0.4]} colour="#8a6a3a" />
        </>
      );
    case 'boatShed':
      return (
        <>
          <Block at={[0, 0.8, -0.3]} size={[2.6, 1.6, 2]} colour="#8a6a44" />
          <Block at={[0, 1.75, -0.3]} size={[2.8, 0.3, 2.2]} colour="#5a3a2a" />
          <Block at={[0, 0.55, 0.71]} size={[1.4, 1.1, 0.04]} colour="#3a2a1a" />
          <Block at={[0, 0.18, 1.1]} size={[0.8, 0.3, 1.6]} colour="#b07a4a" />
        </>
      );
    case 'beehive':
      return (
        <>
          <Block at={[0, 0.2, 0]} size={[0.9, 0.4, 0.9]} colour="#6a4a2a" />
          {[0, 1, 2].map((i) => (
            <Block
              key={i}
              at={[0, 0.55 + i * 0.34, 0]}
              size={[0.8 - i * 0.08, 0.3, 0.8 - i * 0.08]}
              colour={i % 2 ? '#e8c060' : '#d8a840'}
            />
          ))}
          <Block at={[0, 1.55, 0]} size={[0.9, 0.12, 0.9]} colour="#8a5a2a" />
          {[-1.1, 1.1].map((x) => (
            <Post key={x} at={[x, 0, 0.6]} radius={0.35} top={0.1} height={0.5} colour="#c88ad8" />
          ))}
        </>
      );
    case 'herbTerrace':
      return (
        <>
          {[0, 1, 2].map((i) => (
            <Block
              key={i}
              at={[0, 0.15 + i * 0.25, -0.8 + i * 0.7]}
              size={[2.6, 0.3 + i * 0.5, 0.7]}
              colour="#8a7a5a"
            />
          ))}
          {[0, 1, 2].flatMap((row) =>
            [-0.9, -0.3, 0.3, 0.9].map((x) => (
              <Post
                key={`${row}${x}`}
                at={[x, 0.3 + row * 0.5, -0.8 + row * 0.7]}
                radius={0.16}
                top={0.04}
                height={0.35}
                colour={row === 1 ? '#7ab05a' : '#5a9a4a'}
              />
            )),
          )}
        </>
      );
    case 'workbench':
      return (
        <>
          <Block at={[0, 0.8, 0]} size={[2.2, 0.12, 0.9]} colour="#7a5a3a" />
          {[-0.95, 0.95].map((x) => (
            <Block key={x} at={[x, 0.4, 0]} size={[0.12, 0.8, 0.8]} colour="#5a3a22" />
          ))}
          <Block at={[-0.5, 0.95, 0]} size={[0.5, 0.18, 0.3]} colour="#9aa0a8" />
          <Post at={[0.5, 0.86, 0]} radius={0.18} height={0.08} colour="#c9a040" sides={12} />
          <Post at={[0.5, 0.94, 0]} radius={0.1} height={0.06} colour="#e0c060" sides={8} />
          <Block at={[0, 1.4, -0.42]} size={[2, 0.9, 0.06]} colour="#4a3a2a" />
        </>
      );
    case 'cradleLoft':
      return (
        <>
          {[-1.1, 1.1].map((x) =>
            [-0.8, 0.8].map((z) => (
              <Post key={`${x}${z}`} at={[x, 0, z]} radius={0.08} height={1.2} colour="#5a3a22" />
            )),
          )}
          <Block at={[0, 1.25, 0]} size={[2.6, 0.12, 2]} colour="#8a6a44" />
          {[-0.6, 0.6].map((x) => (
            <Block key={x} at={[x, 1.42, 0]} size={[0.8, 0.2, 0.5]} colour="#e8d8b8" />
          ))}
          <Block at={[0, 2.05, 0]} size={[2.8, 0.12, 2.2]} colour="#a04a3a" turn={0} />
          <Block at={[1.25, 0.6, 1]} size={[0.1, 1.2, 0.1]} colour="#6a4a2a" />
        </>
      );
  }
}

/** An empty plot: pegs and a string round it. */
function Plot() {
  return (
    <>
      {[
        [-1.4, -1.4],
        [1.4, -1.4],
        [-1.4, 1.4],
        [1.4, 1.4],
      ].map(([x, z]) => (
        <Post key={`${x}${z}`} at={[x, 0, z]} radius={0.05} height={0.5} colour="#8a6a44" />
      ))}
      <Block at={[0, 0.42, -1.4]} size={[2.8, 0.02, 0.02]} colour="#e8d8b8" />
      <Block at={[0, 0.42, 1.4]} size={[2.8, 0.02, 0.02]} colour="#e8d8b8" />
      <Block at={[-1.4, 0.42, 0]} size={[0.02, 0.02, 2.8]} colour="#e8d8b8" />
      <Block at={[1.4, 0.42, 0]} size={[0.02, 0.02, 2.8]} colour="#e8d8b8" />
    </>
  );
}
