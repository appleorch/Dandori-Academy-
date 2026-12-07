import { useEffect, useRef, useState } from 'react';
import { MenuMoth } from './MenuMoth';
import { useGameStore } from '../game/core/gameStore';
import {
  BATTLE_IDS,
  CHALLENGE_IDS,
  challengeTimed,
  medalTargets,
  trialLosses,
  type ChallengeId,
} from '../game/modes/modes';
import { modeBest, modeRank, storyCleared } from '../game/save/saveManager';
import { standings } from '../game/leaderboard/board';
import { MAIN_LEVELS } from '../game/world/level';
import type { LevelDefinition } from '../game/world/levelTypes';
import { boardFocus, timeText, useBoard } from './boardCache';
import { FieldSketch } from './FieldSketch';
import { screenPad } from './usePadNavigation';
import { formatPoints, formatTime } from './format';
import { challengeFieldsOf, challengeLock, hasMedal } from './lessonAccess';
import { MenuNav } from './MenuNav';
import { CoopSwitch } from './CoopSwitch';
import { dailyId, dailyKey, ensureDaily } from '../game/world/daily';
import { bestRank } from '../game/save/saveManager';
import { t } from '../i18n/i18n';
import { levelBrief, levelName, modeName, modeRules, modeSummary } from '../i18n/gameText';

/** One line on what a field's Platinum asks for, by its challenge's rule. */
function paceLine(mode: ChallengeId, level: ReturnType<typeof challengeFieldsOf>[number]): string {
  if (mode === 'growing')
    return t('challenges.pace.growing', { count: level.challenge?.pace ?? 0 });
  if (mode === 'trial') {
    const losses = trialLosses(level);
    return losses === 0
      ? t('challenges.pace.trialNone')
      : t('challenges.pace.trial', { count: losses });
  }
  return challengeTimed(mode, level)
    ? t('challenges.pace.timed', { time: formatTime(level.challenge?.pace ?? 0) })
    : '';
}

/**
 * The daily challenge: a Treasure Hunt field laid out fresh each day (by the UTC date), the
 * same for everyone, with a board of its own. It is made and played through by the test player
 * on first opening, which takes a moment.
 */
function DailyCard() {
  const startDay = useGameStore((state) => state.startDay);
  const save = useGameStore((state) => state.save);
  const [state, setState] = useState<'idle' | 'making' | 'failed'>('idle');
  const key = dailyKey(new Date());
  const best = bestRank(save, dailyId(key));
  return (
    <section className="daily-card">
      <div>
        <p className="eyebrow">{t('challenges.daily.eyebrow', { date: key })}</p>
        <strong>{t('challenges.daily.title')}</strong>
        <p className="note">
          {best ? t('challenges.daily.best', { rank: best }) : t('challenges.daily.blurb')}
        </p>
      </div>
      <button
        type="button"
        disabled={state === 'making'}
        onClick={() => {
          setState('making');
          void ensureDaily(key).then((level) => {
            if (level) startDay(level.id, 'hunt');
            else setState('failed');
          });
        }}
      >
        {state === 'making'
          ? t('challenges.daily.making')
          : state === 'failed'
            ? t('challenges.daily.failed')
            : t('challenges.daily.play')}
      </button>
    </section>
  );
}

/** The doors behind Challenges (J1): each challenge type, then Time Attack and Battles. */
type Door = ChallengeId | 'lessons' | 'battles';
const DOORS: readonly Door[] = [...CHALLENGE_IDS, 'lessons', 'battles'];

/** Where the screen was left: the door open (if any), and the field picked behind each. */
const pickerMemory: { door: ChallengeId | null; field: Partial<Record<ChallengeId, string>> } = {
  door: null,
  field: {},
};

/** How many of the board's best are shown beside a field. */
const BOARD_SHOWN = 5;

