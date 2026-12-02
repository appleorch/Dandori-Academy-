import { useInputDevice } from '../../game/commands/device';
import { useGameStore } from '../../game/core/gameStore';
import { t } from '../../i18n/i18n';
import { MenuIcon } from './MenuIcon';

/**
 * Who is playing, in the corner of the main menu: player 1 on whatever they last touched, and
 * player 2 on their pad once joined. Pressing it opens the Players screen.
 */
export function PlayerChips() {
  const device = useInputDevice((state) => state.device);
  const coop = useGameStore((state) => state.coop);
  const showScreen = useGameStore((state) => state.showScreen);
  const p1 = device === 'pad' ? 'pad' : device === 'touch' ? 'touch' : 'keyboard';
  return (
    <button
      type="button"
      className="player-chips"
      onClick={() => showScreen('players')}
      aria-label={t('front.players.title')}
    >
      <span className="player-chip p1">
        <b>P1</b>
        <MenuIcon name={p1} />
      </span>
      <span className={coop ? 'player-chip p2' : 'player-chip p2 empty'}>
        <b>P2</b>
        {coop ? <MenuIcon name="pad" /> : <small>{t('front.players.join')}</small>}
      </span>
    </button>
  );
}
