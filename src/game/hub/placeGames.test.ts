import { describe, expect, it } from 'vitest';
import { newCampaign, parseCampaign } from '../campaign/campaign';
import {
  BED_Y,
  BEDS_X,
  bellTune,
  GRAZER_EVENT,
  GRAZER_GAME,
  GrazerField,
  grazerFlight,
  judgeBells,
  meterAt,
  placeBest,
  settlePlaceGame,
  skipsFor,
  SKIP_WINDOW,
  TOO_HARD,
  touchdowns,
} from './placeGames';

describe('skip stones', () => {
  it('swings the meter up and back', () => {
    expect(meterAt(0)).toBe(0);
    expect(meterAt(0.8)).toBeCloseTo(1);
    expect(meterAt(1.6)).toBeCloseTo(0);
  });

  it('skips once with no taps, and once more for each touch caught', () => {
    const power = 0.8;
    const times = touchdowns(power);
    expect(skipsFor(power, [])).toBe(1);
    expect(skipsFor(power, [times[1]])).toBe(2);
    expect(skipsFor(power, [times[1] + SKIP_WINDOW * 0.9, times[2] - 0.05, times[3]])).toBe(4);
    expect(skipsFor(power, times.slice(1))).toBe(times.length);
  });

  it('sinks the stone at the first touch missed', () => {
    const times = touchdowns(0.8);
    expect(skipsFor(0.8, [times[1], times[3]])).toBe(2);
    expect(skipsFor(0.8, [times[1] + SKIP_WINDOW + 0.05])).toBe(1);
  });

  it('wastes a tap too early and still catches the touch with the next', () => {
    const times = touchdowns(0.8);
    expect(skipsFor(0.8, [times[1] - 0.4, times[1]])).toBe(2);
  });

  it('gets nothing from too hard or too soft a throw', () => {
    expect(skipsFor(TOO_HARD + 0.02, [])).toBe(0);
    expect(skipsFor(0.1, [])).toBe(0);
  });

  it('gives a better throw longer hops', () => {
    expect(touchdowns(0.85)[0]).toBeGreaterThan(touchdowns(0.4)[0]);
  });
});

/** Throws at every grazer coming, leading it by its flight, as a steady hand would. */
function play(field: GrazerField, aim: boolean): void {
  const dt = 1 / 30;
  let cooldown = 0;
  for (let i = 0; i < 30 * 200 && !field.over; i++) {
    field.step(dt);
    cooldown -= dt;
    if (!aim || cooldown > 0) continue;
    const target = field.grazers.find((g) => g.state === 'come' && g.y > 0.05);
    if (!target) continue;
    const lead = grazerFlight(target.x, target.y) * target.pace;
    field.throwAt(target.x, target.y + lead);
    cooldown = 0.35;
  }
}

describe('guard the beds', () => {
  it('loses every bed left alone', () => {
    const field = new GrazerField(GRAZER_EVENT, 7);
    play(field, false);
    expect(field.over).toBe(true);
    expect(field.bedsLeft).toBe(0);
    expect(field.won).toBe(false);
  });

  it('is won by a steady hand, every grazer sent off', () => {
    const field = new GrazerField(GRAZER_EVENT, 7);
    play(field, true);
    expect(field.won).toBe(true);
    expect(field.sentOff).toBe(GRAZER_EVENT.count);
    expect(field.score).toBe(GRAZER_EVENT.count * 10 + BEDS_X.length * 15);
  });

  it('sends a grazer off with two hits, knocked back by each', () => {
    const field = new GrazerField(GRAZER_GAME, 3);
    while (field.grazers.length === 0) field.step(0.05);
    const g = field.grazers[0];
    g.y = 0.5;
    const hit = () => {
      field.throwAt(g.x, g.y);
      const until = field.time + grazerFlight(g.x, g.y) + 0.01;
      // Hold it still while the Sproutling flies.
      const pace = g.pace;
      g.pace = 0;
      while (field.time < until) field.step(0.01);
      g.pace = pace;
    };
    hit();
    expect(g.hits).toBe(1);
    expect(g.y).toBeLessThan(0.5);
    expect(g.state).toBe('come');
    hit();
    expect(g.state).toBe('off');
    expect(field.sentOff).toBe(1);
  });

  it('plays the same for the same seed', () => {
    const a = new GrazerField(GRAZER_GAME, 11);
    const b = new GrazerField(GRAZER_GAME, 11);
    for (let i = 0; i < 200; i++) {
      a.step(0.05);
      b.step(0.05);
    }
    expect(a.grazers.map((g) => g.x)).toEqual(b.grazers.map((g) => g.x));
  });

  it('keeps the grazers walking towards the beds', () => {
    const field = new GrazerField(GRAZER_GAME, 5);
    while (field.grazers.length === 0) field.step(0.05);
    const g = field.grazers[0];
    const y = g.y;
    field.step(0.5);
    expect(g.y).toBeGreaterThan(y);
    expect(g.y).toBeLessThan(BED_Y);
  });
});

describe('ring the bells', () => {
  it('makes the same tune from the same seed, never one bell three times running', () => {
    const tune = bellTune(42);
    expect(bellTune(42)).toEqual(tune);
    for (let i = 2; i < tune.length; i++)
      expect(tune[i] === tune[i - 1] && tune[i] === tune[i - 2]).toBe(false);
  });

  it('judges the bells rung against the round’s tune', () => {
    const tune = [0, 1, 2, 3, 0];
    expect(judgeBells(tune, 0, [0])).toBe('going');
    expect(judgeBells(tune, 0, [0, 1])).toBe('done');
    expect(judgeBells(tune, 1, [0, 1])).toBe('going');
    expect(judgeBells(tune, 1, [0, 2])).toBe('wrong');
  });
});

describe('the place games’ bests', () => {
  it('keeps the best, and pays a medal’s coins only the first time', () => {
    const state = newCampaign();
    const first = settlePlaceGame(state, 'bells', 7);
    expect(placeBest(first.state, 'bells')).toBe(7);
    expect(first.coins).toBe(15 + 30);
    expect(first.newMedal?.id).toBe('silver');
    const again = settlePlaceGame(first.state, 'bells', 5);
    expect(placeBest(again.state, 'bells')).toBe(7);
    expect(again.coins).toBe(0);
    expect(again.newMedal).toBeNull();
  });

  it('saves and loads the bests', () => {
    const state = settlePlaceGame(newCampaign(), 'stones', 20).state;
    const loaded = parseCampaign(JSON.parse(JSON.stringify(state)));
    expect(loaded && placeBest(loaded, 'stones')).toBe(20);
    expect(loaded && placeBest(loaded, 'grazers')).toBe(0);
  });
});
