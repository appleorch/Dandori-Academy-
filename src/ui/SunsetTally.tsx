import { useGameStore } from '../game/core/gameStore';
import type { SunsetFate } from '../game/campaign/campaign';
import { t } from '../i18n/i18n';

/** The safe, the kept and the left, from the sunset's fates. */
export function sunsetCounts(fates: readonly (readonly [number, SunsetFate])[]): {
  safe: number;
  kept: number;
  left: number;
} {
  let safe = 0;
  let kept = 0;
  let left = 0;
  for (const [, fate] of fates) {
    if (fate === 'safe') safe++;
    else if (fate === 'left') left++;
    else kept++;
  }
  return { safe, kept, left };
}

/**
 * The story's sunset count, over the field (K3): how many are safe and how many left to the
 * night, for a moment, while the rings show which is which. A tap anywhere goes on.
 */
export function SunsetTally() {
  const sunset = useGameStore((state) => state.sunset);
  const skip = useGameStore((state) => state.skipSunset);
  if (!sunset) return null;
  const { safe, kept, left } = sunsetCounts(sunset.fates);
  return (
    <button type="button" className="sunset-tally" onClick={skip} autoFocus>
      <span className="sunset-title">{t('sunset.title')}</span>
      <span className="sunset-counts">
        <span className="sunset-safe">{t('sunset.safe', { n: safe })}</span>
        {kept > 0 && <span className="sunset-kept">{t('sunset.kept', { n: kept })}</span>}
        {left > 0 && <span className="sunset-left">{t('sunset.left', { n: left })}</span>}
      </span>
      <span className="sunset-go">{t('sunset.goOn')}</span>
    </button>
  );
}
