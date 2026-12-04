import { fitGrowth, type CampaignState } from '../campaign/campaign';
import { levelOf } from '../campaign/homeBase';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';

/**
 * The pod garden beside the Warden's cottage (ROADMAP E2): beds where a cutting from any kind
 * in the Kiln is planted and, a couple of days later, has grown into a pod ready to pick: a new
 * Sproutling of that kind for the Kiln. A slow, steady way to grow the squad at home, and more
 * beds with every level of the Nursery.
 */

export interface GardenBed {
  kind: SproutKind;
  /** The day it was planted. */
  planted: number;
}

/** Days from planting to a pod ready to pick. */
export const GARDEN_DAYS = 2;
/** Beds before the Nursery; each of its levels adds one. */
export const GARDEN_BEDS = 3;

/** How many beds the garden has. */
export function gardenSize(state: CampaignState): number {
  return GARDEN_BEDS + levelOf(state.buildings, 'nursery');
}

/** How far a bed has come, 0 (just planted) to 1 (ready to pick). */
export function ripeness(state: CampaignState, bed: GardenBed): number {
  return Math.min(1, Math.max(0, (state.day - bed.planted) / GARDEN_DAYS));
}

/** The kinds a cutting can be taken from: those in the Kiln. */
export function cuttings(state: CampaignState): SproutKind[] {
  return SPROUT_KINDS.filter((kind) => state.stock[kind] > 0);
}

/** Plants a cutting in an empty bed. Unchanged if the bed is taken or the kind not to hand. */
export function plantBed(state: CampaignState, index: number, kind: SproutKind): CampaignState {
  if (index < 0 || index >= gardenSize(state) || state.garden[index]) return state;
  if (!cuttings(state).includes(kind)) return state;
  const garden = [...state.garden];
  while (garden.length <= index) garden.push(null);
  garden[index] = { kind, planted: state.day };
  return { ...state, garden };
}

/** Picks a ripe pod: one more Sproutling of its kind in the Kiln, and the bed free again. */
export function pickBed(state: CampaignState, index: number): CampaignState {
  const bed = state.garden[index];
  if (!bed || ripeness(state, bed) < 1) return state;
  const garden = [...state.garden];
  garden[index] = null;
  const stock = { ...state.stock, [bed.kind]: state.stock[bed.kind] + 1 };
  return { ...state, garden, stock, growth: fitGrowth(stock, state.growth) };
}

/** Reads the garden from a save, keeping only well-formed beds. */
export function parseGarden(raw: unknown): (GardenBed | null)[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).map((bed) => {
    if (typeof bed !== 'object' || bed === null) return null;
    const { kind, planted } = bed as { kind?: unknown; planted?: unknown };
    if (!SPROUT_KINDS.includes(kind as SproutKind) || typeof planted !== 'number') return null;
    return { kind: kind as SproutKind, planted: Math.max(0, Math.floor(planted)) };
  });
}
