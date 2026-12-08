import { useRef, useState } from 'react';
import type { CampaignState } from '../../game/campaign/campaign';
import { BUILDINGS, levelOf, type BuildingId } from '../../game/campaign/homeBase';
import { BUILDING_ICON, trayBuildings, type SetDownProblem } from '../../game/hub/buildMode';
import { t } from '../../i18n/i18n';

/** Held this long, a card shows its one line. */
const HINT_HOLD = 380;

export interface Carrying {
  id: BuildingId;
  /** Setting it down builds it (a blueprint) rather than moving it. */
  blueprint: boolean;
  problem: SetDownProblem | null;
}

/**
 * Build mode's tray along the foot of the screen (I2a): a card for every building that can be
 * picked up, with an icon and a cost or rank and no more; held, a card shows one line about it.
 * While a building is carried, the tray gives way to Turn, Set down and Cancel.
 */
export function BuildTray({
  state,
  carrying,
  onPick,
  onTurn,
  onPlace,
  onCancel,
  onClose,
  onUndo,
}: {
  state: CampaignState;
  carrying: Carrying | null;
  onPick: (id: BuildingId) => void;
  onTurn: () => void;
  onPlace: () => void;
  onCancel: () => void;
  onClose: () => void;
  /** Puts the last building moved back where it was (K4), when there is one to undo. */
  onUndo?: () => void;
}) {
  const [hint, setHint] = useState<BuildingId | null>(null);
  const timer = useRef(0);
  const held = useRef(false);
  if (carrying) {
    const cost = BUILDINGS[carrying.id].levels[0].cost;
    return (
      <div className="build-bar carrying" role="toolbar" aria-label={t('build.carrying')}>
        <span className={carrying.problem ? 'build-fit bad' : 'build-fit'} role="status">
          {BUILDING_ICON[carrying.id]}{' '}
          {carrying.problem ? t(`build.problem.${carrying.problem}`) : t('build.fits')}
        </span>
        <button
          type="button"
          className="secondary build-turn"
          onClick={onTurn}
          aria-label={t('build.turn')}
        >
          ↻
        </button>
        <button
          type="button"
          className="primary build-place"
          disabled={carrying.problem !== null}
          onClick={onPlace}
        >
          {carrying.blueprint ? t('build.buildHere', { cost }) : t('build.setDown')}
        </button>
        <button
          type="button"
          className="secondary build-cancel"
          onClick={onCancel}
          aria-label={t('build.cancel')}
        >
          ✕
        </button>
      </div>
    );
  }
  const cards = trayBuildings(state);
  return (
    <div className="build-bar" role="toolbar" aria-label={t('build.tray')}>
      {hint ? (
        <p className="build-hint" role="status">
          <strong>{BUILDINGS[hint].name}</strong> {BUILDINGS[hint].text}
        </p>
      ) : (
        <p className="build-hint soft" role="status">
          {t('build.hintPan')}
        </p>
      )}
      <div className="build-cards">
        {cards.map(({ id, kind }) => {
          const level = levelOf(state.buildings, id);
          const cost = BUILDINGS[id].levels[0].cost;
          const short = kind === 'blueprint' && state.money < cost;
          return (
            <button
              key={id}
              type="button"
              className={`build-card ${kind}${short ? ' short' : ''}`}
              disabled={kind === 'ruin' || short}
              title={BUILDINGS[id].name}
              aria-label={BUILDINGS[id].name}
              onPointerDown={() => {
                held.current = false;
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => {
                  held.current = true;
                  setHint(id);
                }, HINT_HOLD);
              }}
              onPointerUp={() => window.clearTimeout(timer.current)}
              onPointerLeave={() => {
                window.clearTimeout(timer.current);
                setHint(null);
              }}
              onClick={() => {
                // A hold was for reading, not picking up.
                if (held.current) {
                  held.current = false;
                  return;
                }
                setHint(null);
                if (kind !== 'ruin') onPick(id);
              }}
            >
              <span className="build-icon" aria-hidden="true">
                {BUILDING_ICON[id]}
              </span>
              <small>
                {kind === 'ruin'
                  ? '🔒'
                  : kind === 'blueprint'
                    ? `🪙 ${cost}`
                    : kind === 'site'
                      ? '🔨'
                      : '★'.repeat(level)}
              </small>
            </button>
          );
        })}
      </div>
      {onUndo && (
        <button type="button" className="secondary build-undo" onClick={onUndo}>
          ↶ {t('build.undo')}
        </button>
      )}
      <button type="button" className="secondary build-done" onClick={onClose}>
        {t('build.done')}
      </button>
    </div>
  );
}
