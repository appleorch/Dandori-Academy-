import { describe, expect, it } from 'vitest';
import { newCampaign, switchSection, type CampaignState } from '../campaign/campaign';
import { CAMPAIGN_SECTIONS, sectionById } from '../campaign/sections';
import { dioramaOf, type Diorama } from './diorama';

function modelOf(state: CampaignState, id: string): Diorama {
  const model = dioramaOf(state, id);
  if (!model) throw new Error(`no diorama for ${id}`);
  return model;
}

function section(id: string) {
  const found = sectionById(id);
  if (!found) throw new Error(`no section ${id}`);
  return found;
}

describe('section dioramas on the globe (E5)', () => {
  it('has one for every section, its ground sampled over the whole field', () => {
    const state = newCampaign();
    for (const { id } of CAMPAIGN_SECTIONS) {
      const model = modelOf(state, id);
      expect(model.heights).toHaveLength(model.cols * model.rows);
      expect(model.heights.every(Number.isFinite)).toBe(true);
      expect(model.life).toBe(0);
    }
    expect(dioramaOf(state, 'nowhere')).toBeNull();
  });

  it('shows the ground with its rises and hollows', () => {
    const model = modelOf(newCampaign(), 'orchard');
    expect(Math.max(...model.heights) - Math.min(...model.heights)).toBeGreaterThan(1);
  });

  it('shows water in every lake of every section, however narrow the pond', () => {
    const state = newCampaign();
    for (const { id } of CAMPAIGN_SECTIONS) {
      modelOf(state, id).lakes.forEach((lake, i) => {
        expect(lake.cells.length, `${id} lake ${i}`).toBeGreaterThan(0);
      });
    }
  });

  it('marks every part of the Clock still out, and drops it once it is home', () => {
    const state = newCampaign();
    const quad = section('quad');
    const out = quad.level.treasures.filter((t) => quad.parts.includes(t.id));
    expect(out.length).toBeGreaterThan(0);
    expect(modelOf(state, 'quad').partsOut).toHaveLength(out.length);
    const home = { ...state, parts: { [out[0].id]: 1 }, done: [`treasure:${out[0].id}`] };
    expect(modelOf(home, 'quad').partsOut).toHaveLength(out.length - 1);
  });

  it('lets a lake down once its sluice is broken open, as the field does', () => {
    const gates = section('orchard').level.gates ?? [];
    const sluice = gates.findIndex((gate) => gate.drains !== undefined);
    const lake = gates[sluice]?.drains?.lake ?? -1;
    expect(lake).toBeGreaterThanOrEqual(0);
    const state = switchSection(newCampaign(), 'orchard');
    const before = modelOf(state, 'orchard').lakes[lake];
    expect(before.drained).toBe(false);
    const after = modelOf({ ...state, done: [`gate:${sluice}`] }, 'orchard').lakes[lake];
    expect(after.drained).toBe(true);
    expect(after.surface).toBeLessThan(before.surface);
  });

  it('sets jammed belts running once their jam is broken free', () => {
    const gates = section('foundry').level.gates ?? [];
    const jam = gates.findIndex((gate) => gate.starts !== undefined);
    const belt = gates[jam]?.starts?.[0] ?? -1;
    expect(belt).toBeGreaterThanOrEqual(0);
    const state = switchSection(newCampaign(), 'foundry');
    expect(modelOf(state, 'foundry').belts[belt].running).toBe(false);
    expect(modelOf({ ...state, done: [`gate:${jam}`] }, 'foundry').belts[belt].running).toBe(true);
  });

  it('reads a section the expedition is away from out of its stored record', () => {
    const away = switchSection(
      { ...switchSection(newCampaign(), 'observatory'), done: ['beacon:0'] },
      'quad',
    );
    expect(away.section).toBe('quad');
    expect(modelOf(away, 'observatory').beacons[0].lit).toBe(true);
  });

  it('comes to life as the section is found', () => {
    const quad = section('quad');
    const all = [
      ...quad.level.treasures.map((t) => `treasure:${t.id}`),
      ...quad.level.enemies.map((_, i) => `enemy:${i}`),
    ];
    const state = { ...newCampaign(), done: all.slice(0, Math.floor(all.length / 2)) };
    const life = modelOf(state, 'quad').life;
    expect(life).toBeGreaterThan(0.2);
    expect(life).toBeLessThan(1);
  });
});
