import { describe, expect, it } from 'vitest';
import { CHALLENGE_LEVELS, LEVELS } from '../world/level';
import {
  challengePar,
  challengeTimes,
  medalTargets,
  trialGoldLosses,
  trialLosses,
} from '../modes/modes';
import {
  BRONZE_SHARE,
  GOLD_PACE,
  pacedRanks,
  POINTS_PER_SECOND,
  rankScore,
  SILVER_PACE,
} from './scoring';

describe('ranks spread from the expert pace (C8)', () => {
  it('asks a clear within a pace of Platinum for Gold and Silver, half the haul for Bronze', () => {
    const base = 1000;
    const clearBy = (time: number) => base + Math.max(0, 300 - time) * POINTS_PER_SECOND;
    const ranks = pacedRanks(base, 100, clearBy);
    expect(ranks.goldScore).toBe(clearBy(100 * GOLD_PACE));
    expect(ranks.silverScore).toBe(Math.min(clearBy(100 * SILVER_PACE), 900));
    expect(ranks.bronzeScore).toBe(base * BRONZE_SHARE);
  });

  it('keeps every lesson’s ranks in order, Gold a clear well inside the day', () => {
    for (const level of LEVELS) {
      const scores = (['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'] as const).map((rank) =>
        rankScore(rank, level),
      );
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i], `${level.id} ${i}`).toBeGreaterThanOrEqual(scores[i - 1]);
      }
      expect(level.goldScore, level.id).toBeGreaterThan(level.silverScore ?? 0);
    }
  });

  it('gives each timed challenge the same spread, Diamond well ahead of Platinum', () => {
    for (const level of CHALLENGE_LEVELS) {
      const mode = level.challenge?.mode;
      if (!mode || mode === 'growing' || mode === 'expedition' || mode === 'trial') continue;
      const par = challengePar(mode, level);
      expect(par.goldScore, level.id).toBeDefined();
      expect(par.goldScore ?? 0, level.id).toBeLessThanOrEqual(par.parScore);
      const { platinum, diamond } = challengeTimes(mode, level);
      expect(diamond, level.id).toBeLessThan(platinum);
    }
  });
});

describe('the Lean Squad Trial (small squads, locked)', () => {
  const trials = CHALLENGE_LEVELS.filter((level) => level.challenge?.mode === 'trial');

  it('starts every field with a small squad and beasts to face', () => {
    expect(trials.length).toBeGreaterThan(0);
    for (const level of trials) {
      expect(level.startingWorkers, level.id).toBeLessThanOrEqual(14);
      expect(level.enemies.length, level.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('gives every medal by losses, never by time', () => {
    for (const level of trials) {
      const notes = medalTargets('trial', level);
      expect(
        notes.every((target) => target.finishBy === null),
        level.id,
      ).toBe(true);
      expect(
        notes.every((target) => target.note !== undefined),
        level.id,
      ).toBe(true);
      expect(trialGoldLosses(level)).toBeGreaterThan(trialLosses(level));
      const par = challengePar('trial', level);
      expect(par.goldScore ?? 0).toBeLessThan(par.parScore);
      expect(par.silverScore ?? 0).toBeLessThan(par.goldScore ?? 0);
    }
  });
});
