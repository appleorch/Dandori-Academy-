import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { FIND_REACH, Simulation } from '../simulation/Simulation';
import { MODES } from '../modes/modes';
import { NO_INPUT } from '../commands/input';
import {
  dayField,
  newCampaign,
  parseCampaign,
  settleDay,
  switchSection,
  type CampaignState,
} from '../campaign/campaign';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import { defineLevel } from '../world/level';
import { NavGrid } from '../navigation/NavGrid';
import { CASTAWAY_IDS, CASTAWAYS, castawayFor, castawaysOn } from './castaways';

beforeAll(async () => {
  await initPhysics();
});

describe('people to rescue (I8)', () => {
  it('has each held by a boss of their own section, beside where it lairs on open ground', () => {
    for (const id of CASTAWAY_IDS) {
      const who = CASTAWAYS[id];
      const section = CAMPAIGN_SECTIONS.find((s) => s.id === who.section);
      expect(section, id).toBeDefined();
      if (!section) continue;
      const level = defineLevel(section.level);
      const [spot] = castawaysOn(section.id, level, []);
      expect(spot?.id).toBe(id);
      expect(spot.boss).not.toBeNull();
      const nav = new NavGrid(level.width, level.depth, level.obstacles, 0.5);
      const ground = nav.nearestWalkable(spot.x, spot.z);
      expect(Math.hypot(ground.x - spot.x, ground.z - spot.z), id).toBeLessThan(3);
    }
  });

  it('opens the lift with Wick and the stairs with Hob', () => {
    expect(castawayFor('island')).toBeNull();
    expect(castawayFor('hill')).toBe('wick');
    expect(castawayFor('tower')).toBe('hob');
  });

  it('leaves out whoever is home already, and keeps them by the lair once the boss is beaten', () => {
    const quad = CAMPAIGN_SECTIONS[0];
    const level = defineLevel(quad.level);
    expect(castawaysOn('quad', level, ['pip'])).toEqual([]);
    const beaten = { ...level, enemies: level.enemies.filter((e) => e.kind !== 'gravelmaw') };
    const [pip] = castawaysOn('quad', beaten, []);
    const [held] = castawaysOn('quad', level, []);
    expect(pip.boss).toBeNull();
    expect({ x: pip.x, z: pip.z }).toEqual({ x: held.x, z: held.z });
  });

  it('is found by walking up once the boss is beaten, and comes home for good', () => {
    const state: CampaignState = newCampaign();
    const field = dayField(state);
    const castaways = castawaysOn(state.section, field.level, []);
    expect(castaways).toHaveLength(1);
    const sim = new Simulation(field.level, {
      endsWhen: MODES.campaign.endsWhen,
      growth: MODES.campaign.growth,
      story: true,
      castaways,
    });
    const who = sim.castaways[0];
    const stand = () => {
      sim.captainTransform.x = who.x + FIND_REACH / 2;
      sim.captainTransform.z = who.z;
      sim.physics.placeCaptain(sim.captainTransform);
      sim.step({ ...NO_INPUT, cursorX: who.x, cursorZ: who.z });
    };
    // While the boss stands, nobody can be brought away.
    stand();
    expect(sim.found).toEqual([]);
    for (const [, enemy] of sim.enemies.entries()) if (enemy.spawn === who.boss) enemy.hp = 0;
    stand();
    expect(sim.found).toEqual(['pip']);
    expect(sim.events.some((e) => e.type === 'found')).toBe(true);
    sim.ended = 'endedEarly';
    const { state: after } = settleDay(state, field, sim);
    sim.dispose();
    expect(after.rescued).toEqual(['pip']);
    expect(after.homecoming?.found).toEqual(['pip']);
    const loaded = parseCampaign(JSON.parse(JSON.stringify(after)));
    expect(loaded?.rescued).toEqual(['pip']);
    // Tomorrow Pip is home, not out on the field.
    expect(castawaysOn(after.section, dayField(after).level, after.rescued ?? [])).toEqual([]);
  });

  it('is only out on a story day', () => {
    const field = dayField(switchSection(newCampaign(), 'quad'));
    const sim = new Simulation(field.level, {
      castaways: castawaysOn('quad', field.level, []),
    });
    expect(sim.castaways).toEqual([]);
    sim.dispose();
  });
});
