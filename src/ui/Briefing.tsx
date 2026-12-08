import { useState, type ReactNode } from 'react';
import { t } from '../i18n/i18n';
import { useGameStore } from '../game/core/gameStore';
import { chapterOf, LESSON_STORY } from '../game/story/story';
import { shardCount, type LevelDefinition } from '../game/world/level';
import { AshwickPortrait } from './Portrait';
import { MODES } from '../game/modes/modes';
import { ModeTargets } from './ModeTargets';
import { kindsOf, OptionalTreasure, SquadRoster } from './SquadRoster';
import { fieldTitle, formatTime } from './format';
import { MenuPrompt } from './Glyph';
import { PAD } from '../game/commands/bindings';
import { KindGlyph } from './KindGlyph';
import { SPROUTS } from '../game/workers/sprouts';
import { afterFirstSentence, firstSentence } from './glance';

/** One thing the day holds, as a picture and a number: no sentence needed. */
function Chip({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <li title={label}>
      <span className="glance-icon" aria-hidden="true">
        {icon}
      </span>
      <strong>{value}</strong>
      <span className="sr-only">{label}</span>
    </li>
  );
}

/** The squad by kind: each kind's head and how many start. */
function SquadChips({ level }: { level: LevelDefinition }) {
  return (
    <>
      {kindsOf(level).map(({ kind, count }) => (
        <li key={kind} className={`kind ${kind}`} title={SPROUTS[kind].plural}>
          <KindGlyph kind={kind} />
          <strong>{count > 0 ? count : '+'}</strong>
          <span className="sr-only">{SPROUTS[kind].plural}</span>
        </li>
      ))}
    </>
  );
}

/** The begin and back buttons, then More for everything else. */
function Actions({
  back,
  more,
  setMore,
}: {
  back: string;
  more: boolean;
  setMore: (open: boolean) => void;
}) {
  const beginDay = useGameStore((state) => state.beginDay);
  const leaveDay = useGameStore((state) => state.leaveDay);
  return (
    <>
      <button type="button" onClick={beginDay} autoFocus>
        {t('ui.briefing.beginTheDay')} <MenuPrompt keyName="Enter" button={PAD.a} />
      </button>
      <div className="briefing-row">
        <button type="button" className="secondary" onClick={leaveDay}>
          {back}
        </button>
        <button
          type="button"
          className="secondary briefing-more-toggle"
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          {more ? t('results.less') : t('results.more')} {more ? '▴' : '▾'}
        </button>
      </div>
    </>
  );
}

/**
 * Shown over the waiting field before a Time Attack, challenge or battle day starts (a story
 * day opens straight on the field, J2). At a glance (I6): the field's name, what
 * the day holds as pictures and numbers, and one line. Proctor Ashwick's word, the squad's
 * knacks, the rules and the medals wait behind More.
 */
export function Briefing({ level }: { level: LevelDefinition }) {
  const mode = useGameStore((state) => state.playMode);
  const rival = useGameStore((state) => state.rival);
  const [more, setMore] = useState(false);
  const chapter = chapterOf(level.stage);
  // Ashwick's word on the lesson belongs to the story; the other modes open on their rules.
  const story = mode === 'lessons' ? LESSON_STORY[level.id] : undefined;

  return (
    <div className="screen overlay briefing">
      <div className="panel" role="dialog" aria-labelledby="briefing-title">
        <p className="eyebrow">
          {mode === 'lessons' ? `${chapter.label} · ${chapter.title}` : MODES[mode].name}
          {level.difficulty === 'hard' ? ` ${t('ui.briefing.hard')}` : ''}
        </p>
        <h1 id="briefing-title">{fieldTitle(level)}</h1>
        <ul className="glance">
          <Chip icon="☀" value={`${shardCount(level)}`} label={t('results.n.shards')} />
          <SquadChips level={level} />
          <Chip icon="⏱" value={formatTime(level.dayLength)} label={t('results.n.time')} />
        </ul>
        <p className="brief">{firstSentence(level.brief)}</p>
        <Actions back={t('ui.briefing.back')} more={more} setMore={setMore} />
        {more && (
          <div className="briefing-more">
            {story && (
              <figure className="speech">
                <AshwickPortrait />
                <div>
                  <blockquote>{story.briefing}</blockquote>
                  <figcaption>{t('ui.briefing.proctorAshwick')}</figcaption>
                </div>
              </figure>
            )}
            {afterFirstSentence(level.brief) && (
              <p className="brief">{afterFirstSentence(level.brief)}</p>
            )}
            <OptionalTreasure level={level} />
            <SquadRoster level={level} />
            <ModeTargets level={level} mode={mode} rival={rival} />
          </div>
        )}
      </div>
    </div>
  );
}
