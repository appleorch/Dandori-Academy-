import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { MODES } from '../modes/modes';
import { emptySave, parseSave } from '../save/saveManager';
import {
  dayField,
  dayParty,
  goneKey,
  returns,
  newCampaign,
  parseCampaign,
  SAFE_RADIUS,
  settleDay,
  sunsetFates,
  switchSection,
  type CampaignState,
} from './campaign';
import { CAMPAIGN_SECTIONS } from './sections';
import type { LevelDefinition } from '../world/levelTypes';

beforeAll(async () => {
  await initPhysics();
});

const story = (state: CampaignState) => {
  const field = dayField(state);
  const sim = new Simulation(field.level, {
    endsWhen: MODES.campaign.endsWhen,
    growth: MODES.campaign.growth,
  });
  return { field, sim };
};

/** A story with enough parts home to open a section, exploring it, with everything in reach. */
function opened(section: (typeof CAMPAIGN_SECTIONS)[number]): CampaignState {
  const parts = Object.fromEntries(CAMPAIGN_SECTIONS[0].parts.map((id) => [id, 1] as const));
  const state = { ...newCampaign(), parts };
  return section.id === CAMPAIGN_SECTIONS[0].id ? newCampaign() : switchSection(state, section.id);
}

/** Every spawn of a level stands on ground it can use, with a way back to the Kiln. */
function checkSpawns(level: LevelDefinition) {
  const sim = new Simulation(level);
  for (const gate of level.gates ?? []) sim.removeWall(gate);
  for (const bridge of level.bridges ?? []) sim.removeWall(bridge);
  const spots = [
    level.captain,
    level.kiln,
    ...level.treasures,
    ...level.pods,
    ...level.enemies,
    ...(level.blooms ?? []),
    ...(level.logs ?? []),
    ...(level.saps ?? []),
    ...(level.beacons ?? []),
    ...(level.dewdrops ?? []),
    ...(level.berries ?? []),
    ...(level.bridges ?? []).map((bridge) => bridge.bank),
    ...(level.descent ? [level.descent] : []),
  ];
  for (const spot of spots) {
    const wet = sim.inWater(spot.x, spot.z);
    const nav = wet ? sim.wadeNav : sim.nav;
    const home = wet ? sim.wadeKilnField : sim.kilnField;
    expect(nav.isWalkable(spot.x, spot.z), `${level.id} ${spot.x},${spot.z}`).toBe(true);
    expect(
      Number.isFinite(home.dist[nav.cellIndexAt(spot.x, spot.z)]),
      `${level.id} way home from ${spot.x},${spot.z}`,
    ).toBe(true);
  }
  sim.dispose();
}

describe.each(CAMPAIGN_SECTIONS)('$name', (section) => {
  it('has ten or more Great Clock parts (or none: the Wilds, the Ice House), all of them treasures on the field or in its caves', () => {
    if (['wilds', 'icehouse', 'rooftops'].includes(section.id)) expect(section.parts).toEqual([]);
    else expect(section.parts.length).toBeGreaterThanOrEqual(10);
    const all = [
      ...section.level.treasures,
      ...(section.caves ?? []).flatMap((cave) => cave.treasures),
    ];
    for (const id of section.parts) {
      expect(
        all.some((treasure) => treasure.id === id),
        id,
      ).toBe(true);
    }
  });

  it('has every spawn on walkable ground with a way home, in the section and its caves', () => {
    for (const level of [dayField(opened(section)).level, ...(section.caves ?? [])]) {
      checkSpawns(level);
    }
  });

  it('is laid out on its own ground', () => {
    const { field } = story(opened(section));
    expect(field.section.id).toBe(section.id);
  });

  it('is very full: dozens of relics, beasts, pods and things to open up', () => {
    const level = section.level;
    expect(level.treasures.length).toBeGreaterThanOrEqual(30);
    expect(level.enemies.filter((enemy) => enemy.kind !== 'mound').length).toBeGreaterThanOrEqual(
      15,
    );
    expect(level.pods.length).toBeGreaterThanOrEqual(10);
    expect((level.gates ?? []).length + (level.bridges ?? []).length).toBeGreaterThanOrEqual(4);
    expect((level.beacons ?? []).length).toBeGreaterThanOrEqual(3);
  });
});

