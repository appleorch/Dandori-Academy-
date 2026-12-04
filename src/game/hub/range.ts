import type { CampaignState } from '../campaign/campaign';

/**
 * The throwing range (ROADMAP E2): a round of ten throws at three targets that swing along the
 * range at their own pace. A tap picks where the Sproutling lands, and it takes a moment to get
 * there, longer the further it goes, so a moving target has to be led. The nearer ring scores
 * one, the bullseye three, and the further targets count for more. The best round is kept, with
 * a medal at three scores and coins the first time each is won.
 */

/** The range's length, in the game's units; the Warden throws from 0. */
export const RANGE_LENGTH = 100;
export const RANGE_THROWS = 10;
/** The rings' half-widths along the range. */
export const BULL = 1.6;
export const RING = 4.2;

export interface RangeTarget {
  /** Where it swings about, how far either way, and how fast. */
  base: number;
  swing: number;
  speed: number;
  phase: number;
  /** What a hit on it is worth, times the ring's score. */
  worth: number;
}

export const RANGE_TARGETS: readonly RangeTarget[] = [
  { base: 30, swing: 8, speed: 0.9, phase: 0, worth: 1 },
  { base: 58, swing: 10, speed: 1.25, phase: 2.1, worth: 2 },
  { base: 84, swing: 9, speed: 1.6, phase: 4.2, worth: 3 },
];

export interface RangeMedal {
  id: 'bronze' | 'silver' | 'gold';
  score: number;
  coins: number;
}

export const RANGE_MEDALS: readonly RangeMedal[] = [
  { id: 'bronze', score: 15, coins: 15 },
  { id: 'silver', score: 35, coins: 30 },
  { id: 'gold', score: 55, coins: 60 },
];

/** The targets swing a little faster with every throw of the round. */
const pace = (throwIndex: number) => 1 + throwIndex * 0.07;

/** Where a target stands at a moment of the round, during a throw. */
export function targetAt(target: RangeTarget, time: number, throwIndex: number): number {
  return (
    target.base + target.swing * Math.sin(time * target.speed * pace(throwIndex) + target.phase)
  );
}

/** How long a Sproutling is in the air to land at a spot along the range, in seconds. */
export function flightTime(x: number): number {
  return 0.35 + (Math.max(0, Math.min(RANGE_LENGTH, x)) / RANGE_LENGTH) * 0.75;
}

/** What a landing scores, and on which target (or null for a miss). */
export function scoreLanding(
  x: number,
  time: number,
  throwIndex: number,
): { points: number; target: number | null; bull: boolean } {
  let best: { points: number; target: number | null; bull: boolean } = {
    points: 0,
    target: null,
    bull: false,
  };
  RANGE_TARGETS.forEach((target, i) => {
    const off = Math.abs(x - targetAt(target, time, throwIndex));
    const ring = off <= BULL ? 3 : off <= RING ? 1 : 0;
    const points = ring * target.worth;
    if (points > best.points) best = { points, target: i, bull: ring === 3 };
  });
  return best;
}

/** The best medal a score earns, if any. */
export function medalFor(score: number): RangeMedal | null {
  let medal: RangeMedal | null = null;
  for (const m of RANGE_MEDALS) if (score >= m.score) medal = m;
  return medal;
}

/** A round finished: the best kept, and coins for each medal won for the first time. */
export function settleRange(
  state: CampaignState,
  score: number,
): { state: CampaignState; coins: number; newMedal: RangeMedal | null } {
  const coins = RANGE_MEDALS.filter((m) => score >= m.score && state.rangeBest < m.score).reduce(
    (sum, m) => sum + m.coins,
    0,
  );
  const before = medalFor(state.rangeBest);
  const after = medalFor(score);
  return {
    state: {
      ...state,
      rangeBest: Math.max(state.rangeBest, score),
      money: state.money + coins,
      earned: state.earned + coins,
    },
    coins,
    newMedal: after && (!before || after.score > before.score) ? after : null,
  };
}
