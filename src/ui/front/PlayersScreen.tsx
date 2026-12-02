import { useEffect, useRef, useState } from 'react';
import { audio } from '../../game/audio/audioManager';
import { PAD } from '../../game/commands/bindings';
import { useInputDevice } from '../../game/commands/device';
import { useGameStore, type MenuScreen } from '../../game/core/gameStore';
import { t } from '../../i18n/i18n';
import { PadGlyph } from '../Glyph';
import { padCapture, screenPad } from '../usePadNavigation';
import { lobbyStep, padLabel, type Lobby } from './lobby';
import { MenuIcon } from './MenuIcon';

/** Where Done goes back to: the screen the Players screen was opened from. */
let returnTo: MenuScreen = 'menu';

/** Opens the Players screen, to come back to `from` when done. */
export function openPlayers(from: MenuScreen): void {
  returnTo = from;
  useGameStore.getState().showScreen('players');
}

interface PadInfo {
  index: number;
  name: string;
}

function readPads(): Gamepad[] {
  try {
    return [...(navigator.getGamepads?.() ?? [])].filter(
      (pad): pad is Gamepad => pad !== null && pad.connected,
    );
  } catch {
    return [];
  }
}

function rumble(pad: Gamepad | undefined): void {
  try {
    void pad?.vibrationActuator?.playEffect?.('dual-rumble', {
      duration: 160,
      strongMagnitude: 0.6,
      weakMagnitude: 0.4,
    });
  } catch {
    // Not every pad or browser can rumble.
  }
}

/**
 * Who plays: the join screen. Player 1 plays on the keyboard and mouse, a pad, or the touch
 * screen; player 2 joins by pressing A on a second pad, and leaves with B. Player 1 on the only
 * pad can hand it over with Y and take the keyboard, so one pad and a keyboard make two players
 * either way round. Co-op is played in the story and the challenges.
 */
