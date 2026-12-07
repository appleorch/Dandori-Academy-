import { describe, expect, it } from 'vitest';
import { DOUBLE_TAP, FLICK, HOLD, hitWarden, WARDEN_HIT, WardenGesture } from './wardenGesture';

const self = { x: 100, y: 100 };
const other = { x: 300, y: 100 };

describe('touching the Wardens', () => {
  it('knows which Warden a touch is on, your own first', () => {
    expect(hitWarden({ x: 110, y: 95 }, self, other)).toBe('self');
    expect(hitWarden({ x: 290, y: 110 }, self, other)).toBe('other');
    expect(hitWarden({ x: 200, y: 100 }, self, other)).toBeNull();
    expect(hitWarden({ x: 100 + WARDEN_HIT + 1, y: 100 }, self, null)).toBeNull();
    expect(hitWarden({ x: 100, y: 100 }, self, { x: 105, y: 100 })).toBe('self');
  });

  it('whistles once a press on your Warden is held, and stops when it lifts', () => {
    const gesture = new WardenGesture();
    gesture.down('self', 100, 100, 0);
    expect(gesture.active).toBe(true);
    gesture.tick(HOLD - 1);
    expect(gesture.whistling).toBe(false);
    gesture.tick(HOLD);
    expect(gesture.whistling).toBe(true);
    // Dragged out, it keeps whistling (the call follows the finger).
    gesture.move(200, 180);
    expect(gesture.whistling).toBe(true);
    expect(gesture.up(null, 1000)).toBeNull();
    expect(gesture.whistling).toBe(false);
    expect(gesture.active).toBe(false);
  });

  it('dismisses on a double tap on your Warden, but not on two slow taps', () => {
    const gesture = new WardenGesture();
    gesture.down('self', 100, 100, 0);
    expect(gesture.up('self', 80)).toBeNull();
    expect(gesture.down('self', 100, 100, 80 + DOUBLE_TAP - 10)).toBe('dismiss');
    expect(gesture.up('self', 500)).toBeNull();
    // Slow: two single taps.
    gesture.down('self', 100, 100, 2000);
    gesture.up('self', 2080);
    expect(gesture.down('self', 100, 100, 2080 + DOUBLE_TAP + 50)).toBeNull();
  });

  it('switches to the other Warden on a tap on them', () => {
    const gesture = new WardenGesture();
    gesture.down('other', 300, 100, 0);
    expect(gesture.up('other', 100)).toBe('switchWarden');
    // Pressed on them but lifted elsewhere: nothing.
    gesture.down('other', 300, 100, 1000);
    expect(gesture.up(null, 1100)).toBeNull();
  });

  it('splits the squad on a flick from your Warden onto the other', () => {
    const gesture = new WardenGesture();
    gesture.down('self', 100, 100, 0);
    gesture.move(100 + FLICK + 5, 100);
    // A flick never turns into the whistle, however long it takes.
    gesture.tick(HOLD * 3);
    expect(gesture.whistling).toBe(false);
    expect(gesture.up('other', 900)).toBe('splitSquad');
    // A flick that ends anywhere else does nothing.
    gesture.down('self', 100, 100, 2000);
    gesture.move(160, 160);
    expect(gesture.up(null, 2300)).toBeNull();
  });

  it('leaves a touch elsewhere alone: it is a throw', () => {
    const gesture = new WardenGesture();
    expect(gesture.down(null, 200, 200, 0)).toBeNull();
    expect(gesture.active).toBe(false);
  });
});