describe('a story day', () => {
  it('starts the first day with the whole section, bar the parts for later, and ten Emberlings', () => {
    const state = newCampaign();
    const { level } = dayField(state);
    const later = Object.keys(CAMPAIGN_SECTIONS[0].needs ?? {}).length;
    expect(level.treasures).toHaveLength(CAMPAIGN_SECTIONS[0].level.treasures.length - later);
    expect(level.squad).toEqual({ ember: 10 });
    expect(level.startingWorkers).toBe(10);
  });

  it('sends out no more than the field holds, and keeps the rest in the Kiln', () => {
    const party = dayParty({ ember: 90, dew: 20, stone: 10, spark: 5, thorn: 0 });
    const out = Object.values(party).reduce((sum, n) => sum + (n ?? 0), 0);
    expect(out).toBe(100);
    expect(party.spark).toBe(5);
    expect(dayParty({ ember: 0, dew: 0, stone: 0, spark: 0, thorn: 0 })).toEqual({ ember: 1 });
  });

  it('loses at sunset whoever is out in the field, and keeps the squad and those by the Kiln', () => {
    // A later night: on the first, nobody is lost (see onboarding.test.ts).
    const later = { ...newCampaign(), tutorial: 'done' as const, day: 1 };
    const { field, sim } = story(later);
    const workers = [...sim.workers.entries()];
    // Two wander off into the far east and are left idle there.
    for (const [entity, worker] of workers.slice(0, 2)) {
      worker.state = 'idle';
      const at = sim.transforms.require(entity);
      at.x = 60;
      at.z = 0;
    }
    // One is left idle right by the Kiln.
    const [byKiln, waiting] = workers[2];
    waiting.state = 'idle';
    const at = sim.transforms.require(byKiln);
    at.x = field.level.kiln.x + SAFE_RADIUS / 2;
    at.z = field.level.kiln.z;
    sim.ended = 'timeUp';
    const { state, report } = settleDay(later, field, sim);
    expect(report.leftBehind).toBe(2);
    expect(report.survivors.ember).toBe(8);
    expect(state.stock.ember).toBe(8);
    expect(state.totals.leftBehind).toBe(2);
    expect(state.day).toBe(2);
    // The field shows the same judgement at sunset (K3), Sproutling by Sproutling.
    const fates = sunsetFates(later, sim);
    expect(fates.get(workers[0][0])).toBe('left');
    expect(fates.get(byKiln)).toBe('safe');
    expect([...fates.values()].filter((fate) => fate === 'left')).toHaveLength(2);
    // On the first night Ashwick's lantern brings the stragglers in.
    expect(sunsetFates({ ...later, day: 0 }, sim).get(workers[0][0])).toBe('lantern');
    sim.dispose();
  });

  it('keeps gates worn down, bridges half built, and beacons lit from one day to the next', () => {
    const { field, sim } = story(newCampaign());
    const gate = [...sim.enemies.entries()].find(([, enemy]) => enemy.kind === 'gate');
    if (!gate) throw new Error('no gate');
    gate[1].hp = 50;
    sim.bridges[0].delivered = 1;
    sim.bridges[1].built = true;
    sim.beacons[0].lit = true;
    sim.ended = 'endedEarly';
    const { state } = settleDay(newCampaign(), field, sim);
    sim.dispose();
    expect(state.wear[`gate:${gate[1].spawn}`]).toBe(50);
    expect(state.wear['bridge:0']).toBe(1);
    expect(state.done).toContain('bridge:1');
    expect(state.done).toContain('beacon:0');

    const next = story(state);
    const sameGate = [...next.sim.enemies.entries()].find(
      ([, enemy]) => enemy.kind === 'gate' && enemy.spawn === gate[1].spawn,
    );
    expect(sameGate?.[1].hp).toBe(50);
    expect(next.sim.bridges[0].delivered).toBe(1);
    expect(next.sim.bridges[1].built).toBe(true);
    expect(next.sim.inWater(next.sim.bridges[1].box.x, next.sim.bridges[1].box.z)).toBe(false);
    expect(next.sim.beacons[0].lit).toBe(true);
    next.sim.dispose();
  });

  it('is kept in the save, and an old save starts the story afresh', () => {
    const state: CampaignState = {
      ...newCampaign(),
      day: 4,
      done: ['treasure:part-mainspring', 'enemy:0'],
      parts: { 'part-mainspring': 2 },
      wear: { 'gate:0': 120 },
    };
    expect(parseCampaign(JSON.parse(JSON.stringify(state)))).toEqual(state);
    expect(parseCampaign({ section: 'nowhere' })).toBeNull();
    const old = JSON.parse(JSON.stringify(emptySave())) as Record<string, unknown>;
    delete old.campaign;
    expect(parseSave(old)?.campaign).toEqual(newCampaign());
  });
});

describe('a revisited field grows back', () => {
  const base = CAMPAIGN_SECTIONS[0].level;
  const beast = (base.enemies ?? []).findIndex((e) => returns(e));
  const boss = (base.enemies ?? []).findIndex((e) => !returns(e) && e.kind !== 'mound');
  const after = (today: number): CampaignState => ({
    ...newCampaign(),
    tutorial: 'done',
    day: today,
    done: ['pod:0', `enemy:${beast}`, `enemy:${boss}`],
    wear: {
      [goneKey('pod:0')]: 1,
      [goneKey(`enemy:${beast}`)]: 1,
    },
  });
  const has = (state: CampaignState, list: 'pods' | 'enemies', place: number) =>
    dayField(state).origin[list].includes(place);

  it('pods regrow after two days and small beasts wander back after three; bosses never', () => {
    expect(beast).toBeGreaterThanOrEqual(0);
    // The day after: all still gone.
    expect(has(after(1), 'pods', 0)).toBe(false);
    expect(has(after(1), 'enemies', beast)).toBe(false);
    // Two days on: the pod is back, the beast not yet.
    expect(has(after(2), 'pods', 0)).toBe(true);
    expect(has(after(2), 'enemies', beast)).toBe(false);
    // Three days on: the beast too.
    expect(has(after(3), 'enemies', beast)).toBe(true);
    if (boss >= 0) expect(has(after(30), 'enemies', boss)).toBe(false);
  });
});