/** The Academy board's best on one field, beside it in the picker. */
function FieldBoard({ mode, level }: { mode: ChallengeId; level: LevelDefinition }) {
  const { load } = useBoard();
  const coop = useGameStore((state) => state.coop);
  const me = useGameStore((state) => state.settings.playerId);
  const showScreen = useGameStore((state) => state.showScreen);
  const board =
    load.state === 'ready' ? standings(load.entries, level.id, 'normal', mode, coop) : [];
  const mine = board.findIndex((entry) => entry.player === me);
  return (
    <section className="picker-board" aria-label={t('challenges.board.title')}>
      <h3>{coop ? t('challenges.board.coop') : t('challenges.board.title')}</h3>
      {load.state === 'loading' || load.state === 'idle' ? (
        <p className="note">{t('challenges.board.reading')}</p>
      ) : load.state === 'error' ? (
        <p className="note warn">{t('challenges.board.error')}</p>
      ) : board.length === 0 ? (
        <p className="note">{t('challenges.board.none')}</p>
      ) : (
        <ol>
          {board.slice(0, BOARD_SHOWN).map((entry, i) => (
            <li key={`${entry.player}-${entry.at}`} className={i === mine ? 'me' : undefined}>
              <span className="picker-place">{i + 1}</span>
              <b>{entry.name}</b>
              <span className={`rank-${entry.rank.toLowerCase()}`}>
                {formatPoints(entry.score)}
              </span>
              <small>{timeText(entry)}</small>
            </li>
          ))}
          {mine >= BOARD_SHOWN && (
            <li className="me">
              <span className="picker-place">{mine + 1}</span>
              <b>{board[mine].name}</b>
              <span className={`rank-${board[mine].rank.toLowerCase()}`}>
                {formatPoints(board[mine].score)}
              </span>
              <small>{timeText(board[mine])}</small>
            </li>
          )}
        </ol>
      )}
      <button
        type="button"
        className="secondary small"
        onClick={() => {
          boardFocus.mode = mode;
          boardFocus.level = level.id;
          boardFocus.coop = coop;
          showScreen('leaderboard');
        }}
      >
        {t('challenges.board.whole')}
      </button>
    </section>
  );
}

/** The picked field, beside the picker: its picture, what Platinum asks, your best and the board. */
function FieldDetail({ mode, level }: { mode: ChallengeId; level: LevelDefinition }) {
  const save = useGameStore((state) => state.save);
  const startDay = useGameStore((state) => state.startDay);
  const locked = challengeLock(save, level);
  const rank = modeRank(save, mode, level.id);
  const best = modeBest(save, mode, level.id);
  const platinum = medalTargets(mode, level).find((target) => target.rank === 'Platinum');
  return (
    <aside className="picker-detail" aria-live="polite">
      <FieldSketch level={level} />
      <h2>
        <span className="lesson-number">{level.challenge?.order}</span> {levelName(level)}
      </h2>
      <p className="note picker-brief">{levelBrief(level)}</p>
      {locked ? (
        <p className="note warn">{locked}</p>
      ) : (
        <p className="targets-line">
          {platinum && (
            <span className="rank-platinum">
              {t('challenges.platinumScore', { score: formatPoints(platinum.score) })}
            </span>
          )}{' '}
          <span>{paceLine(mode, level)}</span>
        </p>
      )}
      <p className="note">
        {rank && rank !== 'Copper' ? (
          <span className={`rank-${rank.toLowerCase()}`}>
            {t('challenges.yourBest', { rank, score: formatPoints(best) })}
          </span>
        ) : (
          t('challenges.notWon')
        )}
      </p>
      <button
        type="button"
        className="picker-play"
        disabled={locked !== null}
        onClick={() => startDay(level.id, mode)}
      >
        {t('challenges.play')}
      </button>
      <FieldBoard mode={mode} level={level} />
    </aside>
  );
}

/**
 * One challenge type's fields, in the manner of a map picker: the type's rules on top, its
 * twelve fields as pictures, and the one picked (by hover, focus or a first tap) beside them
 * with what its medals ask and the Academy board's best. A click, A on a pad, or a second tap
 * plays it. Every field was built for its challenge's own rule; the first few are open from the
 * start and each one after opens with a medal on the one before.
 */
