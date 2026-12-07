import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { audio } from '../game/audio/audioManager';
import { useGameStore, type MenuScreen } from '../game/core/gameStore';
import { ACHIEVEMENTS } from '../game/progression/achievements';
import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/en';
import { MENU_TAB_EVENT } from './usePadNavigation';
import { PromptBar } from './front/PromptBar';

/**
 * Behind the main menu's Challenges door (J1): the screens its own row of doors (or a map
 * picker) opens, and Back goes to the doors again.
 */
export const CHALLENGE_SCREENS: readonly MenuScreen[] = ['map', 'battles', 'leaderboard'];

/**
 * Things kept at the home base, not on the menu (J1): opened from the Warden's cottage, and
 * Back goes home again.
 */
export const HOME_SCREENS: readonly (readonly [MenuScreen, MessageKey])[] = [
  ['journal', 'nav.journal'],
  ['guide', 'nav.guide'],
  ['achievements', 'nav.achievements'],
  ['wardrobe', 'nav.wardrobe'],
];

const NO_TABS: readonly (readonly [MenuScreen, MessageKey])[] = [];

/**
 * Where Back goes from a screen: home for the home's own things, the challenges' doors from what
 * they open, else the main menu.
 */
export function backScreen(phase: string): MenuScreen {
  if (phase === 'secrets' || HOME_SCREENS.some(([screen]) => screen === phase)) return 'camp';
  return CHALLENGE_SCREENS.includes(phase as MenuScreen) ? 'challenges' : 'menu';
}

/** Knocks on the crest needed to be let in, and how long the Emberlings wait for them. */
const KNOCKS = 5;
const KNOCK_WINDOW_MS = 4000;

/** The Academy crest, which is also a door: knock on it five times. */
export function Crest() {
  const openPoker = useGameStore((state) => state.openPoker);
  const knocks = useRef<number[]>([]);
  const knock = (): void => {
    const now = performance.now();
    knocks.current = [...knocks.current.filter((time) => now - time < KNOCK_WINDOW_MS), now];
    audio.play('knock');
    if (knocks.current.length >= KNOCKS) {
      knocks.current = [];
      audio.play('doorOpen');
      openPoker();
    }
  };
  return (
    <button type="button" className="crest" onClick={knock} aria-label={t('nav.crest')}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 2c5 5 7 9 7 13a7 7 0 0 1-14 0c0-2 1-4 2.5-5.5C8 12 9.5 13 10 14c0-4 0-8 2-12z"
          fill="currentColor"
        />
      </svg>
    </button>
  );
}

/**
 * The head of every screen off the main menu: back (Escape, or B on a pad) to where it was
 * opened from, and tabs across the home's own things. A screen with a step of its own (the
 * challenges' map picker) gives its own `back`.
 */
export function MenuNav({ back }: { back?: { label: string; go: () => void } } = {}) {
  const phase = useGameStore((state) => state.phase);
  const showScreen = useGameStore((state) => state.showScreen);
  const openPoker = useGameStore((state) => state.openPoker);
  const earned = useGameStore((state) => Object.keys(state.save.achievements).length);
  const knowsTheRoom = useGameStore((state) => 'back-room' in state.save.achievements);
  const visible = ACHIEVEMENTS.filter((achievement) => !achievement.secret).length;
  const to = backScreen(phase);
  const home = to === 'camp';
  const tabs = home ? HOME_SCREENS : NO_TABS;

  // LB / RB on a pad, Q / E on the keyboard: along the tabs, round from the last to the first.
  useEffect(() => {
    const onTab = (event: Event): void => {
      const step = (event as CustomEvent<number>).detail;
      const here = tabs.findIndex(([screen]) => screen === phase);
      const next = tabs[(Math.max(0, here) + step + tabs.length) % tabs.length];
      if (next && next[0] !== phase) showScreen(next[0]);
    };
    window.addEventListener(MENU_TAB_EVENT, onTab);
    return () => window.removeEventListener(MENU_TAB_EVENT, onTab);
  }, [tabs, phase, showScreen]);

  return (
    <div className="menu-head">
      <p className="eyebrow crest-line">
        <Crest />
        {t('nav.title')}
        {tabs.length > 0 && <span className="crest-group">{t('nav.home')}</span>}
      </p>
      <nav className="tabs" aria-label={t('nav.label')}>
        <button type="button" className="tab back" onClick={back ? back.go : () => showScreen(to)}>
          ‹{' '}
          {back
            ? back.label
            : home
              ? t('nav.homeBack')
              : to === 'challenges'
                ? t('nav.challenges')
                : t('nav.menu')}
        </button>
        {tabs.map(([screen, label]) => (
          <button
            key={screen}
            type="button"
            className={screen === phase ? 'tab active' : 'tab'}
            aria-current={screen === phase ? 'page' : undefined}
            onClick={() => showScreen(screen)}
          >
            {t(label)}
            {screen === 'achievements' && (
              <span className="tab-count">
                {earned}/{Math.max(visible, earned)}
              </span>
            )}
          </button>
        ))}
        {home && knowsTheRoom && (
          <button type="button" className="tab" onClick={openPoker}>
            {t('nav.backRoom')}
          </button>
        )}
      </nav>
      {phase !== 'camp' &&
        phase !== 'homeBase' &&
        phase !== 'map' &&
        createPortal(
          <div className="screen-prompts">
            <PromptBar tabs={tabs.length > 0 || phase === 'settings'} />
          </div>,
          document.body,
        )}
    </div>
  );
}
