import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { MODES } from '../modes/modes';
import {
  dayField,
  goneKey,
  newCampaign,
  parseCampaign,
  returns,
  setOff,
  settleDay,
  sunsetFates,
  type CampaignState,
} from './campaign';
import { CAMPAIGN_SECTIONS } from './sections';
import { DUSK, duskOpen } from './dusk';

beforeAll(async () => {
  await initPhysics();
});

/** A story some days in, in the Quad, with one small beast beaten the day before. */
function later(day: number, extra: Partial<CampaignState> = {}) {
  const base = newCampaign();
  const level = CAMPAIGN_SECTIONS[0].level;
  const index = level.enemies.findIndex(returns);
  const state: CampaignState = {
    ...base,
    tutorial: 'done',
    day,
    done: [`enemy:${index}`],
    wear: { [goneKey(`enemy:${index}`)]: day },
    ...extra,
  };
  return { state, index };
}

describe('a dusk run (L8)', () => {
  it('opens after the first days and then waits between runs', () => {
    expect(duskOpen(later(DUSK.fromDay - 2).state)).toBe(false);
    expect(duskOpen(later(DUSK.fromDay - 1).state)).toBe(true);
    expect(duskOpen({ ...later(20).state, tutorial: 'pending' })).toBe(false);
    expect(duskOpen(later(20, { lastDusk: 20 }).state)).toBe(false);
    expect(duskOpen(later(20, { lastDusk: 20 - DUSK.gap }).state)).toBe(true);
  });

  it('is chosen on setting off, only when open', () => {
    const { state } = later(10);
    expect(setOff(state, state.section, [], true).dusk).toBe(true);
    expect(setOff(state, state.section, [], false).dusk).toBe(false);
    expect(setOff(later(1).state, state.section, [], true).dusk).toBe(false);
  });

  it('is short and fierce, with every beaten beast back and the Glowcaps up and worth more', () => {
    const { state, index } = later(10);
    const plain = dayField(state);
    expect(plain.origin.enemies).not.toContain(index);
    const dusk = dayField({ ...state, dusk: true });
    expect(dusk.level.dusk).toBe(true);
    expect(dusk.level.difficulty).toBe('hard');
    expect(dusk.level.dayLength).toBe(Math.round(plain.level.dayLength * DUSK.length));
    expect(dusk.origin.enemies).toContain(index);
    const blooms = plain.level.blooms ?? [];
    expect(blooms.length).toBeGreaterThan(0);
    dusk.level.blooms?.forEach((bloom, i) => {
      expect(bloom.at).toBe(0);
      expect(bloom.weight).toBe(blooms[i].weight * DUSK.glowcapWeight);
    });
  });

  it('at nightfall only the safe rings count, and the next is days away', () => {
    const { state } = later(10, { dusk: true });
    const field = dayField(state);
    const sim = new Simulation(field.level, {
      endsWhen: MODES.campaign.endsWhen,
      growth: MODES.campaign.growth,
    });
    const [entity, worker] = [...sim.workers.entries()][0];
    worker.state = 'follow';
    const at = sim.transforms.require(entity);
    at.x = field.level.kiln.x + 70;
    at.z = field.level.kiln.z;
    expect(sunsetFates(state, sim).get(entity)).toBe('left');
    expect(sunsetFates({ ...state, dusk: false }, sim).get(entity)).toBe('safe');
    expect(sunsetFates({ ...state, difficulty: 'relaxed' }, sim).get(entity)).toBe('left');
    sim.ended = 'timeUp';
    const settled = settleDay(state, field, sim).state;
    expect(settled.dusk).toBe(false);
    expect(settled.lastDusk).toBe(11);
    expect(duskOpen(settled)).toBe(false);
    // Kept through a save, and through the next ordinary day.
    expect(parseCampaign(JSON.parse(JSON.stringify(settled)))?.lastDusk).toBe(11);
    sim.dispose();
  });
});
