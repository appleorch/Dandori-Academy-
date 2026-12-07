import { describe, expect, it } from 'vitest';
import type { DayResult } from '../game/core/gameStore';
import { resultNumbers } from './resultNumbers';

function day(extra: Partial<DayResult>): DayResult {
  return {
    treasuresCollected: 5,
    treasuresTotal: 6,
    elapsed: 125.2,
    clearTime: null,
    score: { total: 900 },
    workersAlive: 17,
    campaign: null,
    battle: null,
    challenge: null,
    ...extra,
  } as unknown as DayResult;
}

describe('the results in three numbers (I6)', () => {
  it('never shows more than three', () => {
    const kinds = [
      day({}),
      day({ clearTime: 99 }),
      day({ challenge: { total: 1200 } as DayResult['challenge'] }),
      day({ battle: { outcome: 'won' } as DayResult['battle'] }),
      day({
        campaign: {
          newParts: ['a'],
          survivors: { ember: 3, dew: 2 },
          money: 40,
        } as unknown as DayResult['campaign'],
      }),
    ];
    for (const result of kinds) {
      const numbers = resultNumbers(result);
      expect(numbers.length).toBeGreaterThan(0);
      expect(numbers.length).toBeLessThanOrEqual(3);
      for (const number of numbers) expect(number.icon.length).toBeGreaterThan(0);
    }
  });

  it('leads a cleared lesson with its clear time, an uncleared one with its score', () => {
    expect(resultNumbers(day({ clearTime: 99 }))[0].value).toBe('1:39');
    expect(resultNumbers(day({}))[0].value).toBe('900');
    expect(resultNumbers(day({}))[1].value).toBe('5/6');
  });

  it('gives a story day its parts, the squad home and the coins', () => {
    const numbers = resultNumbers(
      day({
        campaign: {
          newParts: ['a', 'b'],
          survivors: { ember: 3, dew: 2 },
          money: 40,
        } as unknown as DayResult['campaign'],
      }),
    );
    expect(numbers.map((n) => n.value)).toEqual(['+2', '5', '+40']);
  });
});
