import { describe, expect, it } from 'vitest';
import { newCampaign, switchSection, type CampaignState } from './campaign';
import { compass, dayLead } from './dayLead';
import { SUNKEN_ORCHARD } from './orchard';

const stocked = (state: CampaignState): CampaignState => ({
  ...state,
  stock: { ...state.stock, ember: 20 },
});

describe('the day’s lead', () => {
  it('reads the compass with north toward −z', () => {
    expect(compass(0, 0, 0, -10)).toBe('north');
    expect(compass(0, 0, 10, 0)).toBe('east');
    expect(compass(0, 0, -10, 10)).toBe('south-west');
  });

  it('a thin Kiln comes first', () => {
    const state = { ...newCampaign(), stock: { ember: 2, dew: 0, stone: 0, spark: 0, thorn: 0 } };
    expect(dayLead(state).key).toBe('lead.thin');
  });

  it('points at a sluice still holding water, then at the nearest part', () => {
    const orchard = stocked(switchSection(newCampaign(), 'orchard'));
    const first = dayLead(orchard);
    expect(first.key).toBe('lead.sluice');
    expect(first.vars.dir).toBe('north-east');
    const sluices = (SUNKEN_ORCHARD.gates ?? [])
      .map((gate, i) => (gate.drains ? `gate:${i}` : ''))
      .filter(Boolean);
    expect(dayLead({ ...orchard, done: sluices }).key).toBe('lead.part');
  });
});
