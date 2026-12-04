import { NORMAL_PENALTY_PER_LOSS } from '../core/difficulty';

/** Every rank, worst first. */
export const RANKS = ['Copper', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'] as const;
export type Rank = (typeof RANKS)[number];

export const POINTS_PER_SECOND = 10;
export const POINTS_PER_WORKER = 5;
/**
 * Share of the par score each rank below Platinum needs, where a field gives no score of its own
 * for them (see `Par`). Copper needs nothing.
 */
const SHARES: Partial<Record<Rank, number>> = { Bronze: 0.35, Silver: 0.55, Gold: 0.75 };

/**
 * The ranks below Platinum on a timed day (C8). Platinum is the best the expert test player can
 * do; Gold a clear within GOLD_PACE of it (a fair test for an experienced player), Silver within
 * SILVER_PACE (or nearly everything home, if the day is too short for that), and Bronze half the
 * treasure home with the squad alive (a light first goal for a new player).
 */
export const GOLD_PACE = 1.3;
export const SILVER_PACE = 1.8;
/** Silver never asks for more than this share of a perfect clear's score without the clock. */
export const SILVER_CAP = 0.9;
export const BRONZE_SHARE = 0.5;
/** Ranks that also need every Sunshard home, whatever the score. */
const NEEDS_CLEAR: readonly Rank[] = ['Platinum', 'Diamond'];

/**
 * What a lesson's ranks are measured against. Par is a Platinum day: every Sunshard home by
 * the Platinum time with nobody lost. Diamond is the same day finished by the Diamond time.
 */
export interface Par {
  parScore: number;
  diamondScore: number;
  /** Scores for the ranks below Platinum, where they are not simply shares of par. */
  goldScore?: number;
  silverScore?: number;
  bronzeScore?: number;
}

/**
 * Bronze, Silver and Gold for a timed day: `base` is a perfect clear's score without the clock,
 * and `clearBy(t)` the score of that clear finished `t` seconds into the day.
 */
export function pacedRanks(
  base: number,
  platinumTime: number,
  clearBy: (time: number) => number,
): Required<Pick<Par, 'goldScore' | 'silverScore' | 'bronzeScore'>> {
  const bronzeScore = Math.ceil(base * BRONZE_SHARE);
  const silverScore = Math.max(
    bronzeScore,
    Math.min(clearBy(Math.ceil(platinumTime * SILVER_PACE)), Math.ceil(base * SILVER_CAP)),
  );
  const goldScore = Math.max(silverScore, clearBy(Math.ceil(platinumTime * GOLD_PACE)));
  return { goldScore, silverScore, bronzeScore };
}

export interface DayStats {
  treasureValue: number;
  treasuresCollected: number;
  treasuresTotal: number;
  timeLeft: number;
  workersAlive: number;
  workersLost: number;
  /**
   * Points from Glowcaps, already part of `treasureValue`. They add to the score but never
   * to the rank: a Glowcap may sprout too late in the day to be taken at Diamond pace.
   */
  glowcapPoints: number;
}

export interface ScoreBreakdown {
  /** Everything brought home, Glowcaps included. */
  treasure: number;
  timeBonus: number;
  workerBonus: number;
  lossPenalty: number;
  /** The score, Glowcaps included: what the board and best scores show. */
  total: number;
  /** Glowcap points within the total: extra, never ranked. */
  glowcaps: number;
  /** The total without Glowcaps: what the rank is judged on. */
  ranked: number;
  rank: Rank;
}

/** Lowest total that earns a rank on a lesson. Copper needs nothing. */
export function rankScore(rank: Rank, par: Par): number {
  if (rank === 'Diamond') return par.diamondScore;
  if (rank === 'Platinum') return par.parScore;
  const own =
    rank === 'Gold'
      ? par.goldScore
      : rank === 'Silver'
        ? par.silverScore
        : rank === 'Bronze'
          ? par.bronzeScore
          : undefined;
  if (own !== undefined) return Math.min(own, par.parScore);
  return Math.ceil(par.parScore * (SHARES[rank] ?? 0));
}

/** Whether a rank needs every Sunshard home as well as its score. */
export function needsClear(rank: Rank): boolean {
  return NEEDS_CLEAR.includes(rank);
}

export function rankValue(rank: Rank): number {
  return RANKS.indexOf(rank);
}

/**
 * Scores a finished day. Leftover time only counts when every treasure is home, and
 * Platinum and Diamond need every treasure home, so finishing the whole job quickly is
 * what earns the top ranks. Glowcaps add to the score but are left out of the rank.
 */
export function evaluateDay(
  stats: DayStats,
  par: Par,
  lossPenaltyEach: number = NORMAL_PENALTY_PER_LOSS,
): ScoreBreakdown {
  const cleared = stats.treasuresCollected === stats.treasuresTotal;
  const treasure = stats.treasureValue;
  // Rounded up, like the on-screen clock, so "0:30 left" is worth 30 seconds.
  const timeBonus = cleared ? Math.ceil(stats.timeLeft) * POINTS_PER_SECOND : 0;
  const workerBonus = stats.workersAlive * POINTS_PER_WORKER;
  const lossPenalty = stats.workersLost * lossPenaltyEach;
  const total = Math.max(0, treasure + timeBonus + workerBonus - lossPenalty);
  const glowcaps = Math.max(0, Math.min(stats.glowcapPoints, treasure));
  const ranked = Math.max(0, total - glowcaps);
  return {
    treasure,
    timeBonus,
    workerBonus,
    lossPenalty,
    total,
    glowcaps,
    ranked,
    rank: rankFor(ranked, cleared, par),
  };
}

/** The best rank a total earns, given whether every Sunshard came home. */
export function rankFor(total: number, cleared: boolean, par: Par): Rank {
  let rank: Rank = 'Copper';
  for (const candidate of RANKS) {
    if (total < rankScore(candidate, par)) continue;
    if (needsClear(candidate) && !cleared) continue;
    rank = candidate;
  }
  return rank;
}
