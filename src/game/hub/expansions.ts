import type { Box, Point } from '../navigation/NavGrid';
import { allPartsHome, type CampaignState } from '../campaign/campaign';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';

/**
 * The home base grows (I3): it starts on the grounds by the lake, and three more places are
 * reached by building the way there with spare parts brought home. Any order will do.
 *
 *   the pond island: a bridge from the Banner Green over the pond;
 *   the hill garden: a lift up the cliff behind the Yards, above the fog;
 *   the Clock's crown: stairs up the inside of the tower to its top.
 *
 * Spare parts are what comes home with every relic: its crate, its straps and its packing.
 * They land on the dock by the pier, and build the ways. Each new place has a small event to
 * make it safe the first time the Warden goes up. Plain data and pure functions.
 */

export type ExpansionId = 'island' | 'hill' | 'tower';
export const EXPANSION_IDS: readonly ExpansionId[] = ['island', 'hill', 'tower'];

export interface Expansion {
  id: ExpansionId;
  /** What is built to reach it. */
  way: 'bridge' | 'lift' | 'stairs';
  /** Spare parts it takes to build the way. */
  spares: number;
  /** Clock parts home before the way can be built (what is learnt on the way). */
  parts: number;
  /** Where the way stands on the grounds: solid, and drawn there. */
  box: Box;
  /** Where the Warden stands to use it. */
  at: Point;
}

export const EXPANSIONS: Record<ExpansionId, Expansion> = {
  island: {
    id: 'island',
    way: 'bridge',
    spares: 12,
    parts: 0,
    box: { x: 0, z: 45.5, w: 3, d: 5 },
    at: { x: 0, z: 41.6 },
  },
  hill: {
    id: 'hill',
    way: 'lift',
    spares: 12,
    parts: 6,
    box: { x: 64.5, z: -33, w: 4, d: 4 },
    at: { x: 64.5, z: -29.4 },
  },
  tower: {
    id: 'tower',
    way: 'stairs',
    spares: 12,
    parts: 12,
    box: { x: -6.4, z: -23.5, w: 2.6, d: 3 },
    at: { x: -6.4, z: -20.4 },
  },
};

/** The home's growth as saved: spare parts on the dock, the ways built, the places made safe. */
export interface HomeGrounds {
  spares: number;
  ways: ExpansionId[];
  safe: ExpansionId[];
}

const EMPTY: HomeGrounds = { spares: 0, ways: [], safe: [] };

/** The grounds' growth on a story (none yet on a new one). */
export function groundsOf(state: Pick<CampaignState, 'grounds'>): HomeGrounds {
  return state.grounds ?? EMPTY;
}

export const wayBuilt = (state: Pick<CampaignState, 'grounds'>, id: ExpansionId) =>
  groundsOf(state).ways.includes(id);
export const placeSafe = (state: Pick<CampaignState, 'grounds'>, id: ExpansionId) =>
  groundsOf(state).safe.includes(id);

/** Why a way cannot be built yet, or null if it can. */
export type WayBlock = { need: 'spares'; short: number } | { need: 'parts'; short: number };

export function cannotBuildWay(state: CampaignState, id: ExpansionId): WayBlock | null {
  const spec = EXPANSIONS[id];
  const parts = allPartsHome(state);
  if (parts < spec.parts) return { need: 'parts', short: spec.parts - parts };
  const spares = groundsOf(state).spares;
  if (spares < spec.spares) return { need: 'spares', short: spec.spares - spares };
  return null;
}

/** Builds the way to a place, paying its spare parts, if it can be had. */
export function buildWay(state: CampaignState, id: ExpansionId): CampaignState {
  if (wayBuilt(state, id) || cannotBuildWay(state, id)) return state;
  const grounds = groundsOf(state);
  return {
    ...state,
    grounds: {
      ...grounds,
      spares: grounds.spares - EXPANSIONS[id].spares,
      ways: [...grounds.ways, id],
    },
  };
}

/** The place's event is done: it is safe for good. */
export function makeSafe(state: CampaignState, id: ExpansionId): CampaignState {
  if (!wayBuilt(state, id) || placeSafe(state, id)) return state;
  const grounds = groundsOf(state);
  return { ...state, grounds: { ...grounds, safe: [...grounds.safe, id] } };
}

/** Spare parts landed on the dock: a day's relics, each with its crate. */
export function addSpares(state: Pick<CampaignState, 'grounds'>, count: number): HomeGrounds {
  const grounds = groundsOf(state);
  return { ...grounds, spares: grounds.spares + Math.max(0, count) };
}

/**
 * Relics already home on a story saved before the grounds grew: every treasure done that is
 * not a part of the Clock, in every section. Their spare parts are on the dock waiting.
 */
export function relicsHome(state: Pick<CampaignState, 'section' | 'done' | 'others'>): number {
  let count = 0;
  for (const section of CAMPAIGN_SECTIONS) {
    const done = section.id === state.section ? state.done : (state.others[section.id]?.done ?? []);
    const parts = new Set(section.parts);
    for (const key of done) {
      if (key.startsWith('treasure:') && !parts.has(key.slice('treasure:'.length))) count++;
    }
  }
  return count;
}

/** Reads a stored growth of the grounds. */
export function parseGrounds(value: unknown): HomeGrounds | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const ids = (list: unknown) =>
    Array.isArray(list)
      ? EXPANSION_IDS.filter((id) => (list as unknown[]).includes(id))
      : ([] as ExpansionId[]);
  const ways = ids(raw.ways);
  const spares =
    typeof raw.spares === 'number' && Number.isFinite(raw.spares)
      ? Math.max(0, Math.floor(raw.spares))
      : 0;
  return { spares, ways, safe: ids(raw.safe).filter((id) => ways.includes(id)) };
}

/** How many crates the dock shows for so many spare parts: a few, then a heap. */
export function dockCrates(spares: number): number {
  return Math.min(16, Math.ceil(spares / 2));
}
