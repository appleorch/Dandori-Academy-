import { useGameStore, type MenuScreen } from '../game/core/gameStore';
import { t } from '../i18n/i18n';
import { openPlayers } from './front/PlayersScreen';

/**
 * The co-op switch, where co-op is offered (the story and the challenges): on or off, and the
 * way to the Players screen, where player 2 joins on a pad of their choosing.
 */
export function CoopSwitch() {
  const coop = useGameStore((state) => state.coop);
  const partnerPad = useGameStore((state) => state.partnerPad);
  const setCoop = useGameStore((state) => state.setCoop);
  const phase = useGameStore((state) => state.phase);
  return (
    <div className="coop-switch">
      <label>
        <input type="checkbox" checked={coop} onChange={(event) => setCoop(event.target.checked)} />
        {t('coop.toggle')}
      </label>
      <button
        type="button"
        className="secondary coop-players"
        onClick={() => openPlayers(phase as MenuScreen)}
      >
        {t('front.players.title')}
      </button>
      {coop && (
        <p className="note">
          {partnerPad !== null ? t('coop.joined') : t('coop.lastPad')} {t('coop.help')}
        </p>
      )}
    </div>
  );
}
