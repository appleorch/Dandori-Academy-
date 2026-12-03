import { describe, expect, it } from 'vitest';
import {
  choices,
  chooseBoon,
  enter,
  makeMap,
  startCrusade,
  stepRoom,
  type Crusade,
} from './crusade';
import {
  assign,
  BUILD_COSTS,
  buildAt,
  canBuild,
  canRite,
  chooseDoctrine,
  doctrineWaiting,
  gather,
  holdRite,
  homecoming,
  newWorld,
  parseWorld,
  shrineTier,
  stepWorld,
} from './world';

const idle = { mx: 0, my: 0, attack: false, roll: false, bolt: false };

describe('the hollow', () => {
  it('starts with two different Glimmers at work, and survives a save', () => {
    const world = newWorld(3);
    expect(world.flock).toHaveLength(2);
    expect(world.flock.map((g) => g.job)).toEqual(['forage', 'light']);
    expect(parseWorld(JSON.parse(JSON.stringify(world)))).toEqual(world);
    expect(parseWorld({ v: 1 })).toBeNull();
  });

  it('works through the day: moss foraged, glow at the Shrine, and the days go by', () => {
    const world = newWorld(3);
    const moss = world.moss;
    for (let t = 0; t < 60 * 200; t++) stepWorld(world, 1 / 20);
    expect(world.day).toBeGreaterThan(1);
    expect(world.moss).toBeGreaterThan(moss);
    expect(world.shrineGlow).toBeGreaterThan(0);
  });

  it('loses a Glimmer left starving and glum', () => {
    const world = newWorld(3);
    world.food = 0;
    world.structures = world.structures.filter((s) => s.kind !== 'pot');
    for (const g of world.flock) {
      g.hunger = 0;
      g.cheer = 0;
    }
    for (let t = 0; t < 20 * 90; t++) stepWorld(world, 1 / 20);
    expect(world.flock.length).toBeLessThan(2);
  });

  it('gathers glow, climbs Shrine tiers and offers a doctrine at each', () => {
    const world = newWorld(3);
    expect(doctrineWaiting(world)).toBeNull();
    world.shrineGlow = 30;
    gather(world);
    expect(world.glow).toBe(30);
    expect(shrineTier(world)).toBe(1);
    const offer = doctrineWaiting(world);
    expect(offer).not.toBeNull();
    chooseDoctrine(world, offer?.[0] ?? 'sharedTable');
    expect(world.doctrines).toHaveLength(1);
    expect(doctrineWaiting(world)).toBeNull();
  });

  it('holds each rite once a day, if it can pay', () => {
    const world = newWorld(3);
    world.glow = 100;
    world.food = 50;
    for (const g of world.flock) g.hunger = 10;
    expect(canRite(world, 'feast')).toBe(true);
    holdRite(world, 'feast');
    expect(world.flock.every((g) => g.hunger === 100)).toBe(true);
    expect(canRite(world, 'feast')).toBe(false);
    const level = world.flock[0].level;
    holdRite(world, 'bonfire');
    expect(world.flock[0].level).toBe(level + 1);
  });

  it('builds only on clear ground and with the moss for it', () => {
    const world = newWorld(3);
    world.moss = BUILD_COSTS.bed.moss;
    const shrine = world.structures[0];
    expect(canBuild(world, 'bed', shrine.x, shrine.y)).toBe(false);
    expect(canBuild(world, 'bed', 4, 15)).toBe(true);
    buildAt(world, 'bed', 4, 15);
    expect(world.structures.some((s) => s.kind === 'bed')).toBe(true);
    expect(world.moss).toBe(0);
    assign(world, world.flock[0].id, 'tend');
    expect(world.flock[0].job).toBe('tend');
  });

  it('brings a run home: freed Glimmers, a beaten keeper opens the next region, a fall keeps half', () => {
    const haul = { food: 4, moss: 6, glow: 10, freed: 2, boss: true };
    const won = homecoming(newWorld(3), haul, false, 0);
    expect(won.flock).toHaveLength(4);
    expect(won.regions).toBe(2);
    expect(won.bosses).toBe(1);
    const base = newWorld(3);
    const fell = homecoming(newWorld(3), haul, true, 0);
    expect(fell.flock).toHaveLength(2);
    expect(fell.moss).toBe(base.moss + 3);
    expect(fell.regions).toBe(1);
  });
});

