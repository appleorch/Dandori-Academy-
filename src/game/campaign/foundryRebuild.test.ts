import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { defineLevel } from '../world/level';
import { checkHazards } from '../world/hazardLint';
import { CLOCKWORK_FOUNDRY } from './foundry';
import { dayField, newCampaign, switchSection } from './campaign';

beforeAll(async () => {
  await initPhysics();
});

const jams = () =>
  (CLOCKWORK_FOUNDRY.gates ?? [])
    .map((gate, index) => ({ gate, index }))
    .filter(({ gate }) => gate.style === 'jam');

describe('the Clockwork Foundry rebuilt', () => {
  it('every vent has a purpose', () => {
    const bad = checkHazards(defineLevel(CLOCKWORK_FOUNDRY)).filter((c) => c.purposes.length === 0);
    expect(bad.map((c) => `${c.kind}#${c.index} (${c.at.x}, ${c.at.z})`)).toEqual([]);
  });

  it('the jammed belts carry nothing until their cog is broken free', () => {
    const sim = new Simulation(defineLevel(CLOCKWORK_FOUNDRY), { story: true });
    const belts = CLOCKWORK_FOUNDRY.conveyors ?? [];
    const jammed = belts.map((b, i) => (b.stopped ? i : -1)).filter((i) => i >= 0);
    expect(jammed.length).toBe(2);
    expect(jammed.every((i) => !sim.beltRunning[i])).toBe(true);
    expect(sim.runningBelts().length).toBe(belts.length - 2);
    for (const { gate } of jams()) sim.startBelts(gate.starts ?? []);
    expect(sim.beltRunning.every(Boolean)).toBe(true);
  });

  it('a cog broken on an earlier day keeps its belt running', () => {
    const { index, gate } = jams()[0];
    const state = switchSection(newCampaign(), 'foundry');
    const before = dayField({ ...state, done: [] }).level;
    const after = dayField({ ...state, done: [`gate:${index}`] }).level;
    const belt = gate.starts?.[0] ?? -1;
    expect(before.conveyors?.[belt]?.stopped).toBe(true);
    expect(after.conveyors?.[belt]?.stopped).toBe(false);
  });

  it('the flues fire in turn, west to east', () => {
    const flues = (CLOCKWORK_FOUNDRY.vents ?? []).filter((v) => v.z === -106);
    expect(flues.length).toBe(6);
    const offsets = [...new Set(flues.map((f) => f.offset))];
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    expect(offsets.length).toBe(3);
  });
});
