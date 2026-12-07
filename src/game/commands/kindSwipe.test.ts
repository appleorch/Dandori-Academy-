import { describe, expect, it } from 'vitest';
import { KindSwipe, SWIPE_STEP, WHEEL_HOLD, WHEEL_REACH } from './kindSwipe';

describe('the touch Kind button', () => {
  it('steps to the next kind on a tap', () => {
    const button = new KindSwipe();
    button.down(0, 0, 0);
    button.tick(100);
    expect(button.up()).toBe('next');
  });

  it('steps up and down with swipes, once per swipe length, and a swipe is never a tap', () => {
    const button = new KindSwipe();
    button.down(0, 100, 0);
    expect(button.move(4, 100 - SWIPE_STEP + 2)).toBeNull();
    expect(button.move(4, 100 - SWIPE_STEP - 1)).toBe('next');
    expect(button.move(4, 100 - SWIPE_STEP * 2 - 2)).toBe('next');
    expect(button.move(4, 100 - SWIPE_STEP + 10)).toBe('prev');
    // A swipe never opens the wheel, however long the finger stays.
    button.tick(WHEEL_HOLD * 4);
    expect(button.lean).toBeNull();
    expect(button.up()).toBeNull();
    // Sideways is not a swipe.
    button.down(0, 0, 0);
    expect(button.move(SWIPE_STEP * 2, SWIPE_STEP + 1)).toBeNull();
  });

  it('opens the wheel on a hold, leaning with the finger, and chooses nothing more on lifting', () => {
    const button = new KindSwipe();
    button.down(50, 50, 0);
    button.tick(WHEEL_HOLD - 1);
    expect(button.lean).toBeNull();
    button.tick(WHEEL_HOLD);
    expect(button.lean).toEqual({ x: 0, y: 0 });
    expect(button.move(50 + WHEEL_REACH, 50)).toBeNull();
    expect(button.lean).toEqual({ x: 1, y: 0 });
    expect(button.up()).toBeNull();
    expect(button.lean).toBeNull();
  });
});