describe('the Gloomwood', () => {
  it('maps four layers and a keeper, every node reachable', () => {
    for (let seed = 1; seed < 30; seed++) {
      const map = makeMap(seed);
      expect(map).toHaveLength(5);
      expect(map[4][0].kind).toBe('boss');
      for (let l = 1; l < map.length; l++) {
        map[l].forEach((_, j) => expect(map[l - 1].some((n) => n.links.includes(j))).toBe(true));
      }
    }
  });

  /** Swings at the nearest shade, rolling away from any strike being wound up. */
  function fight(c: Crusade): void {
    for (let t = 0; t < 60 * 120 && c.phase === 'room'; t++) {
      const target = c.enemies.reduce((a, b) =>
        Math.hypot(a.x - c.x, a.y - c.y) < Math.hypot(b.x - c.x, b.y - c.y) ? a : b,
      );
      const d = Math.hypot(target.x - c.x, target.y - c.y);
      stepRoom(
        c,
        { mx: target.x - c.x, my: target.y - c.y, attack: d < 2.5, roll: false, bolt: c.bolt >= 1 },
        1 / 60,
      );
    }
  }

  it('clears a room back to the map, and a rest heals', () => {
    const c = startCrusade(11, 0, [], 6);
    c.map[0][0].kind = 'cage';
    enter(c, 0);
    expect(c.phase).toBe('room');
    fight(c);
    expect(c.phase).toBe('map');
    expect(c.haul.glow).toBeGreaterThan(0);
    expect(c.haul.freed).toBe(1);
    c.hearts = 1;
    c.map[c.layer + 1][choices(c)[0]].kind = 'rest';
    enter(c, choices(c)[0]);
    expect(c.hearts).toBe(3);
  });

  it('offers three boons at a wayside shrine and keeps the chosen one', () => {
    const c = startCrusade(4, 0, []);
    c.map[0][0].kind = 'boon';
    enter(c, 0);
    expect(c.phase).toBe('boon');
    expect(c.offer).toHaveLength(3);
    chooseBoon(c, c.offer[0]);
    expect(c.boons).toHaveLength(1);
    expect(c.phase).toBe('map');
  });

  it('cannot be hurt mid-roll, and falls when out of hearts', () => {
    const c = startCrusade(5, 0, []);
    c.map[0][0].kind = 'fight';
    enter(c, 0);
    const e = c.enemies[0];
    c.enemies = [e];
    e.kind = 'wisp';
    stepRoom(c, { ...idle, roll: true }, 1 / 60);
    e.x = c.x;
    e.y = c.y;
    const hearts = c.hearts;
    stepRoom(c, idle, 1 / 60);
    expect(c.hearts).toBe(hearts);
    for (let t = 0; t < 60 * 60 && !c.over; t++) {
      e.x = c.x;
      e.y = c.y;
      stepRoom(c, idle, 1 / 60);
    }
    expect(c.over).toBe('fell');
  });

  it('ends the run won when the keeper falls', () => {
    const c = startCrusade(8, 0, [], 20);
    c.layer = 3;
    c.node = 0;
    c.map[3][0].links = [0];
    enter(c, 0);
    expect(c.enemies[0].kind).toBe('boss');
    c.enemies[0].hp = 0.5;
    c.damage = 5;
    fight(c);
    expect(c.over).toBe('won');
    expect(c.haul.boss).toBe(true);
  });
});
