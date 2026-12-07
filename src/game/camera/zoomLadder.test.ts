import { describe, expect, it } from 'vitest';
import {
  MAP_SLACK,
  mapRange,
  nudge,
  pinchTo,
  PLAY_MAX,
  PLAY_MIN,
  playMax,
  settle,
  toggle,
  type ZoomLadder,
} from './zoomLadder';

const play = (zoom: number): ZoomLadder => ({ map: false, zoom, mapZoom: 0, push: 0 });

describe('the zoom ladder: play zoom, then the map', () => {
  it('never lets play zoom out as far as the map shows', () => {
    for (const fit of [30, 50, 80, 120, 300]) {
      expect(playMax(fit)).toBeLessThan(mapRange(fit).near);
      expect(playMax(fit)).toBeLessThanOrEqual(PLAY_MAX);
      expect(playMax(fit)).toBeGreaterThan(PLAY_MIN);
    }
    // A big field keeps the full play range.
    expect(playMax(300)).toBe(PLAY_MAX);
  });

  it('zooms within play range without jumping', () => {
    const ladder = play(30);
    expect(pinchTo(ladder, 150, 40)).toBeNull();
    expect(ladder.zoom).toBe(40);
    expect(pinchTo(ladder, 150, 2)).toBeNull();
    expect(ladder.zoom).toBe(PLAY_MIN);
    expect(ladder.map).toBe(false);
  });

  it('jumps to the map, fitted, when a pinch goes well past the furthest play zoom', () => {
    const ladder = play(50);
    // Just past the end: held at the end.
    expect(pinchTo(ladder, 150, PLAY_MAX * 1.1)).toBeNull();
    expect(ladder.zoom).toBe(PLAY_MAX);
    expect(pinchTo(ladder, 150, PLAY_MAX * 1.3)).toBe('map');
    expect(ladder.map).toBe(true);
    expect(ladder.mapZoom).toBe(150);
  });

  it('jumps back to play, at its furthest, when a pinch goes in past the map', () => {
    const ladder: ZoomLadder = { map: true, zoom: 20, mapZoom: 150, push: 0 };
    expect(pinchTo(ladder, 150, 150 * MAP_SLACK * 2)).toBeNull();
    expect(ladder.mapZoom).toBeCloseTo(150 * MAP_SLACK);
    expect(pinchTo(ladder, 150, mapRange(150).near * 0.95)).toBeNull();
    expect(pinchTo(ladder, 150, mapRange(150).near * 0.7)).toBe('play');
    expect(ladder.map).toBe(false);
    expect(ladder.zoom).toBe(playMax(150));
  });

  it('jumps on the wheel only after a few notches pushed against the end', () => {
    const ladder = play(PLAY_MAX - 1);
    const notch = Math.exp(0.06);
    let jumps = 0;
    let notches = 0;
    while (!ladder.map && notches < 20) {
      if (nudge(ladder, 200, notch) === 'map') jumps++;
      notches++;
    }
    expect(jumps).toBe(1);
    expect(notches).toBeGreaterThanOrEqual(3);
    expect(notches).toBeLessThanOrEqual(6);
  });

  it('forgets a push when the wheel turns back or is left alone', () => {
    const ladder = play(PLAY_MAX);
    nudge(ladder, 200, Math.exp(0.1));
    expect(ladder.push).toBeGreaterThan(0);
    nudge(ladder, 200, Math.exp(-0.05));
    expect(ladder.push).toBe(0);
    nudge(ladder, 200, Math.exp(0.1));
    nudge(ladder, 200, Math.exp(0.1));
    settle(ladder, 5);
    expect(ladder.push).toBe(0);
    expect(ladder.map).toBe(false);
  });

  it('wheels back in from the map to play', () => {
    const ladder: ZoomLadder = { map: true, zoom: 0, mapZoom: 200, push: 0 };
    let notches = 0;
    while (ladder.map && notches < 40) {
      nudge(ladder, 200, Math.exp(-0.06));
      notches++;
    }
    expect(ladder.map).toBe(false);
    expect(ladder.zoom).toBe(playMax(200));
  });

  it('toggles straight there and back for the pad shortcut', () => {
    const ladder = play(26);
    expect(toggle(ladder, 120)).toBe('map');
    expect(ladder.mapZoom).toBe(120);
    expect(toggle(ladder, 120)).toBe('play');
    expect(ladder.map).toBe(false);
  });

  it('ignores a nudge that does nothing', () => {
    const ladder = play(30);
    expect(nudge(ladder, 120, 1)).toBeNull();
    expect(nudge(ladder, 120, Number.NaN)).toBeNull();
    expect(ladder.zoom).toBe(30);
  });
});
