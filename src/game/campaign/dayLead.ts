import { ENEMY_SPECS } from '../enemies/enemyKinds';
import type { MessageKey } from '../../i18n/en';
import {
  currentSection,
  nearestUnseen,
  partsOutOfReach,
  stockTotal,
  type CampaignState,
} from './campaign';

/**
 * The day's lead (ROADMAP F3): one line at the end of a story day pointing at something worth
 * doing tomorrow, the most useful first: a thin Kiln, water or a belt still held back, the
 * nearest Clock part still out, a boss still carrying gear, a part waiting on a gift, ground not
 * yet walked.
 */

export interface DayLead {
  key: MessageKey;
  vars: Record<string, string | number>;
}

/** Below this many in the Kiln, filling it again comes first. */
export const THIN_KILN = 6;

/** A compass direction from (fromX, fromZ) to (x, z); north is toward −z. */
export function compass(fromX: number, fromZ: number, x: number, z: number): string {
  const angle = Math.atan2(x - fromX, -(z - fromZ));
  const names = [
    'north',
    'north-east',
    'east',
    'south-east',
    'south',
    'south-west',
    'west',
    'north-west',
  ];
  return names[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
}

/** Rounded to a friendly number of paces (one unit, one pace). */
const paces = (d: number) => Math.max(10, Math.round(d / 10) * 10);

export function dayLead(state: CampaignState): DayLead {
  const section = currentSection(state);
  const level = section.level;
  const kiln = level.kiln;
  const done = new Set(state.done);
  const where = (x: number, z: number) => ({
    dir: compass(kiln.x, kiln.z, x, z),
    paces: paces(Math.hypot(x - kiln.x, z - kiln.z)),
  });
  if (state.finished !== null) return { key: 'lead.finished', vars: { section: section.name } };
  if (stockTotal(state.stock) < THIN_KILN) return { key: 'lead.thin', vars: {} };
  // Water held back, a belt jammed, or spark lines fed: one break changes the field for good.
  const held = (level.gates ?? []).findIndex(
    (gate, i) => (gate.drains || gate.starts || gate.cuts) && !done.has(`gate:${i}`),
  );
  if (held >= 0) {
    const gate = level.gates?.[held];
    if (gate) {
      const key = gate.drains ? 'lead.sluice' : gate.starts ? 'lead.jam' : 'lead.fuse';
      return { key, vars: where(gate.x, gate.z) };
    }
  }
  // The nearest Clock part still out, and within reach.
  const out = partsOutOfReach(state);
  const parts = level.treasures.filter(
    (t) =>
      section.parts.includes(t.id) &&
      state.parts[t.id] === undefined &&
      !done.has(`treasure:${t.id}`) &&
      !out.has(t.id),
  );
  parts.sort(
    (a, b) => Math.hypot(a.x - kiln.x, a.z - kiln.z) - Math.hypot(b.x - kiln.x, b.z - kiln.z),
  );
  if (parts[0]) return { key: 'lead.part', vars: where(parts[0].x, parts[0].z) };
  // A boss still carrying gear.
  const boss = level.enemies.findIndex((e, i) => e.gear && !done.has(`enemy:${i}`));
  const bossSpawn = level.enemies[boss];
  if (bossSpawn?.gear)
    return {
      key: 'lead.boss',
      vars: {
        ...where(bossSpawn.x, bossSpawn.z),
        boss: ENEMY_SPECS[bossSpawn.kind].name,
        gear: bossSpawn.gear,
      },
    };
  const [waiting] = [...out.values()];
  if (waiting) return { key: 'lead.gift', vars: { gift: waiting } };
  const unseen = nearestUnseen(state);
  if (unseen) return { key: 'lead.unseen', vars: where(unseen.x, unseen.z) };
  return { key: 'lead.rest', vars: {} };
}
