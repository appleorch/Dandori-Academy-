import { describe, expect, it } from 'vitest';
import { fastAllowed } from './fastForward';

describe('when fast-forward is offered', () => {
  it('only while everyone out is busy and no one needs the player', () => {
    expect(fastAllowed({ squad: 0, idle: 0, working: 6 })).toBe(true);
    expect(fastAllowed({ squad: 1, idle: 0, working: 6 })).toBe(false);
    expect(fastAllowed({ squad: 0, idle: 2, working: 6 })).toBe(false);
    // No one at all: nothing to wait for.
    expect(fastAllowed({ squad: 0, idle: 0, working: 0 })).toBe(false);
  });
});
