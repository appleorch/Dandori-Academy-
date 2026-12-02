import { describe, expect, it } from 'vitest';
import { PAD } from '../../game/commands/bindings';
import { PartnerPad } from '../../game/commands/partner';
import type { PadSnapshot } from '../../game/commands/gamepad';
import { lobbyStep, padLabel } from './lobby';

const press = (index: number, ...pressed: number[]) => ({ index, pressed });

describe('the Players screen', () => {
  it('joins player 2 with A on a free pad, and drops them with B', () => {
    const solo = { p1Pad: null, partner: null };
    const joined = lobbyStep(solo, [press(1, PAD.a)]);
    expect(joined).toMatchObject({ p1Pad: null, partner: 1, done: false });
    expect(lobbyStep(joined, [press(1, PAD.b)])).toMatchObject({ partner: null, done: false });
  });

  it("treats A on player 1's own pad as done, not as a join", () => {
    const step = lobbyStep({ p1Pad: 0, partner: null }, [press(0, PAD.a)]);
    expect(step).toMatchObject({ p1Pad: 0, partner: null, done: true });
    expect(lobbyStep({ p1Pad: 0, partner: null }, [press(1, PAD.a)]).partner).toBe(1);
  });

  it('lets player 1 hand the only pad to player 2 with Y, taking the keyboard', () => {
    expect(lobbyStep({ p1Pad: 0, partner: null }, [press(0, PAD.y)])).toMatchObject({
      p1Pad: null,
      partner: 0,
    });
  });

  it('finishes on Menu from any pad, and a third pad joins player 1', () => {
    expect(lobbyStep({ p1Pad: null, partner: 1 }, [press(2, PAD.menu)]).done).toBe(true);
    expect(lobbyStep({ p1Pad: null, partner: 1 }, [press(2, PAD.a)]).p1Pad).toBe(2);
  });

  it('names pads without vendor codes', () => {
    expect(padLabel('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)')).toBe(
      'Xbox Controller',
    );
    expect(padLabel('054c-0ce6-DualSense Wireless Controller')).toBe('DualSense');
    expect(padLabel('Acme Pad (Vendor: 1234 Product: 5678)')).toBe('Acme Pad');
  });
});

describe('sharing pads in co-op', () => {
  const pad = (index: number): PadSnapshot => ({ buttons: [], axes: [], index });

  it('gives player 2 the pad they joined with, and player 1 the rest', () => {
    const shared = PartnerPad.share([pad(0), pad(1), pad(2)], 0);
    expect(shared.partner?.index).toBe(0);
    expect(shared.first.map((p) => p.index)).toEqual([1, 2]);
  });

  it('leaves player 2 padless while their pad is unplugged', () => {
    const shared = PartnerPad.share([pad(1)], 3);
    expect(shared.partner).toBeNull();
    expect(shared.first).toHaveLength(1);
  });

  it('falls back to the last pad plugged in when none was chosen', () => {
    const shared = PartnerPad.share([pad(0), pad(1)]);
    expect(shared.partner?.index).toBe(1);
    expect(shared.first.map((p) => p.index)).toEqual([0]);
  });
});
