import { allPartsHome, type CampaignState } from '../campaign/campaign';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import type { Point } from '../navigation/NavGrid';

/**
 * The town changing as the story goes (ROADMAP E2): small things put up round the grounds as the
 * days pass and the work gets done, each for a reason, so coming home shows how far the
 * expedition has come. None of them is in anybody's way.
 */

export type GrowthKind =
  'bunting' | 'flowerCart' | 'lanterns' | 'trophyBoard' | 'picnic' | 'awning' | 'statue' | 'kites';

export interface GrowthPiece extends Point {
  id: string;
  kind: GrowthKind;
  /** Why it went up, for the residents and the notice board. */
  reason: string;
  turn?: number;
  colour?: string;
}

const STATUE_X = [-6.8, 6.8, -9.6, 9.6, -12.4, 12.4];
const SECTION_COLOURS = ['#c8432f', '#3a7ae0', '#c9a040', '#6ab0d0', '#7a4aaa', '#4a8a3a'];

/** Beasts beaten across every section. */
function beastsBeaten(state: CampaignState): number {
  const own = state.done.filter((d) => d.startsWith('enemy:')).length;
  const others = Object.values(state.others).reduce(
    (sum, rec) => sum + rec.done.filter((d) => d.startsWith('enemy:')).length,
    0,
  );
  return own + others;
}

/** What stands in town today, in the order it went up. */
export function townGrowth(state: CampaignState): GrowthPiece[] {
  const out: GrowthPiece[] = [];
  const parts = allPartsHome(state);
  if (state.day >= 2)
    out.push({ id: 'bunting', kind: 'bunting', x: 0, z: 11, reason: 'for the first days out' });
  if (parts >= 3)
    out.push({
      id: 'flowerCart',
      kind: 'flowerCart',
      x: -15.5,
      z: 9,
      turn: 0.4,
      reason: 'the first Clock parts home',
    });
  if (beastsBeaten(state) >= 10)
    out.push({
      id: 'trophyBoard',
      kind: 'trophyBoard',
      x: 9.5,
      z: 6.5,
      turn: -0.3,
      reason: 'ten beasts beaten',
    });
  if (state.earned >= 500)
    out.push({ id: 'awning', kind: 'awning', x: 15.5, z: -9, reason: '500 coins earned' });
  if (parts >= 10)
    out.push({ id: 'lanterns', kind: 'lanterns', x: 0, z: -2, reason: 'ten parts in the Clock' });
  if (state.day >= 10)
    out.push({ id: 'picnic', kind: 'picnic', x: 24, z: 10.5, turn: 0.3, reason: 'ten days out' });
  if (parts >= 20)
    out.push({ id: 'kites', kind: 'kites', x: -24, z: 8, reason: 'the Clock half full' });
  // A statue by the Clock for every section whose parts are all home.
  CAMPAIGN_SECTIONS.forEach((section, i) => {
    const finished =
      section.id === state.section ? state.finished : (state.others[section.id]?.finished ?? null);
    if (section.parts.length === 0 || finished === null) return;
    out.push({
      id: `statue-${section.id}`,
      kind: 'statue',
      // Either side of the Clock's door, three to a side.
      x: STATUE_X[i % STATUE_X.length],
      z: -20.5,
      colour: SECTION_COLOURS[i % SECTION_COLOURS.length],
      reason: `${section.name} restored`,
    });
  });
  return out;
}
