import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useGameStore } from '../game/core/gameStore';
import { CHALLENGE_IDS } from '../game/modes/modes';
import { storyCleared } from '../game/save/saveManager';
import { CHALLENGE_LEVELS, MAIN_LEVELS } from '../game/world/level';
import { currentSection, sectionProgress } from '../game/campaign/campaign';
import { WhatsNew } from './VersionInfo';
import { hasMedal, nextStoryLesson } from './lessonAccess';
import { Crest } from './MenuNav';
import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/en';
import { fieldName, modeName, modeSummary, sectionName } from '../i18n/gameText';
import { MenuMoth } from './MenuMoth';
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

/**
 * The main menu, as a game's front end: a column of big choices down the left over the Academy
 * courtyard, and beside it a card about the one in focus. The D-pad, stick or arrow keys move
 * down the column, A or Enter chooses, B or Escape goes back to the title. Three doors (J1):
 * the story, the challenges and the settings; the rest lives at the home base. Mouse and touch work as they would anywhere; on a phone the card folds into each
 * choice's own line.
 */
/** Where the menu was left: the choice on it, for coming back to. */
const menuMemory: { active: string } = { active: 'story' };

export function MainMenu() {
  const save = useGameStore((state) => state.save);
  const lastPlayed = useGameStore((state) => state.levelId);
  const startDay = useGameStore((state) => state.startDay);
  const showScreen = useGameStore((state) => state.showScreen);
  const setOff = useGameStore((state) => state.setOff);
  const showTitle = useGameStore((state) => state.showTitle);
  const graphics = useGameStore((state) => state.settings.graphics);
  // Coming back from a screen opened here lands on the choice that opened it.
  const [active, setActive] = useState(menuMemory.active);
  useEffect(() => {
    menuMemory.active = active;
  }, [active]);
  const list = useRef<HTMLDivElement>(null);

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

  const main: Item[] = [
    {
      id: 'story',
      icon: 'story',
      label: fresh ? t('menu.beginStory') : t('menu.continueStory'),
      sub: t('menu.storyWhere', { section: sectionName(section), day: save.campaign.day + 1 }),
      // A new story starts on the field, with its opening scene (J2); the home base comes after.
      select: () => (fresh ? setOff(section.id, []) : showScreen('camp')),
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
          <p>{t('front.challenges.more')}</p>
          <Meter value={medals} total={CHALLENGE_LEVELS.length} label={t('front.meter.medals')} />
          <Meter value={cleared} total={MAIN_LEVELS.length} label={t('front.meter.lessons')} />
          <p className="front-record">
            <b>{record.won}</b> {t('front.won')} · <b>{record.lost}</b> {t('front.lost')}
          </p>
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

  const items = main;
  const current = items.find((item) => item.id === active) ?? items[0];

  // Back: to the title.
  useEffect(() => {
    screenPad.back = () => {
      showTitle();
      return true;
    };
    return () => {
      screenPad.back = null;
    };
  }, [showTitle]);

  return (
    <main className="front main">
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
            {fresh ? t('menu.subtitleFirst') : t('menu.subtitle', { day: save.campaign.day + 1 })}
          </p>
          <div className="front-list" ref={list} role="menu">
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
        <aside className="front-detail" key={current.id} aria-live="polite">
          {current.detail}
        </aside>
      </div>
      <footer className="front-foot">
        <span className="front-version">
          <WhatsNew />
        </span>
        <PromptBar />
      </footer>
      <MenuMoth page="menu" />
    </main>
  );
}
