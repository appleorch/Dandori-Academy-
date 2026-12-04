import { describe, expect, it } from 'vitest';
import { newCampaign } from '../campaign/campaign';
import {
  flightTime,
  medalFor,
  RANGE_MEDALS,
  RANGE_TARGETS,
  scoreLanding,
  settleRange,
  targetAt,
} from './range';

describe('the throwing range', () => {
  it('scores a bullseye on the far target highest, and a miss nothing', () => {
    const far = RANGE_TARGETS[2];
    const at = targetAt(far, 3, 0);
    expect(scoreLanding(at, 3, 0)).toEqual({ points: 9, target: 2, bull: true });
    expect(scoreLanding(5, 3, 0).points).toBe(0);
  });

  it('has to be led: aiming where a moving target is now misses by the time it lands', () => {
    const far = RANGE_TARGETS[2];
    // A moment when the far target is moving fast.
    const now = (Math.PI / 2 - far.phase + Math.PI * 2) / far.speed;
    const aim = targetAt(far, now, 0);
    expect(scoreLanding(aim, now + flightTime(aim), 0).bull).toBe(false);
  });

  it('pays for each medal once, the first time it is won', () => {
    const state = newCampaign();
    const first = settleRange(state, RANGE_MEDALS[1].score);
    expect(first.coins).toBe(RANGE_MEDALS[0].coins + RANGE_MEDALS[1].coins);
    expect(first.newMedal?.id).toBe('silver');
    expect(first.state.rangeBest).toBe(RANGE_MEDALS[1].score);
    const again = settleRange(first.state, RANGE_MEDALS[1].score);
    expect(again.coins).toBe(0);
    expect(again.newMedal).toBeNull();
    expect(medalFor(0)).toBeNull();
  });
});
