import { describe, expect, it } from 'vitest';
import {
  affords,
  build,
  feed,
  homecoming,
  newHollow,
  parseHollow,
  rest,
  sing,
  upgrade,
} from './hollow';
import { DOOR_SPOTS, ROOM_H, ROOMS, startRun, stepRun, takeDoor, type RunState } from './run';

describe('the hollow', () => {
  it('starts with two Glimmers, a little food and moss', () => {
    const hollow = newHollow(3);
    expect(hollow.flock).toHaveLength(2);
    // Two different Glimmers, not two of a kind.
    expect(hollow.flock[0].trait).not.toBe(hollow.flock[1].trait);
    expect(hollow.food).toBeGreaterThan(0);
    expect(parseHollow(JSON.parse(JSON.stringify(hollow)))).toEqual(hollow);
    expect(parseHollow({ v: 2 })).toBeNull();
  });

  it('feeds the hungriest first, one mushroom each, and sings once a night for glow', () => {
    let hollow = newHollow(3);
    hollow = {
      ...hollow,
      flock: hollow.flock.map((g, i) => ({ ...g, hunger: i === 0 ? 10 : 50 })),
    };
    const fed = feed({ ...hollow, food: 1 });
    expect(fed.food).toBe(0);
    expect(fed.flock[0].hunger).toBeGreaterThan(10);
    expect(fed.flock[1].hunger).toBe(50);
    const sung = sing(hollow);
    expect(sung.glow).toBeGreaterThan(0);
    expect(sing(sung)).toBe(sung);
  });

  it('loses a Glimmer left hungry or forlorn overnight, and keeps one looked after', () => {
    let hollow = newHollow(3);
    hollow = {
      ...hollow,
      flock: [
        { ...hollow.flock[0], hunger: 5, trait: 'cheerful' },
        { ...hollow.flock[1], hunger: 90, cheer: 90, trait: 'cheerful' },
      ],
      built: { ...hollow.built, beds: 2 },
    };
    const morning = rest(hollow);
    expect(morning.day).toBe(hollow.day + 1);
    expect(morning.flock).toHaveLength(1);
    expect(morning.log[0]).toContain('drifted away');
    expect(morning.sung).toBe(false);
  });

  it('builds and upgrades only what it can afford', () => {
    const poor = { ...newHollow(3), moss: 0, glow: 0 };
    expect(affords(poor, 'bed')).toBe(false);
    expect(build(poor, 'bed')).toBe(poor);
    const rich = { ...poor, moss: 20, glow: 20 };
    const built = build(build(rich, 'garden'), 'lantern');
    expect(built.built.gardens).toBe(1);
    expect(built.built.lanterns).toBe(1);
    expect(upgrade(rich, 'reach').upgrades.reach).toBe(1);
    // Gardens grow mushrooms and lanterns glow, every night.
    const morning = rest(built);
    expect(morning.food).toBe(built.food + 2);
    expect(morning.glow).toBe(built.glow + 2);
  });

  it('brings a run home, freed Glimmers and all, and only half of it after a fall', () => {
    const hollow = newHollow(3);
    const haul = { food: 4, moss: 6, freed: 2, cleared: true };
    const home = homecoming(hollow, haul, false, 11);
    expect(home.flock).toHaveLength(4);
    expect(home.food).toBe(hollow.food + 4);
    expect(home.won).toBe(1);
    const fell = homecoming(hollow, haul, true, 11);
    expect(fell.flock).toHaveLength(2);
    expect(fell.moss).toBe(hollow.moss + 3);
  });
});

describe('the Gloomwood', () => {
  /** Plays a run by a simple rule: swing whenever a shade is near, else head for the goal. */
  function play(run: RunState): RunState {
    for (let t = 0; t < 60 * 240 && !run.over; t++) {
      const near = run.shades.some((s) => Math.hypot(s.x - run.x, s.y - run.y) < run.reach);
      let goal: { x: number; y: number } | null =
        run.shades[0] ?? run.pickups[0] ?? run.cage ?? null;
      if (!goal && run.doors) goal = DOOR_SPOTS[0];
      const mx = goal ? goal.x - run.x : 0;
      const my = goal ? goal.y - run.y : 0;
      stepRun(run, { mx, my, swing: near }, 1 / 60);
      takeDoor(run);
    }
    return run;
  }

  it('is five rooms, and a careful Wick clears them and frees the caged Glimmer', () => {
    const run = play(startRun(42, { reach: 2, hearts: 6 }, 0));
    expect(run.over).toBe('won');
    expect(run.room).toBe(ROOMS - 1);
    expect(run.haul.freed).toBeGreaterThanOrEqual(1);
    expect(run.haul.cleared).toBe(true);
  });

  it('ends when Wick runs out of hearts', () => {
    const run = startRun(7, { reach: 0, hearts: 0 }, 2);
    // Standing still among the shades, never swinging.
    for (let t = 0; t < 60 * 120 && !run.over; t++)
      stepRun(run, { mx: 0, my: 0, swing: false }, 1 / 60);
    expect(run.over).toBe('fell');
    expect(run.hearts).toBe(0);
  });

  it('puts a Gloom Warden at the end of every third run', () => {
    const run = startRun(5, { reach: 3, hearts: 9 }, 2);
    run.room = ROOMS - 2;
    run.shades = [];
    stepRun(run, { mx: 0, my: 0, swing: false }, 1 / 60);
    expect(run.doors).not.toBeNull();
    run.x = DOOR_SPOTS[0].x;
    run.y = DOOR_SPOTS[0].y;
    expect(takeDoor(run)).toBe(true);
    expect(run.shades.some((s) => s.kind === 'warden')).toBe(true);
    expect(run.y).toBe(ROOM_H / 2);
  });
});
