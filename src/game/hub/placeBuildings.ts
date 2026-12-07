import type { CampaignState } from '../campaign/campaign';
import { groundsOf, placeSafe, type ExpansionId } from './expansions';

/**
 * Each new place's own building (I3): a plot with a choice of two, one up at a time. Built
 * with coins and spare parts; the other can go up instead later, for its own price. Each does
 * something for the home every night, never on the field (the days play the same):
 *
 *   Pond Island: a fish weir (coins with every homecoming) or a boat shed (a spare part a day).
 *   The Hill Garden: a beehive (more of the smallest grow overnight) or an herb terrace (more of
 *     the day's lost find the way back).
 *   The Clock's crown: a workbench (each Clock part home brings spare parts) or a cradle loft
 *     (the Nursery raises one more a night).
 */

export type PlaceBuildingId =
  'weir' | 'boatShed' | 'beehive' | 'herbTerrace' | 'workbench' | 'cradleLoft';

export interface PlaceBuilding {
  id: PlaceBuildingId;
  place: ExpansionId;
  name: string;
  text: string;
  /** What it does, in a line. */
  effect: string;
  coins: number;
  spares: number;
}

export const PLACE_BUILDINGS: Record<PlaceBuildingId, PlaceBuilding> = {
  weir: {
    id: 'weir',
    place: 'island',
    name: 'The fish weir',
    text: 'Stakes and wicker across the island’s shallows. Tindle buys whatever it catches.',
    effect: '+15 coins with every homecoming',
    coins: 120,
    spares: 4,
  },
  boatShed: {
    id: 'boatShed',
    place: 'island',
    name: 'The boat shed',
    text: 'The old boat, mended, and someone to row it round the lake for what washes up.',
    effect: '+1 spare part with every homecoming',
    coins: 120,
    spares: 4,
  },
  beehive: {
    id: 'beehive',
    place: 'hill',
    name: 'The beehive',
    text: 'Above the fog the flowers never close. The bees bring the Nectar Garden more than it can.',
    effect: '2 more of the smallest grow a day overnight',
    coins: 160,
    spares: 6,
  },
  herbTerrace: {
    id: 'herbTerrace',
    place: 'hill',
    name: 'The herb terrace',
    text: 'Feverfew, comfrey and a mint that smells like rain. The Rest Ward sends up for it nightly.',
    effect: '1 more of the day’s lost finds the way back',
    coins: 160,
    spares: 6,
  },
  workbench: {
    id: 'workbench',
    place: 'tower',
    name: 'The clockmaker’s bench',
    text: 'Under the great bell, where the Clock’s own tools were kept. Every part fitted leaves offcuts.',
    effect: '+2 spare parts with each Clock part home',
    coins: 200,
    spares: 8,
  },
  cradleLoft: {
    id: 'cradleLoft',
    place: 'tower',
    name: 'The cradle loft',
    text: 'A warm loft round the bell’s chimney, where the Nursery’s newest sleep to its ticking.',
    effect: 'The Nursery raises 1 more each night',
    coins: 200,
    spares: 8,
  },
};

/** The two a place can have, in order. */
export const PLACE_CHOICES: Record<ExpansionId, readonly [PlaceBuildingId, PlaceBuildingId]> = {
  island: ['weir', 'boatShed'],
  hill: ['beehive', 'herbTerrace'],
  tower: ['workbench', 'cradleLoft'],
};

/** The building up at a place, if any. */
export function placeBuilding(
  state: Pick<CampaignState, 'grounds'>,
  place: ExpansionId,
): PlaceBuildingId | null {
  return groundsOf(state).built?.[place] ?? null;
}

const has = (state: Pick<CampaignState, 'grounds'>, id: PlaceBuildingId) =>
  placeBuilding(state, PLACE_BUILDINGS[id].place) === id;

/** Why a place's building cannot go up, or null if it can. */
export type PlaceBuildBlock = 'unsafe' | 'built' | 'coins' | 'spares';

export function cannotBuildAtPlace(
  state: CampaignState,
  id: PlaceBuildingId,
): PlaceBuildBlock | null {
  const spec = PLACE_BUILDINGS[id];
  if (!placeSafe(state, spec.place)) return 'unsafe';
  if (has(state, id)) return 'built';
  if (state.money < spec.coins) return 'coins';
  if (groundsOf(state).spares < spec.spares) return 'spares';
  return null;
}

/** Puts a building up at its place, in place of the other if that was there. */
export function buildAtPlace(state: CampaignState, id: PlaceBuildingId): CampaignState {
  if (cannotBuildAtPlace(state, id)) return state;
  const spec = PLACE_BUILDINGS[id];
  const grounds = groundsOf(state);
  return {
    ...state,
    money: state.money - spec.coins,
    grounds: {
      ...grounds,
      spares: grounds.spares - spec.spares,
      built: { ...grounds.built, [spec.place]: id },
    },
  };
}

/** What the places' buildings do for the home each night. */
export interface PlaceBonus {
  /** Coins with every homecoming. */
  coins: number;
  /** Spare parts with every homecoming, and with each Clock part home. */
  spares: number;
  sparesPerPart: number;
  /** More fed by the Nectar Garden, brought back by the Rest Ward, raised by the Nursery. */
  fed: number;
  recovered: number;
  nursed: number;
}

export function placeBonus(state: Pick<CampaignState, 'grounds'>): PlaceBonus {
  return {
    coins: has(state, 'weir') ? 15 : 0,
    spares: has(state, 'boatShed') ? 1 : 0,
    sparesPerPart: has(state, 'workbench') ? 2 : 0,
    fed: has(state, 'beehive') ? 2 : 0,
    recovered: has(state, 'herbTerrace') ? 1 : 0,
    nursed: has(state, 'cradleLoft') ? 1 : 0,
  };
}

const IDS = Object.keys(PLACE_BUILDINGS) as PlaceBuildingId[];

/** Reads the stored buildings of the places: only one of a place's own two at each. */
export function parsePlaceBuilt(
  value: unknown,
): Partial<Record<ExpansionId, PlaceBuildingId>> | null {
  if (typeof value !== 'object' || value === null) return null;
  const built: Partial<Record<ExpansionId, PlaceBuildingId>> = {};
  for (const [place, id] of Object.entries(value as Record<string, unknown>)) {
    if (typeof id !== 'string' || !IDS.includes(id as PlaceBuildingId)) continue;
    const spec = PLACE_BUILDINGS[id as PlaceBuildingId];
    if (spec.place === place) built[spec.place] = spec.id;
  }
  return Object.keys(built).length > 0 ? built : null;
}