function MapPicker({ mode, onBack }: { mode: ChallengeId; onBack: () => void }) {
  const save = useGameStore((state) => state.save);
  const startDay = useGameStore((state) => state.startDay);
  const fields = challengeFieldsOf(mode);
  const won = fields.filter((level) => hasMedal(save, mode, level.id)).length;
  const [picked, setPicked] = useState(
    () => fields.find((level) => level.id === pickerMemory.field[mode])?.id ?? fields[0].id,
  );
  const pick = (id: string): void => {
    pickerMemory.field[mode] = id;
    setPicked(id);
  };
  const level = fields.find((field) => field.id === picked) ?? fields[0];
  // A tap on a field not yet picked picks it; a mouse click, a key or a second tap plays it.
  const press = useRef<{ touch: boolean; wasPicked: boolean } | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const [wide] = useState(() => !window.matchMedia?.('(max-width: 720px)').matches);
  useEffect(() => {
    list.current?.querySelector<HTMLButtonElement>('button.picked')?.focus({ preventScroll: true });
    // Only on opening: focus then moves with the player.
  }, []);

  return (
    <>
      <MenuNav back={{ label: t('challenges.allDoors'), go: onBack }} />
      <h1>{modeName(mode)}</h1>
      <CoopSwitch />
      {/* On a phone the rules fold away under their first line, so the fields are in reach. */}
      <details className="mode-rules" open={wide}>
        <summary className="mode-summary">{modeSummary(mode)}</summary>
        <ul>
          {modeRules(mode).map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <p className="note">{t('challenges.note')}</p>
      </details>
      <p className="challenge-progress">
        {t('challenges.progress', { won, total: fields.length })}
      </p>
      <div className="picker-body">
        <ol
          className="lessons picker-fields"
          ref={list}
          aria-label={t('challenges.fieldsLabel', { mode: modeName(mode) })}
        >
          {fields.map((field) => {
            const locked = challengeLock(save, field);
            const rank = modeRank(save, mode, field.id);
            const classes = ['lesson', 'picker-field'];
            if (locked) classes.push('locked');
            if (field.id === level.id) classes.push('picked');
            return (
              <li key={field.id}>
                <button
                  type="button"
                  className={classes.join(' ')}
                  aria-disabled={locked !== null}
                  aria-pressed={field.id === level.id}
                  title={locked ?? levelBrief(field)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') pick(field.id);
                  }}
                  onPointerDown={(event) => {
                    press.current = {
                      touch: event.pointerType !== 'mouse',
                      wasPicked: field.id === level.id,
                    };
                  }}
                  onFocus={() => pick(field.id)}
                  onClick={() => {
                    const how = press.current;
                    press.current = null;
                    pick(field.id);
                    if (how?.touch && !how.wasPicked) {
                      // On a phone the field's card is above the list: bring it into view.
                      if (!wide)
                        document
                          .querySelector('.picker-detail')
                          ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                      return;
                    }
                    if (!locked) startDay(field.id, mode);
                  }}
                >
                  <FieldSketch level={field} />
                  <span className="picker-field-name">
                    <span className="lesson-number">{field.challenge?.order}</span>
                    <strong>{levelName(field)}</strong>
                  </span>
                  {rank && rank !== 'Copper' && (
                    <span className={`picker-medal rank-${rank.toLowerCase()}`}>{rank}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
        <FieldDetail mode={mode} level={level} />
      </div>
    </>
  );
}

/**
 * The challenges (J1): a row of doors alike, one for each challenge type and one each for Time
 * Attack and Battles. A challenge's door opens its map picker; Back (or B) from there comes to
 * the doors again, and from the doors to the main menu.
 */
export function ChallengeSelect() {
  const save = useGameStore((state) => state.save);
  const showScreen = useGameStore((state) => state.showScreen);
  // Back from a day played behind a door, or from its whole board, comes to that door's picker.
  const [door, setDoor] = useState<ChallengeId | null>(() => pickerMemory.door);
  const left = useRef<Door | null>(null);
  const doors = useRef<HTMLDivElement>(null);
  const open = (next: ChallengeId | null): void => {
    if (door) left.current = door;
    pickerMemory.door = next;
    setDoor(next);
  };
  useEffect(() => {
    screenPad.back = () => {
      if (!pickerMemory.door) return false;
      open(null);
      return true;
    };
    return () => {
      screenPad.back = null;
    };
  });
  useEffect(() => {
    if (door) return;
    const to = left.current ?? DOORS[0];
    doors.current
      ?.querySelector<HTMLButtonElement>(`[data-door="${to}"]`)
      ?.focus({ preventScroll: true });
  }, [door]);

  const cleared = MAIN_LEVELS.filter((level) => storyCleared(save, level.id)).length;
  const record = Object.values(save.battles).reduce(
    (sum, entry) => ({ won: sum.won + entry.won, lost: sum.lost + entry.lost }),
    { won: 0, lost: 0 },
  );
  const tally = (id: Door): string => {
    if (id === 'lessons')
      return t('menu.card.timeAttackDetail', { cleared, total: MAIN_LEVELS.length });
    if (id === 'battles') return t('menu.card.battlesDetail', record);
    const fields = challengeFieldsOf(id);
    const medals = fields.filter((level) => hasMedal(save, id, level.id)).length;
    return t('challenges.door.medals', { medals, total: fields.length });
  };

  return (
    <main className="screen">
      <div className={door ? 'panel wide picker' : 'panel wide'}>
        {door ? (
          <MapPicker key={door} mode={door} onBack={() => open(null)} />
        ) : (
          <>
            <MenuNav />
            <h1>{t('challenges.title')}</h1>
            <p className="note">{t('challenges.doorsIntro')}</p>
            <div className="doors" ref={doors} role="group" aria-label={t('challenges.label')}>
              {DOORS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="door"
                  data-door={id}
                  title={
                    id === 'battles'
                      ? t('menu.card.battlesBlurb', { names: BATTLE_IDS.map(modeName).join(', ') })
                      : modeSummary(id)
                  }
                  onClick={() => {
                    if (id === 'lessons') showScreen('map');
                    else if (id === 'battles') showScreen('battles');
                    else open(id);
                  }}
                >
                  <span className="door-leaf" aria-hidden="true">
                    <i />
                  </span>
                  <strong>{id === 'battles' ? t('nav.battles') : modeName(id)}</strong>
                  <small>{tally(id)}</small>
                </button>
              ))}
            </div>
            <DailyCard />
          </>
        )}
      </div>
      <MenuMoth page="challenges" />
    </main>
  );
}
