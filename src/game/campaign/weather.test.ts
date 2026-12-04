import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { dayField, newCampaign, switchSection } from './campaign';
import { FROSTGLASS_OBSERVATORY } from './observatory';
import { SUNKEN_ORCHARD } from './orchard';
import { RAIN_RISE, THAW_AT, weatherFor, withWeather } from './weather';
import { NO_INPUT } from '../commands/input';

beforeAll(async () => {
  await initPhysics();
});

describe('the day’s weather', () => {
  it('is clear on the first day, fixed for a day, and varies over days', () => {
    expect(weatherFor('orchard', 1)).toBe('clear');
    expect(weatherFor('orchard', 7)).toBe(weatherFor('orchard', 7));
    const days = new Set(Array.from({ length: 30 }, (_, i) => weatherFor('orchard', i + 2)));
    expect(days.has('rain')).toBe(true);
    expect(days.size).toBeGreaterThan(1);
    const observatory = new Set(
      Array.from({ length: 30 }, (_, i) => weatherFor('observatory', i + 2)),
    );
    expect(observatory.has('frost')).toBe(true);
    expect(observatory.has('rain')).toBe(false);
  });

  it('rain raises the water: a shallow margin becomes deep', () => {
    const level = (spec: typeof SUNKEN_ORCHARD) =>
      new Simulation(defineLevel({ ...spec, gates: [] }), { story: true });
    // The overflow channel is a wade on a dry day.
    const dry = level(SUNKEN_ORCHARD);
    expect(dry.inWater(42, 0)).toBe(false);
    const wet = level(withWeather(SUNKEN_ORCHARD, 'rain'));
    expect(wet.level.waterRise).toBe(RAIN_RISE);
    // The shore stays put: dry ground beside the channel is still dry.
    expect(wet.surfaceAt(30, 7)).toBeNull();
    expect(wet.inWater(42, 0)).toBe(true);
  });

  it('frost freezes the ponds to everyone until the thaw', () => {
    const sim = new Simulation(defineLevel(withWeather(FROSTGLASS_OBSERVATORY, 'frost')), {
      story: true,
    });
    expect(sim.frozen).toBe(true);
    const cell = sim.wadeNav.cellIndexAt(-120, 90);
    expect(Number.isFinite(sim.wadeKilnField.dist[cell])).toBe(false);
    while (sim.elapsed < THAW_AT + 0.1 && !sim.ended) sim.step(NO_INPUT);
    expect(sim.frozen).toBe(false);
    expect(Number.isFinite(sim.wadeKilnField.dist[cell])).toBe(true);
  });

  it('the story’s day field carries the day’s weather', () => {
    const state = switchSection(newCampaign(), 'orchard');
    let day = 1;
    while (weatherFor('orchard', day + 1) !== 'rain') day++;
    const field = dayField({ ...state, day }).level;
    expect(field.weather).toBe('rain');
  });
});
