import type { DayResult } from '../game/core/gameStore';
import { t } from '../i18n/i18n';
import { formatTime } from './format';

/**
 * The day's result in three numbers at most (I6): what a glance at the results needs, each with
 * a picture instead of a label. Everything else is a tap away.
 */
export interface ResultNumber {
  icon: string;
  value: string;
  /** For screen readers and the tooltip: what the number is. */
  label: string;
}

export function resultNumbers(result: DayResult): ResultNumber[] {
  const shards: ResultNumber = {
    icon: '☀',
    value: `${result.treasuresCollected}/${result.treasuresTotal}`,
    label: t('results.n.shards'),
  };
  const time: ResultNumber = {
    icon: '⏱',
    value: formatTime(result.elapsed),
    label: t('results.n.time'),
  };
  const report = result.campaign;
  if (report) {
    const home = Object.values(report.survivors).reduce((sum, n) => sum + n, 0);
    return [
      { icon: '⚙', value: `+${report.newParts.length}`, label: t('results.n.parts') },
      { icon: '🌱', value: `${home}`, label: t('results.n.home') },
      { icon: '🪙', value: `+${report.money}`, label: t('results.n.coins') },
    ];
  }
  if (result.battle) return [shards, time];
  if (result.challenge) {
    return [
      { icon: '★', value: `${result.challenge.total}`, label: t('results.n.score') },
      shards,
      time,
    ];
  }
  // A lesson: the clear time if everything came home, the haul, and the squad.
  return [
    result.clearTime !== null
      ? { icon: '⏱', value: formatTime(result.clearTime), label: t('results.n.clear') }
      : { icon: '★', value: `${result.score.total}`, label: t('results.n.score') },
    shards,
    { icon: '🌱', value: `${result.workersAlive}`, label: t('results.n.safe') },
  ];
}
