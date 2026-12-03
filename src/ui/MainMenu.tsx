import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useGameStore, type MenuScreen } from '../game/core/gameStore';
import { useInputDevice } from '../game/commands/device';
import { BATTLE_IDS, CHALLENGE_IDS } from '../game/modes/modes';
import { storyCleared } from '../game/save/saveManager';
import { CHALLENGE_LEVELS, MAIN_LEVELS } from '../game/world/level';
import { currentSection, sectionProgress } from '../game/campaign/campaign';
import { GAME_VERSION } from '../game/core/changelog';
import { ACHIEVEMENTS } from '../game/progression/achievements';
import { hasMedal, nextStoryLesson } from './lessonAccess';
import { Crest, EXTRA_SCREENS } from './MenuNav';
import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/en';
import { fieldName, modeName, modeSummary, sectionName } from '../i18n/gameText';
import { MenuMoth } from './MenuMoth';
import { SECRETS, secretFound } from './SecretsMenu';
import { screenPad } from './usePadNavigation';
import { MenuIcon, type MenuIconName } from './front/MenuIcon';
import { PlayerChips } from './front/PlayerChips';
import { PromptBar } from './front/PromptBar';

interface Item {
  id: string;
  icon: MenuIconName;
  label: string;
  /** One line under the label: where the player is in it. */
  sub: string;
  select: () => void;
  detail: ReactNode;
}

/** A bar of progress, with its count. */
function Meter({ value, total, label }: { value: number; total: number; label: string }) {
  const share = total > 0 ? Math.min(1, value / total) : 0;
  return (
    <div className="front-meter">
      <span>{label}</span>
      <b>
        {value}/{total}
      </b>
      <i style={{ width: `${share * 100}%` }} />
    </div>
  );
}

/** The co-op mark on the ways to play that two can share. */
function CoopTag() {
  const coop = useGameStore((state) => state.coop);
  return <span className={coop ? 'front-tag on' : 'front-tag'}>{t('front.coopTag')}</span>;
}

const EXTRA_ICONS: Partial<Record<MenuScreen, MenuIconName>> = {
  journal: 'journal',
  guide: 'guide',
  leaderboard: 'leaderboard',
  achievements: 'achievements',
  wardrobe: 'wardrobe',
  settings: 'settings',
  credits: 'credits',
};

/**
 * The main menu, as a game's front end: a column of big choices down the left over the Academy
 * courtyard, and beside it a card about the one in focus. The D-pad, stick or arrow keys move
 * down the column, A or Enter chooses, B or Escape goes back (out of the Extras, or to the
 * title). Mouse and touch work as they would anywhere; on a phone the card folds into each
 * choice's own line.
 */
/** Where the menu was left: the list showing and the choice on it, for coming back to. */
const menuMemory: { view: 'main' | 'extras'; active: string } = { view: 'main', active: 'story' };