export function PlayersScreen() {
  const partnerPad = useGameStore((state) => state.partnerPad);
  const coop = useGameStore((state) => state.coop);
  const setPartnerPad = useGameStore((state) => state.setPartnerPad);
  const showScreen = useGameStore((state) => state.showScreen);
  const device = useInputDevice((state) => state.device);
  const [pads, setPads] = useState<PadInfo[]>([]);
  const [lobby, setLobby] = useState<Lobby>(() => {
    const devices = useInputDevice.getState();
    const p1Pad = devices.device === 'pad' ? devices.lastPad : null;
    const store = useGameStore.getState();
    // Co-op switched on without a pad chosen goes to the last pad plugged in, as in a day.
    const last = readPads().at(-1)?.index ?? null;
    const partner = store.partnerPad ?? (store.coop && last !== p1Pad ? last : null);
    return { p1Pad: partner === p1Pad ? null : p1Pad, partner };
  });
  const lobbyRef = useRef(lobby);
  lobbyRef.current = lobby;

  const done = (): void => showScreen(returnTo === 'players' ? 'menu' : returnTo);

  // The lobby reads the pads itself, so the menus' own pad handling stands aside meanwhile.
  useEffect(() => {
    padCapture.active = true;
    screenPad.back = () => {
      done();
      return true;
    };
    const held = new Map<number, boolean[]>();
    for (const pad of readPads())
      held.set(
        pad.index,
        pad.buttons.map((b) => b.pressed),
      );
    let frame = 0;
    let shown = '';
    const tick = (): void => {
      frame = requestAnimationFrame(tick);
      const now = readPads();
      const key = now.map((pad) => `${pad.index}:${pad.id}`).join('|');
      if (key !== shown) {
        shown = key;
        setPads(now.map((pad) => ({ index: pad.index, name: padLabel(pad.id) })));
      }
      const presses = now.map((pad) => {
        const before = held.get(pad.index) ?? [];
        const down = pad.buttons.map((b) => b.pressed || b.value > 0.5);
        held.set(pad.index, down);
        return { index: pad.index, pressed: down.flatMap((d, i) => (d && !before[i] ? [i] : [])) };
      });
      if (!presses.some((press) => press.pressed.length > 0)) return;
      const before = lobbyRef.current;
      const next = lobbyStep(before, presses);
      if (next.partner !== before.partner) {
        if (next.partner !== null) {
          audio.play('select');
          rumble(now.find((pad) => pad.index === next.partner));
        } else audio.play('uiClick');
        setPartnerPad(next.partner);
      }
      if (next.p1Pad !== before.p1Pad || next.partner !== before.partner)
        setLobby({ p1Pad: next.p1Pad, partner: next.partner });
      if (next.done) done();
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      padCapture.active = false;
      screenPad.back = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enter is done, as A is on player 1's pad.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) done();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A pad unplugged elsewhere, or co-op turned off on another screen, empties player 2's seat.
  const partner = coop ? (partnerPad ?? lobby.partner) : null;
  const partnerName = pads.find((pad) => pad.index === partner)?.name;
  const p1Name =
    lobby.p1Pad !== null
      ? (pads.find((pad) => pad.index === lobby.p1Pad)?.name ?? t('front.device.pad'))
      : t(device === 'touch' ? 'front.device.touch' : 'front.device.keyboard');
  const p1Icon = lobby.p1Pad !== null ? 'pad' : device === 'touch' ? 'touch' : 'keyboard';
  const free = pads.filter((pad) => pad.index !== partner && pad.index !== lobby.p1Pad);

  const join = (index: number): void => {
    audio.play('select');
    setPartnerPad(index);
    setLobby({ p1Pad: lobby.p1Pad === index ? null : lobby.p1Pad, partner: index });
  };
  const leave = (): void => {
    setPartnerPad(null);
    setLobby({ ...lobby, partner: null });
  };

  return (
    <main className="front players-screen">
      <header className="front-head">
        <p className="eyebrow">{t('nav.title')}</p>
      </header>
      <div className="players-body">
        <h1 className="front-logo small">{t('front.players.title')}</h1>
        <p className="front-subtitle">{t('front.players.where')}</p>
        <div className="player-seats">
          <section className="player-seat p1 taken">
            <span className="seat-badge">P1</span>
            <MenuIcon name={p1Icon} />
            <strong>{p1Name}</strong>
            <small>{t('front.players.p1Note')}</small>
            {lobby.p1Pad !== null && partner === null && (
              <small className="seat-hint">
                <PadGlyph button={PAD.y} /> {t('front.players.handOver')}
              </small>
            )}
          </section>
          <section className={partner !== null ? 'player-seat p2 taken' : 'player-seat p2'}>
            <span className="seat-badge">P2</span>
            <MenuIcon name="pad" />
            {partner !== null ? (
              <>
                <strong>{partnerName ?? t('front.players.unplugged')}</strong>
                <small className="seat-hint">
                  <PadGlyph button={PAD.b} /> {t('front.players.leaveHint')}
                </small>
                <button type="button" className="secondary" onClick={leave}>
                  {t('front.players.leave')}
                </button>
              </>
            ) : pads.length === 0 ? (
              <>
                <strong>{t('front.players.noPads')}</strong>
                <small>{t('front.players.noPadsNote')}</small>
              </>
            ) : (
              <>
                <strong className="seat-pulse">
                  <PadGlyph button={PAD.a} /> {t('front.players.pressA')}
                </strong>
                <small>{t('front.players.pressANote')}</small>
              </>
            )}
          </section>
        </div>
        {pads.length > 0 && (
          <ul className="pad-list">
            {pads.map((pad) => (
              <li key={pad.index}>
                <MenuIcon name="pad" />
                <span>{pad.name}</span>
                <b>
                  {pad.index === partner
                    ? 'P2'
                    : pad.index === lobby.p1Pad
                      ? 'P1'
                      : t('front.players.free')}
                </b>
                {partner === null && free.includes(pad) && (
                  <button type="button" className="secondary" onClick={() => join(pad.index)}>
                    {t('front.players.makeP2')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="note">
          {partner !== null ? t('front.players.coopOn') : t('front.players.soloNote')}
        </p>
        <button type="button" className="front-done" onClick={done} autoFocus data-primary>
          {t('front.players.done')}
        </button>
      </div>
      <footer className="front-foot">
        <span />
        {device === 'pad' ? (
          <div className="prompt-bar" aria-hidden="true">
            <span>
              <PadGlyph button={PAD.a} />
              {t('front.players.promptJoin')}
            </span>
            <span>
              <PadGlyph button={PAD.b} />
              {t('front.players.promptLeave')}
            </span>
            <span>
              <PadGlyph button={PAD.menu} />
              {t('front.players.done')}
            </span>
          </div>
        ) : (
          device !== 'touch' && (
            <div className="prompt-bar" aria-hidden="true">
              <span>
                <kbd>Enter</kbd>
                {t('front.players.done')}
              </span>
              <span>
                <kbd>Esc</kbd>
                {t('front.prompt.back')}
              </span>
            </div>
          )
        )}
      </footer>
    </main>
  );
}
