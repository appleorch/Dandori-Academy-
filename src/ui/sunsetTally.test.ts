import { describe, expect, it } from 'vitest';
import { sunsetCounts } from './SunsetTally';

describe('the sunset count (K3)', () => {
  it('counts the safe, those kept all the same, and those left to the night', () => {
    expect(
      sunsetCounts([
        [1, 'safe'],
        [2, 'safe'],
        [3, 'lantern'],
        [4, 'spared'],
        [5, 'left'],
      ]),
    ).toEqual({ safe: 2, kept: 2, left: 1 });
  });
});
