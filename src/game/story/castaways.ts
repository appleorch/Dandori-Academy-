import type { Point } from '../navigation/NavGrid';
import type { EnemyKind } from '../enemies/enemyKinds';
import type { LevelDefinition } from '../world/levelTypes';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import type { ExpansionId } from '../hub/expansions';

/**
 * People to rescue (I8). Each is one of a kind, held by a section's boss: once the boss is
 * beaten, the Warden walks up to them and they are safe. They move into the home base, and
 * each brings something: the idea for one of the ways the home grows (I3), or a service.
 * Their stories are told in a few lines when you talk to them there.
 */

export type CastawayId = 'pip' | 'wick' | 'hob';
export const CASTAWAY_IDS: readonly CastawayId[] = ['pip', 'wick', 'hob'];

export interface Castaway {
  id: CastawayId;
  name: string;
  /** Who they are, in a few words. */
  title: string;
  section: string;
  /** The boss that holds them: they can be reached once it is beaten. */
  heldBy: EnemyKind;
  /** What they bring: a way they know how to build, or a service at the base. */
  brings: { way: ExpansionId } | { service: 'sorting' };
  /** Coat and hat, to tell them apart. */
  colour: string;
  hat: string;
  /** Where they stand at the home base once safe. */
  home: Point;
  /** What they say, a line at a time. */
  lines: readonly string[];
}

export const CASTAWAYS: Record<CastawayId, Castaway> = {
  pip: {
    id: 'pip',
    name: 'Pip',
    title: 'a first-year who wandered off',
    section: 'quad',
    heldBy: 'gravelmaw',
    brings: { service: 'sorting' },
    colour: '#c86a3a',
    hat: '#3a5a8a',
    home: { x: 9, z: -38 },
    lines: [
      'I only went to look at it. It was very big and I wanted to see how big. Then it sat down.',
      'I’ll sort the dock for you. I like sorting. Every crate gets a little extra out of it.',
    ],
  },
  wick: {
    id: 'wick',
    name: 'Wick',
    title: 'the old lift-keeper',
    section: 'orchard',
    heldBy: 'mirelord',
    brings: { way: 'hill' },
    colour: '#5a7a3a',
    hat: '#6a4426',
    home: { x: 61, z: -28 },
    lines: [
      'Forty years I ran the lift up the cliff, till the cistern burst and the Mire Lord moved in.',
      'Bring the spare parts to the foot of the cliff behind the Yards and I’ll show your builders how it went.',
    ],
  },
  hob: {
    id: 'hob',
    name: 'Hob',
    title: 'the bell-ringer',
    section: 'foundry',
    heldBy: 'galewing',
    brings: { way: 'tower' },
    colour: '#8a3a5a',
    hat: '#2a2a2a',
    home: { x: -9.5, z: -19 },
    lines: [
      'I went up the Foundry’s tower to fetch the old bell-rope, and that bird took the tower off me.',
      'There are stairs inside the Clock’s tower, under the plaster. I know where. Spare parts, and I’ll show you.',
    ],
  },
};

/** Who a way to a new place waits on, if anyone. */
export function castawayFor(way: ExpansionId): CastawayId | null {
  return (
    CASTAWAY_IDS.find((id) => {
      const brings = CASTAWAYS[id].brings;
      return 'way' in brings && brings.way === way;
    }) ?? null
  );
}

/** A castaway out on today's field: where they stand, and which beast holds them. */
export interface FieldCastaway {
  id: CastawayId;
  x: number;
  z: number;
  /** The holding boss's place in today's enemy list, or null once it is beaten. */
  boss: number | null;
}

/**
 * Who is still to be found on a section today, beside the boss that holds them: by the
 * boss's place on the section as first laid out, so they stay there after it is beaten.
 */
export function castawaysOn(
  sectionId: string,
  today: Pick<LevelDefinition, 'enemies'>,
  rescued: readonly string[],
): FieldCastaway[] {
  const section = CAMPAIGN_SECTIONS.find((s) => s.id === sectionId);
  if (!section) return [];
  const out: FieldCastaway[] = [];
  for (const id of CASTAWAY_IDS) {
    const who = CASTAWAYS[id];
    if (who.section !== sectionId || rescued.includes(id)) continue;
    const lair = section.level.enemies.find((e) => e.kind === who.heldBy);
    if (!lair) continue;
    const boss = today.enemies.findIndex((e) => e.kind === who.heldBy);
    out.push({ id, x: lair.x + 3.5, z: lair.z + 2.5, boss: boss >= 0 ? boss : null });
  }
  return out;
}
