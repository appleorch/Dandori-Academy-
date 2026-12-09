import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { MODES } from '../modes/modes';
import {
  allPartsHome,
  dayField,
  newCampaign,
  parseCampaign,
  returns,
  settleDay,
  TWIST_AT,
  type CampaignState,
} from './campaign';
import { CAMPAIGN_SECTIONS } from './sections';
import { openedUp, reclaim, twistScene } from './twist';

beforeAll(async () => {
  await initPhysics();
});

const QUAD = CAMPAIGN_SECTIONS[0];

/** Everything breakable, lightable and beatable in the Quad, done. */
function opened(): string[] {
  const level = QUAD.level;
  return [
    ...(level.gates ?? []).map((_, i) => `gate:${i}`),
    ...(level.beacons ?? []).map((_, i) => `beacon:${i}`),
    ...level.enemies.map((_, i) => `enemy:${i}`),
    'pod:0',
  ];
}

/** `count` parts home from the other sections, so the Quad's own field is untouched. */
function partsHome(count: number): Record<string, number> {
  const ids = CAMPAIGN_SECTIONS.slice(1).flatMap((section) => section.parts);
  return Object.fromEntries(ids.slice(0, count).map((id) => [id, 1]));
}

describe('a twist at the middle (L10)', () => {
  it('takes back the brambles, the beacons and the wandering beasts, nothing else', () => {
    const level = QUAD.level;
    const record = { done: opened(), wear: { 'gone:enemy:0': 3, 'gate:0': 5, 'gone:pod:0': 2 } };
    const taken = reclaim(record, level, returns);
    expect(taken.done).toContain('pod:0');
    expect(taken.done.filter((key) => key.startsWith('beacon:'))).toEqual([]);
    level.enemies.forEach((enemy, i) => {
      expect(taken.done.includes(`enemy:${i}`)).toBe(!returns(enemy));
    });
    (level.gates ?? []).forEach((gate, i) => {
      const bramble = !gate.style || gate.style === 'bramble';
      expect(taken.done.includes(`gate:${i}`)).toBe(!bramble);
    });
    expect(taken.wear['gone:pod:0']).toBe(2);
    expect(openedUp(taken)).toBeLessThan(openedUp(record));
  });

  it('happens the night half the Clock comes home, once, to the section opened up most', () => {
    const before: CampaignState = {
      ...newCampaign(),
      tutorial: 'done',
      day: 12,
      done: opened(),
      parts: partsHome(TWIST_AT - 1),
    };
    // A part comes home today from somewhere else (as if found in a cave).
    const field = dayField(before);
    const sim = new Simulation(field.level, {
      endsWhen: MODES.campaign.endsWhen,
      growth: MODES.campaign.growth,
    });
    sim.ended = 'timeUp';
    const quiet = settleDay(before, field, sim).state;
    expect(quiet.twist).toBeUndefined();
    const crossing = { ...before, parts: partsHome(TWIST_AT) };
    // Already at half before the day: settled as usual.
    expect(settleDay(crossing, field, sim).state.twist).toBeUndefined();
    sim.stats.treasuresCollected.push(QUAD.parts[0]);
    const part = QUAD.level.treasures.find((t) => t.id === QUAD.parts[0]);
    expect(part).toBeDefined();
    const { state } = settleDay({ ...before, done: before.done }, field, sim);
    expect(allPartsHome(state)).toBeGreaterThanOrEqual(TWIST_AT);
    expect(state.twist).toBe(QUAD.id);
    expect(openedUp(state)).toBeLessThan(openedUp(before));
    expect(state.log.at(-1)?.text).toContain(QUAD.name);
    // Kept through a save; it never happens twice.
    expect(parseCampaign(JSON.parse(JSON.stringify(state)))?.twist).toBe(QUAD.id);
    sim.dispose();
  });

  it('is told the next morning', () => {
    const scene = twistScene('The Wild Quad');
    expect(scene.id).toBe('twist');
    expect(scene.lines[0].text).toContain('The Wild Quad');
    expect(scene.lines.some((line) => line.text.includes('!'))).toBe(true);
    expect(scene.lines.filter((l) => l.who === 'ashwick').every((l) => !l.text.includes('!'))).toBe(
      true,
    );
  });
});
