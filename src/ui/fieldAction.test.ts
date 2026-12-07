import { describe, expect, it } from 'vitest';
import { fieldAction, type AtHand } from './fieldAction';

const NOTHING: AtHand = {
  secret: false,
  telescope: false,
  below: false,
  ascent: false,
  sprouts: 0,
  kiln: false,
  photo: false,
  inScene: false,
  mapView: false,
};

describe('the one action button', () => {
  it('offers nothing with nothing at hand', () => {
    expect(fieldAction(NOTHING)).toBeNull();
  });

  it('offers what is at hand, the rarer things first', () => {
    expect(fieldAction({ ...NOTHING, kiln: true })).toBe('kiln');
    expect(fieldAction({ ...NOTHING, kiln: true, sprouts: 3 })).toBe('pluck');
    expect(fieldAction({ ...NOTHING, kiln: true, sprouts: 3, below: true })).toBe('goDown');
    expect(fieldAction({ ...NOTHING, sprouts: 3, secret: true })).toBe('knock');
    expect(fieldAction({ ...NOTHING, photo: true })).toBe('photo');
  });

  it('keeps the Kiln off the map and everything but the ways down and up out of a scene', () => {
    expect(fieldAction({ ...NOTHING, kiln: true, mapView: true })).toBeNull();
    expect(fieldAction({ ...NOTHING, sprouts: 2, photo: true, inScene: true })).toBeNull();
    expect(fieldAction({ ...NOTHING, ascent: true, inScene: true })).toBe('goUp');
  });
});
