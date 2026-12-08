import { useEffect, useState } from 'react';
import type { CampaignState } from '../game/campaign/campaign';
import { currentSection } from '../game/campaign/campaign';
import { useGameStore } from '../game/core/gameStore';
import { t } from '../i18n/i18n';
import { SectionMap } from './CampScreen';
import { REPLAY_SECONDS, replayFrame, replayView, type DayPath } from './dayReplay';

/**
 * See your day afterwards (L6): on the day's card, a tap plays the Warden's path over the
 * section's map in a few seconds, with each haul flashing at the Kiln as it lands. Only on a
 * tap: nothing plays by itself.
 */
export function DayReplay({ state }: { state: CampaignState }) {
  const path = useGameStore((store) => store.dayPath);
  const [playing, setPlaying] = useState(false);
  if (!path || path.track.length < 4) return null;
  return playing ? (
    <ReplayMap state={state} path={path} onClose={() => setPlaying(false)} />
  ) : (
    <button
      type="button"
      className="secondary small day-replay-open"
      onClick={() => setPlaying(true)}
    >
      {t('replay.watch')}
    </button>
  );
}

function ReplayMap({
  state,
  path,
  onClose,
}: {
  state: CampaignState;
  path: DayPath;
  onClose: () => void;
}) {
  const [run, setRun] = useState(0);
  const [share, setShare] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const next = Math.min(1, (now - start) / 1000 / REPLAY_SECONDS);
      setShare(next);
      if (next < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run]);
  const kiln = currentSection(state).level.kiln;
  const shot = replayFrame(path, share);
  return (
    <div className="day-replay">
      <SectionMap
        state={state}
        view={replayView(path, kiln)}
        overlay={(px, pz) => (
          <g className="replay-overlay">
            <polyline
              className="replay-path"
              points={shot.walked.map(([x, z]) => `${px(x)},${pz(z)}`).join(' ')}
            />
            {shot.flashes.map((age, i) => (
              <circle
                key={i}
                className="replay-flash"
                cx={px(kiln.x)}
                cy={pz(kiln.z)}
                r={12 + age * 28}
                opacity={1 - age}
              />
            ))}
            {shot.at && (
              <circle className="replay-warden" cx={px(shot.at[0])} cy={pz(shot.at[1])} r={6} />
            )}
          </g>
        )}
      />
      <p className="replay-count" aria-live="polite">
        {t('replay.home', { count: shot.home })}
      </p>
      <div className="replay-buttons">
        <button type="button" className="secondary small" onClick={() => setRun(run + 1)}>
          {t('replay.again')}
        </button>
        <button type="button" className="secondary small" onClick={onClose}>
          {t('replay.close')}
        </button>
      </div>
    </div>
  );
}