export function MainMenu() {
  const save = useGameStore((state) => state.save);
  const lastPlayed = useGameStore((state) => state.levelId);
  const startDay = useGameStore((state) => state.startDay);
  const showScreen = useGameStore((state) => state.showScreen);
  const showTitle = useGameStore((state) => state.showTitle);
  const coop = useGameStore((state) => state.coop);
  const graphics = useGameStore((state) => state.settings.graphics);
  const device = useInputDevice((state) => state.device);
  // Coming back from a screen opened here lands on the choice that opened it.
  const [view, setView] = useState<'main' | 'extras'>(menuMemory.view);
  const [active, setActive] = useState(menuMemory.active);
  useEffect(() => {
    menuMemory.view = view;
    menuMemory.active = active;
  }, [view, active]);
  const list = useRef<HTMLDivElement>(null);

  const earned = Object.keys(save.achievements).length;
  const visibleAchievements = ACHIEVEMENTS.filter((achievement) => !achievement.secret).length;
  const anySecret = SECRETS.some((id) => secretFound(save.secrets, save.achievements, id));
  const found = SECRETS.filter((id) => secretFound(save.secrets, save.achievements, id)).length;
  const next = nextStoryLesson(save, lastPlayed);
  const fresh = save.campaign.day === 0;
  const cleared = MAIN_LEVELS.filter((level) => storyCleared(save, level.id)).length;
  const section = currentSection(save.campaign);
  const progress = sectionProgress(save.campaign);
  const medals = CHALLENGE_LEVELS.filter(
    (level) => level.challenge && hasMedal(save, level.challenge.mode, level.id),
  ).length;
  const record = Object.values(save.battles).reduce(
    (sum, entry) => ({ won: sum.won + entry.won, lost: sum.lost + entry.lost }),
    { won: 0, lost: 0 },
  );
  const p1 = t(
    device === 'pad'
      ? 'front.device.pad'
      : device === 'touch'
        ? 'front.device.touch'
        : 'front.device.keyboard',
  );

  const main: Item[] = [
    {
      id: 'story',
      icon: 'story',
      label: fresh ? t('menu.beginStory') : t('menu.continueStory'),
      sub: t('menu.storyWhere', { section: sectionName(section), day: save.campaign.day + 1 }),
      select: () => showScreen('camp'),
      detail: (
        <>
          <p className="eyebrow">
            {t('menu.card.story')} <CoopTag />
          </p>
          <h2>{sectionName(section)}</h2>
          <p>{modeSummary('campaign')}</p>
          <Meter
            value={progress.parts}
            total={progress.partsTotal}
            label={t('front.meter.parts', { day: save.campaign.day + 1 })}
          />
        </>
      ),
    },
    {
      id: 'time',
      icon: 'time',
      label: t('menu.card.timeAttack'),
      sub: t('menu.card.timeAttackDetail', { cleared, total: MAIN_LEVELS.length }),
      select: () => showScreen('map'),
      detail: (
        <>
          <p className="eyebrow">{t('menu.card.timeAttack')}</p>
          <h2>{t('front.time.title')}</h2>
          <p>{modeSummary('lessons')}</p>
          <Meter value={cleared} total={MAIN_LEVELS.length} label={t('front.meter.lessons')} />
          <button
            type="button"
            className="front-quick"
            onClick={() => startDay(next.id, 'lessons')}
          >
            {t('menu.timeAttackNext', { lesson: fieldName(next) })}
          </button>
        </>
      ),
    },
    {
      id: 'challenges',
      icon: 'challenges',
      label: t('menu.card.challenges'),
      sub: t('menu.card.challengesDetail', { medals, total: CHALLENGE_LEVELS.length }),
      select: () => showScreen('challenges'),
      detail: (
        <>
          <p className="eyebrow">
            {t('menu.card.challenges')} <CoopTag />
          </p>
          <h2>{t('front.challenges.title')}</h2>
          <p>
            {t('menu.card.challengesBlurb', {
              count: CHALLENGE_IDS.length,
              names: CHALLENGE_IDS.map(modeName).join(', '),
            })}
          </p>
          <Meter value={medals} total={CHALLENGE_LEVELS.length} label={t('front.meter.medals')} />
        </>
      ),
    },
    {
      id: 'battles',
      icon: 'battles',
      label: t('menu.card.battles'),
      sub: t('menu.card.battlesDetail', { won: record.won, lost: record.lost }),
      select: () => showScreen('battles'),
      detail: (
        <>
          <p className="eyebrow">{t('menu.card.battles')}</p>
          <h2>{t('front.battles.title')}</h2>
          <p>{t('menu.card.battlesBlurb', { names: BATTLE_IDS.map(modeName).join(', ') })}</p>
          <p className="front-record">
            <b>{record.won}</b> {t('front.won')} · <b>{record.lost}</b> {t('front.lost')}
          </p>
        </>
      ),
    },
    {
      id: 'players',
      icon: 'players',
      label: t('front.players.title'),
      sub: coop ? t('front.players.coop', { p1 }) : t('front.players.solo', { p1 }),
      select: () => showScreen('players'),
      detail: (
        <>
          <p className="eyebrow">{t('front.players.title')}</p>
          <h2>{coop ? t('front.players.twoUp') : t('front.players.oneUp')}</h2>
          <p>{t('front.players.blurb')}</p>
          <p className="note">{t('front.players.where')}</p>
        </>
      ),
    },
    {
      id: 'extras',
      icon: 'extras',
      label: t('menu.extras'),
      sub: t('front.extras.sub', { earned }),
      select: () => {
        setView('extras');
        setActive(EXTRA_SCREENS[0][0]);
      },
      detail: (
        <>
          <p className="eyebrow">{t('menu.extras')}</p>
          <h2>{t('front.extras.title')}</h2>
          <p>
            {EXTRA_SCREENS.filter(([screen]) => screen !== 'settings')
              .map(([, label]) => t(label))
              .join(' · ')}
            {anySecret && ` · ${t('secrets.title')}`}
          </p>
          <Meter
            value={earned}
            total={Math.max(visibleAchievements, earned)}
            label={t('nav.achievements')}
          />
        </>
      ),
    },
    {
      id: 'settings',
      icon: 'settings',
      label: t('nav.settings'),
      sub: t('front.settings.sub', { graphics: t(`front.graphics.${graphics}` as MessageKey) }),
      select: () => showScreen('settings'),
      detail: (
        <>
          <p className="eyebrow">{t('nav.settings')}</p>
          <h2>{t('front.settings.title')}</h2>
          <p>{t('front.settings.blurb')}</p>
        </>
      ),
    },
  ];

  const extraItem = (screen: MenuScreen, label: MessageKey): Item => ({
    id: screen,
    icon: EXTRA_ICONS[screen] ?? 'extras',
    label: t(label),
    sub:
      screen === 'achievements'
        ? `${earned}/${Math.max(visibleAchievements, earned)}`
        : t(`front.extra.${screen}` as MessageKey),
    select: () => showScreen(screen),
    detail: (
      <>
        <p className="eyebrow">{t('menu.extras')}</p>
        <h2>{t(label)}</h2>
        <p>{t(`front.extra.${screen}` as MessageKey)}</p>
      </>
    ),
  });
  const extras: Item[] = [
    ...EXTRA_SCREENS.filter(([screen]) => screen !== 'settings').map(([screen, label]) =>
      extraItem(screen, label),
    ),
    ...(anySecret
      ? [
          {
            id: 'secrets',
            icon: 'secrets' as const,
            label: t('secrets.title'),
            sub: t('front.extra.secretsFound', { found, total: SECRETS.length }),
            select: () => showScreen('secrets'),
            detail: (
              <>
                <p className="eyebrow">{t('menu.extras')}</p>
                <h2>{t('secrets.title')}</h2>
                <p>{t('front.extra.secrets')}</p>
              </>
            ),
          },
        ]
      : []),
    {
      id: 'back',
      icon: 'back',
      label: t('front.back'),
      sub: t('front.backSub'),
      select: () => {
        setView('main');
        setActive('extras');
      },
      detail: (
        <>
          <p className="eyebrow">{t('menu.extras')}</p>
          <h2>{t('front.back')}</h2>
        </>
      ),
    },
  ];
  const items = view === 'main' ? main : extras;
  const current = items.find((item) => item.id === active) ?? items[0];

  // Opening or closing the Extras puts focus on the choice it lands on.
  const landed = useRef(false);
  useEffect(() => {
    if (!landed.current) {
      landed.current = true;
      return;
    }
    list.current
      ?.querySelector<HTMLElement>('[data-current="true"]')
      ?.focus({ preventScroll: true });
  }, [view]);

  // Back: out of the Extras, or from the main list to the title.
  useEffect(() => {
    screenPad.back = () => {
      if (view === 'extras') {
        setView('main');
        setActive('extras');
      } else showTitle();
      return true;
    };
    return () => {
      screenPad.back = null;
    };
  }, [view, showTitle]);

  return (
    <main className={`front ${view}`}>
      <header className="front-head">
        <p className="eyebrow crest-line">
          <Crest />
          {t('nav.title')}
        </p>
        <PlayerChips />
      </header>
      <div className="front-body">
        <div className="front-column">
          <h1 className="front-logo">{t('menu.title')}</h1>
          <p className="front-subtitle">
            {view === 'extras'
              ? t('menu.extras')
              : fresh
                ? t('menu.subtitleFirst')
                : t('menu.subtitle', { day: save.campaign.day + 1 })}
          </p>
          <div className="front-list" ref={list} role="menu" key={view}>
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className={item.id === current.id ? 'front-item current' : 'front-item'}
                data-current={item.id === current.id}
                data-primary={i === 0 ? true : undefined}
                autoFocus={item.id === current.id}
                style={{ animationDelay: `${i * 40}ms` }}
                onClick={item.select}
                onFocus={() => setActive(item.id)}
                onPointerEnter={() => setActive(item.id)}
              >
                <MenuIcon name={item.icon} />
                <span className="front-item-text">
                  <strong>{item.label}</strong>
                  <small>{item.sub}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
        <aside className="front-detail" key={`${view}-${current.id}`} aria-live="polite">
          {current.detail}
        </aside>
      </div>
      <footer className="front-foot">
        <span className="front-version">v{GAME_VERSION}</span>
        <PromptBar />
      </footer>
      <MenuMoth page="menu" />
    </main>
  );
}
