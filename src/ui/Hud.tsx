import { PinnedGoals } from './GoalsPanel';
import { GhostFinger } from './GhostFinger';
import { ENEMY_SPECS, type EnemyKind } from '../game/enemies/enemyKinds';
import { fieldAction, type FieldAction } from './fieldAction';
import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/en';
import { useEffect, useState } from 'react';
import { wardenScreen } from '../game/story/ghostTarget';
import { audio } from '../game/audio/audioManager';
import { useGameStore, type BossSnapshot, type HudSnapshot } from '../game/core/gameStore';
import { fieldTitle, formatTime } from './format';
import { currentSection } from '../game/campaign/campaign';
import { STORY_CAVES } from '../game/campaign/sections';
import type { InputController } from '../game/commands/input';
import { SPROUT_KINDS, SPROUTS } from '../game/workers/sprouts';
import { isChallenge, medalTargets, MODES } from '../game/modes/modes';
import { ESCORT } from '../game/core/config';
import { levelById, type LevelDefinition } from '../game/world/level';
import { RacePanel } from './RacePanel';
import { ClockDial, KindWheel, useFlash, useHudDetails } from './HudParts';
import { KindGlyph } from './KindGlyph';
import { ActionPrompt } from './Glyph';
import { SPEAKER_NAMES, type Speaker } from '../game/story/scenes';
import { AshwickPortrait, QuillPortrait, SprocketPortrait, TindlePortrait } from './Portrait';

/** The portrait for whoever is speaking in a scene (the Warden has none: it is you). */
function speakerPortrait(who: Speaker) {
  if (who === 'sprocket') return <SprocketPortrait mood="muse" />;
  if (who === 'ashwick') return <AshwickPortrait />;
  if (who === 'tindle') return <TindlePortrait />;
  if (who === 'quill') return <QuillPortrait />;
  return null;
}
import { keyLabel, type Action } from '../game/commands/bindings';

const KIND_ACTIONS: readonly Action[] = ['kind1', 'kind2', 'kind3', 'kind4', 'kind5'];
/** From this many in the squad, the HUD suggests sorting it by kind. */
const FORMATION_HINT = 40;

/** How long a remark of the Headmaster's stays up: it fades out over the end of this. */
const SPROCKET_SECONDS = 5.6;

const GUARD_TEXT: Record<BossSnapshot['guard'], MessageKey> = {
  open: 'hud.guard.open',
  armoured: 'hud.guard.armoured',
  shielded: 'hud.guard.shielded',
  dark: 'hud.guard.dark',
};

/** In-day overlay: clock, treasure progress, a day bar marked with each rank's deadline, where
 * the workforce is, and the pause button. */
/**
 * The story's Kiln, while the Warden stands at it: a small chip saying how many wait inside,
 * which opens (on a tap, never on its own) a panel to call them out (ten, all, or one of a kind)
 * or send the squad back in. Walking away closes it. The action key still calls out ten.
 */
function KilnPanel({
  hud,
  touch,
  open,
  setOpen,
}: {
  hud: HudSnapshot;
  touch: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const orderKiln = useGameStore((state) => state.orderKiln);
  const inside = SPROUT_KINDS.reduce((sum, kind) => sum + hud.kilnStock[kind], 0);
  if (!open) {
    return (
      <button
        type="button"
        className="chip knock kiln-chip"
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        {t('hud.kiln.chip', { count: inside })}
      </button>
    );
  }
  // The action key calls out ten of the kind in hand, or of any kind if none of it are inside.
  const keyed =
    hud.kilnStock[hud.selected] > 0 ? hud.selected : SPROUT_KINDS.find((k) => hud.kilnStock[k] > 0);
  return (
    <div className="kiln-panel" role="group" aria-label={t('hud.kiln.title', { count: inside })}>
      <span className="kiln-head">
        <strong>{t('hud.kiln.title', { count: inside })}</strong>
        <button
          type="button"
          className="chip kiln-close"
          aria-label={t('hud.kiln.close')}
          onClick={() => setOpen(false)}
        >
          ×
        </button>
      </span>
      <span className="kiln-room">
        {t('hud.kiln.room', {
          out: hud.total,
          limit: hud.fieldLimit,
          room: Math.max(0, hud.fieldLimit - hud.total),
        })}
      </span>
      <ul className="kiln-kinds">
        {SPROUT_KINDS.filter((kind) => hud.kilnStock[kind] > 0).map((kind) => (
          <li key={kind}>
            <span className="kiln-count">
              <KindGlyph kind={kind} /> {hud.kilnStock[kind]}
            </span>
            {[1, 10].map((count) => (
              <button
                key={count}
                type="button"
                className="chip"
                aria-label={t('hud.kiln.callSome', { count, kind: SPROUTS[kind].plural })}
                onClick={() => orderKiln({ type: 'call', count, kind })}
              >
                +{count}
                {count === 10 && kind === keyed && !touch && <ActionPrompt action="interact" />}
              </button>
            ))}
            <button
              type="button"
              className="chip"
              aria-label={t('hud.kiln.callEvery', { kind: SPROUTS[kind].plural })}
              onClick={() => orderKiln({ type: 'call', count: Infinity, kind })}
            >
              {t('hud.kiln.all')}
            </button>
          </li>
        ))}
      </ul>
      <div className="kiln-actions">
        <button
          type="button"
          className="chip knock"
          disabled={inside === 0}
          onClick={() => orderKiln({ type: 'call', count: Infinity })}
        >
          {t('hud.kiln.callAll')}
        </button>
        <button
          type="button"
          className="chip"
          disabled={hud.squad === 0}
          onClick={() => orderKiln({ type: 'in' })}
        >
          {t('hud.kiln.sendIn')}
        </button>
      </div>
    </div>
  );
}

/** Whether a pace mark is near: half a minute before its time, and a moment after (J3). */
function nearPace(at: number, spent: number): boolean {
  return at - spent < 30 && spent - at < 3;
}

/** The name of the place a way down leads to, wherever it is written. */
function placeName(id: string, level: LevelDefinition | null): string {
  return (
    levelById(id)?.name ??
    STORY_CAVES.find((cave) => cave.id === id)?.name ??
    (level?.floors ?? []).find((floor) => floor.id === id)?.name ??
    levelById(level?.id ?? '')?.floors?.find((floor) => floor.id === id)?.name ??
    t('hud.theWayDown')
  );
}

export function Hud({
  level,
  touch,
  input,
}: {
  level: LevelDefinition;
  touch: boolean;
  input?: InputController;
}) {
  const hud = useGameStore((state) => state.hud);
  const bindings = useGameStore((state) => state.settings.bindings);
  const mode = useGameStore((state) => state.playMode);
  const race = useGameStore((state) => state.race);
  const phase = useGameStore((state) => state.phase);
  const pause = useGameStore((state) => state.pause);
  const hint = useGameStore((state) => state.hint);
  const guide = useGameStore((state) => state.guide);
  const netStatus = useGameStore((state) => state.online?.status ?? null);
  const skipTutorial = useGameStore((state) => state.skipTutorial);
  const sprocket = useGameStore((state) => state.sprocket);
  const nearSecret = useGameStore((state) => state.nearSecret);
  const nearKiln = useGameStore((state) => state.nearKiln);
  const inScene = useGameStore((state) => state.scene !== null);
  const nearSprouts = useGameStore((state) => state.nearSprouts);
  const orderKiln = useGameStore((state) => state.orderKiln);
  const nearTelescope = useGameStore((state) => state.nearTelescope);
  const nearPhoto = useGameStore((state) => state.nearPhoto);
  const bossIntro = useGameStore((state) => state.bossIntro);
  const showBossIntro = useGameStore((state) => state.showBossIntro);
  const openPoker = useGameStore((state) => state.openPoker);
  const nearDescent = useGameStore((state) => state.nearDescent);
  const nearAscent = useGameStore((state) => state.nearAscent);
  const mapView = useGameStore((state) => state.mapView);
  // A way down may lead to a lesson's cave, a story cave or an Expedition's next floor: the
  // button shows whichever it is, and shows even when the place has no name to give.
  const below = nearDescent ? { name: placeName(nearDescent, level) } : undefined;
  const campaign = useGameStore((state) => state.save.campaign);
  const [details, toggleDetails] = useHudDetails();
  // A calm HUD (J3): each count opens when it changes, then folds back out of the way. The
  // details toggle opens them all.
  const [kindsFlash, openKinds] = useFlash(`${hud?.selected}-${hud?.throwAny}`, 2500);
  const [shardsFlash] = useFlash(hud?.treasuresCollected, 3000);
  const [moneyFlash] = useFlash(hud?.treasureValue, 3000);
  const [healthFlash] = useFlash(hud?.captainHp, 3000);
  // The Kiln's panel opens on a tap (its chip, or the action button on a phone) and closes
  // when the Warden walks away.
  const [kilnOpen, setKilnOpen] = useState(false);
  useEffect(() => {
    if (!nearKiln) setKilnOpen(false);
  }, [nearKiln]);
  useEffect(() => {
    if (!hint) return;
    audio.play('hint');
    audio.speak('ashwick', hint);
  }, [hint]);
  // The Headmaster's remarks are spoken as well as shown.
  useEffect(() => {
    if (sprocket) audio.speak('sprocket', sprocket.text);
  }, [sprocket]);

  // The guided morning's highlight on a control of the phone's own (J2): the stick or the
  // action button glows until the step is done.
  const control = guide?.control ?? null;
  useEffect(() => {
    const root = document.documentElement;
    if (control) root.dataset.guideGlow = control;
    else delete root.dataset.guideGlow;
    return () => {
      delete root.dataset.guideGlow;
    };
  }, [control]);
  // The Headmaster's banner leaves once it has faded, so it never sits in the way unseen.
  const remark = sprocket?.id;
  useEffect(() => {
    if (remark === undefined) return;
    const timer = window.setTimeout(() => {
      useGameStore.setState((state) => (state.sprocket?.id === remark ? { sprocket: null } : {}));
    }, SPROCKET_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [remark]);
  if (!hud) return null;
  const elapsed = level.dayLength > 0 ? 1 - hud.timeLeft / level.dayLength : 0;
  // On a phone, one action button offers whatever is at hand (I5) instead of a chip for each.
  const action = touch
    ? actionAtHand(
        fieldAction({
          secret: nearSecret,
          telescope: nearTelescope,
          below: below !== undefined,
          ascent: nearAscent,
          sprouts: nearSprouts,
          kiln: nearKiln && !kilnOpen,
          photo: nearPhoto !== null,
          inScene,
          mapView,
        }),
      )
    : null;
  function actionAtHand(
    id: FieldAction | null,
  ): { id: FieldAction; label: string; run: () => void } | null {
    if (!hud) return null;
    const interact = () => input?.queueInteract();
    switch (id) {
      case 'knock':
        return { id, label: t('hud.knock'), run: openPoker };
      case 'telescope':
        return { id, label: t('hud.telescope'), run: interact };
      case 'goDown':
        return { id, label: t('hud.goDown', { place: below?.name ?? '' }), run: interact };
      case 'goUp':
        return { id, label: t('hud.goUp'), run: interact };
      case 'pluck':
        return {
          id,
          label: t('hud.pluck', { count: nearSprouts }),
          run: () => orderKiln({ type: 'pluck' }),
        };
      case 'kiln': {
        const inside = SPROUT_KINDS.reduce((sum, kind) => sum + hud.kilnStock[kind], 0);
        return { id, label: t('hud.kiln.chip', { count: inside }), run: () => setKilnOpen(true) };
      }
      case 'photo':
        return {
          id,
          label: `📷 ${t('hud.photo', { name: ENEMY_SPECS[nearPhoto as EnemyKind]?.name ?? nearPhoto ?? '' })}`,
          run: () => input?.queuePhoto(),
        };
      default:
        return null;
    }
  }
  const story = mode === 'campaign';
  const untimed = level.untimed === true;
  // The story counts Great Clock parts: those home before today, and those brought home today.
  const section = story ? currentSection(campaign) : null;
  const partsHome = section
    ? section.parts.filter((id) => campaign.parts[id] !== undefined || hud.treasureIds.includes(id))
        .length
    : 0;
  const sunset = story && hud.timeLeft <= 60;
  // The day bar marks the pace Platinum and Diamond need, in challenges that time the day.
  const marks = isChallenge(mode)
    ? medalTargets(mode, level).flatMap((target) =>
        target.finishBy === null ? [] : [{ rank: target.rank, at: target.finishBy }],
      )
    : [];
  const live = hud.challenge;
  const squadSize = SPROUT_KINDS.reduce((sum, kind) => sum + hud.squadKinds[kind], 0);
  const kindsOpen = details || kindsFlash;
  const shardsOpen = details || shardsFlash;
  const moneyOpen = details || moneyFlash;
  const lowHealth = hud.captainHp <= Math.max(1, Math.floor(hud.captainMaxHp / 3));
  const healthOpen = details || healthFlash || lowHealth;
  const spent = level.dayLength - hud.timeLeft;
  const nearMarks = details ? marks : marks.filter((mark) => nearPace(mark.at, spent));
  // Where the workforce is: along the bottom on a desktop; on touch, up top, clear of the controls.
  const counts = (
    <div className={touch ? 'hud-row counts' : 'hud-row bottom'}>
      {!kindsOpen && (
        <button
          type="button"
          className="chip squad-kinds folded"
          onClick={openKinds}
          aria-label={t('hud.squadFolded', { count: squadSize })}
          title={t('hud.squadFoldedTitle')}
        >
          {hud.throwAny ? (
            <small>{t('hud.any')}</small>
          ) : (
            hud.selected && <KindGlyph kind={hud.selected} />
          )}{' '}
          {squadSize}
        </button>
      )}
      {kindsOpen && (
        <div className="chip squad-kinds" aria-label={t('hud.squadByKind')}>
          {SPROUT_KINDS.map((kind, i) =>
            hud.squadKinds[kind] > 0 || hud.selected === kind ? (
              <button
                key={kind}
                type="button"
                className={hud.selected === kind ? `kind ${kind} chosen` : `kind ${kind}`}
                onClick={() => input?.queueSelect(kind)}
                aria-label={`${hud.squadKinds[kind]} ${SPROUTS[kind].plural}${hud.selected === kind ? t('hud.chosenToThrow') : ''}`}
                aria-pressed={hud.selected === kind}
                title={`${SPROUTS[kind].plural}: ${SPROUTS[kind].knack}${
                  touch || !keyLabel(bindings, KIND_ACTIONS[i])
                    ? ''
                    : ` (${keyLabel(bindings, KIND_ACTIONS[i])})`
                }`}
              >
                <KindGlyph kind={kind} /> {hud.squadKinds[kind]}
                {hud.selected === kind && <small>{SPROUTS[kind].plural}</small>}
              </button>
            ) : null,
          )}
        </div>
      )}
      {squadSize > 1 && kindsOpen && (
        <button
          type="button"
          className={hud.throwAny ? 'chip any-kind chosen' : 'chip any-kind'}
          onClick={() => input?.queueSelect('any')}
          aria-pressed={hud.throwAny}
          title={t('hud.anyTitle')}
        >
          {t('hud.any')}
        </button>
      )}
      {/* Folds away to nothing while nobody is idle (L2): the "?" in the field says where. */}
      {(hud.idle > 0 || details) && (
        <div className={hud.idle > 0 ? 'chip idle-warning' : 'chip'}>
          <span className="dot idle" /> {t('hud.idle', { count: hud.idle })}
        </div>
      )}
      {squadSize >= FORMATION_HINT && !hud.sorted && !touch && (
        <div className="chip formation-hint" role="status">
          {t('hud.formation', { key: keyLabel(bindings, 'sortSquad') || '—' })}
        </div>
      )}
    </div>
  );

  return (
    <div className={touch ? 'hud touch' : 'hud'}>
      <div className="hud-row">
        <div className="chip hud-level">
          {story
            ? t('hud.storyDay', {
                day: campaign.day + (phase === 'results' ? 0 : 1),
                field: level.name,
              })
            : mode === 'lessons'
              ? fieldTitle(level)
              : `${MODES[mode].name} · ${fieldTitle(level)}`}
        </div>
        <div
          className={
            hud.below
              ? 'chip clock stopped'
              : hud.timeLeft <= 30 && !untimed
                ? 'chip clock urgent'
                : 'chip clock'
          }
          title={
            hud.below
              ? t('hud.clock.below')
              : untimed
                ? t('hud.clock.untimed')
                : story
                  ? t('hud.clock.story')
                  : undefined
          }
        >
          {untimed ? (
            `⏱ ${formatTime(hud.elapsed)}`
          ) : story && !hud.below ? (
            <ClockDial timeLeft={hud.timeLeft} dayLength={level.dayLength} />
          ) : (
            formatTime(hud.timeLeft)
          )}
          {hud.below && ' ⏸'}
        </div>
        {sunset && (
          <div className="chip sunset" role="status">
            {t('hud.sunset')}
          </div>
        )}
        {hud.below ? (
          <div className="chip below-chip">
            {t(mode === 'expedition' ? 'hud.floor' : 'hud.below', {
              place: hud.below,
              got: hud.treasuresCollected,
              of: hud.treasuresTotal,
            })}
          </div>
        ) : (
          <>
            {section ? (
              <>
                {section.parts.length > 0 && (
                  <div className="chip" title={t('hud.partsTitle')}>
                    {t('hud.parts', { got: partsHome, of: section.parts.length })}
                  </div>
                )}
                {moneyOpen && (
                  <div className="chip money-chip" title={t('hud.moneyTitle')}>
                    {t('hud.money', { coins: hud.treasureValue })}
                  </div>
                )}
              </>
            ) : hud.guest ? null : (
              <div
                className="chip"
                title={mode === 'lessons' ? t('hud.shardsLesson') : t('hud.shardsHome')}
              >
                {t(shardsOpen ? 'hud.shards' : 'hud.shardsShort', {
                  got: hud.treasuresCollected,
                  of: hud.treasuresTotal,
                })}
              </div>
            )}
            {hud.guest && hud.escort && (
              <div
                className={
                  hud.guest.held === 'beast' ? 'chip escort-chip down' : 'chip escort-chip'
                }
                role="status"
              >
                {t(`hud.guest.${hud.guest.held ?? 'way'}`, {
                  who: hud.guest.who,
                  errand: hud.guest.errand,
                  distance: hud.escort.distance,
                  hearts: '♥'.repeat(Math.max(0, hud.guest.hp)),
                })}
              </div>
            )}
            {hud.escort && !hud.guest && (
              <div
                className={hud.escort.down > 0 ? 'chip escort-chip down' : 'chip escort-chip'}
                role="status"
              >
                {!hud.escort.started
                  ? t('hud.escort.quiet')
                  : hud.escort.down > 0
                    ? t('hud.escort.down', {
                        seconds: Math.max(0, Math.ceil(ESCORT.dropGrace - hud.escort.down)),
                      })
                    : t('hud.escort.way', { distance: hud.escort.distance })}
              </div>
            )}
            {live && (
              <div className="chip score-chip" title={t('hud.scoreTitle')}>
                {t('hud.score')} <strong>{live.total}</strong>
                {live.next ? (
                  <small className={`rank-${live.next.rank.toLowerCase()}`}>
                    {' '}
                    {t('hud.nextRank', { rank: live.next.rank, score: live.next.score })}
                  </small>
                ) : (
                  <small className="rank-diamond"> {t('hud.diamondPace')}</small>
                )}
              </div>
            )}
          </>
        )}
        {hud.split !== null && (
          <div
            className={hud.split <= 0 ? 'chip split ahead' : 'chip split behind'}
            title={t('hud.splitTitle')}
          >
            {t('hud.pb')} {hud.split <= 0 ? '−' : '+'}
            {Math.abs(hud.split).toFixed(1)}s
          </div>
        )}
        {hud.chain >= 2 && (
          // Keyed so each new link replays the pop. Prefixed: keys must never collide with a
          // sibling's, or React leaves stale copies behind.
          <div key={`chain-${hud.chain}`} className="chip chain" aria-live="polite">
            {t('hud.chain')} <strong>×{hud.chain}</strong>
          </div>
        )}
        {(healthOpen || hud.gear) && (
          <div
            className={lowHealth ? 'chip health low' : 'chip health'}
            aria-label={t('hud.health', { hp: hud.captainHp })}
          >
            {healthOpen && ('♥'.repeat(hud.captainHp) || '0')}
            {hud.gear && <span className="gear"> {hud.gear}</span>}
          </div>
        )}
        <button
          type="button"
          className={details ? 'chip details-toggle open' : 'chip details-toggle'}
          onClick={toggleDetails}
          aria-expanded={details}
          aria-controls="hud-details"
        >
          {details ? t('hud.less') : t('hud.more')}
        </button>
        {phase === 'playing' && (
          <button type="button" className="chip quit" onClick={pause}>
            {t('hud.pause')} {!touch && <ActionPrompt action="pause" />}
          </button>
        )}
      </div>
      {/* Pinned goals (J7): the player's own short list, on a story day. On a phone they wait
          behind More, as the HUD keeps calm there. */}
      {story && (!touch || details) && <PinnedGoals />}
      {details && (
        <div className="hud-details" id="hud-details">
          {level.difficulty === 'hard' && <div className="chip hard-chip">{t('hud.hard')}</div>}
          <div className="chip">
            <span className="dot working" /> {t('hud.working', { count: hud.working })}
          </div>
          {section ? (
            <div
              className={`chip field-chip${hud.total >= hud.fieldLimit ? ' full' : ''}`}
              title={t('hud.fieldTitle')}
            >
              {t('hud.fieldOut', { out: hud.total, limit: hud.fieldLimit })}
            </div>
          ) : (
            <div className="chip">{t('hud.field', { count: hud.total })}</div>
          )}
          {hud.bonusOf > 0 && (
            <div className="chip bonus-chip" title={t('hud.bonusTitle')}>
              {t('hud.bonus', { got: hud.bonusGot, of: hud.bonusOf })}
            </div>
          )}
          {hud.glowcapsOf > 0 && (
            <div className="chip bonus-chip" title={t('hud.glowcapsTitle')}>
              {t('hud.glowcaps', { got: hud.glowcapsGot, of: hud.glowcapsOf })}
            </div>
          )}
        </div>
      )}
      <KindWheel input={input} squad={hud.squadKinds} />
      {bossIntro && (
        <button type="button" className="boss-intro" onClick={() => showBossIntro(null)}>
          <strong>{bossIntro.name}</strong>
          <em>{bossIntro.title}</em>
          <small>{t('hud.clickToSkip')}</small>
        </button>
      )}
      {hud.boss && !bossIntro && (
        <div
          className={`bossbar ${hud.boss.guard}`}
          role="img"
          aria-label={t('hud.bossHealth', {
            name: hud.boss.name,
            percent: Math.round(hud.boss.health * 100),
            guard: t(GUARD_TEXT[hud.boss.guard]),
          })}
        >
          <span className="bossbar-name">
            {hud.boss.name} <small>{t(GUARD_TEXT[hud.boss.guard])}</small>
            {hud.boss.weakTo && (
              <small> {t('hud.weakTo', { kind: SPROUTS[hud.boss.weakTo].plural })}</small>
            )}
          </span>
          <span className="bossbar-track">
            <span className="bossbar-fill" style={{ width: `${hud.boss.health * 100}%` }} />
            {/* Where each phase begins: the fight changes when the bar crosses a mark. */}
            {hud.boss.phases.map((at) => (
              <span key={at} className="bossbar-phase" style={{ left: `${at * 100}%` }} />
            ))}
          </span>
        </div>
      )}
      {hud.twins.length > 0 && (
        <div className="twin-timers" role="status">
          {hud.twins.map((twin) => (
            <div
              key={`twin-${twin.letter}`}
              className="chip twin-timer"
              style={{ borderColor: twin.colour, color: twin.colour }}
            >
              {t('hud.twin', { letter: twin.letter, shape: twin.shape })}{' '}
              <strong>{Math.ceil(twin.left)}s</strong>
            </div>
          ))}
        </div>
      )}
      {race && phase === 'playing' && <RacePanel race={race} />}
      {netStatus && (
        <div className="chip net-status" role="status">
          {netStatus}
        </div>
      )}
      {!hud.below && !untimed && (
        <div
          className="daybar"
          role="img"
          aria-label={t('hud.dayOver', { percent: Math.round(elapsed * 100) })}
        >
          <div className="daybar-fill" style={{ width: `${elapsed * 100}%` }} />
          {nearMarks.map((mark) => (
            <span
              key={mark.rank}
              className={`daybar-mark rank-${mark.rank.toLowerCase()}`}
              style={{ left: `${(mark.at / level.dayLength) * 100}%` }}
              title={t('hud.paceMark', { rank: mark.rank })}
            >
              {mark.rank[0]}
            </span>
          ))}
          <span className="daybar-sun" style={{ left: `${elapsed * 100}%` }} />
        </div>
      )}
      {touch && counts}
      {phase === 'playing' && (
        <div className="callouts">
          {(hud.items.emberbrew > 0 || hud.items.stillwater > 0 || hud.warden !== null) && (
            <p className="chip story-kit" role="status">
              {hud.warden !== null && (
                <span>
                  {t(hud.warden === 1 ? 'hud.warden.1' : 'hud.warden.0')}{' '}
                  <ActionPrompt action="switchWarden" />
                </span>
              )}
              {hud.items.emberbrew > 0 && (
                <span>
                  {' '}
                  {t('hud.emberbrew', { count: hud.items.emberbrew })}{' '}
                  <ActionPrompt action="emberbrew" />
                </span>
              )}
              {hud.items.stillwater > 0 && (
                <span>
                  {' '}
                  {t('hud.stillwater', { count: hud.items.stillwater })}{' '}
                  <ActionPrompt action="stillwater" />
                </span>
              )}
              {hud.brew > 0 && <span> {t('hud.brewed', { seconds: Math.ceil(hud.brew) })}</span>}
            </p>
          )}
          {!touch && nearPhoto && !inScene && (
            <button type="button" className="chip knock photo" onClick={() => input?.queuePhoto()}>
              📷 {t('hud.photo', { name: ENEMY_SPECS[nearPhoto as EnemyKind]?.name ?? nearPhoto })}{' '}
              {!touch && <ActionPrompt action="photo" />}
            </button>
          )}
          {!touch && nearTelescope && (
            <button type="button" className="chip knock" onClick={() => input?.queueInteract()}>
              {t('hud.telescope')} {!touch && <ActionPrompt action="interact" />}
            </button>
          )}
          {!touch && nearSprouts > 0 && !inScene && !nearSecret && !nearTelescope && (
            <button
              type="button"
              className="chip knock pluck"
              onClick={() => orderKiln({ type: 'pluck' })}
            >
              {t('hud.pluck', { count: nearSprouts })}{' '}
              {!touch && <ActionPrompt action="interact" />}
            </button>
          )}
          {nearKiln &&
            !mapView &&
            !inScene &&
            !nearSecret &&
            !nearTelescope &&
            (!touch || kilnOpen) && (
              <KilnPanel hud={hud} touch={touch} open={kilnOpen} setOpen={setKilnOpen} />
            )}
          {!touch && nearSecret && (
            <button type="button" className="chip knock" onClick={openPoker}>
              {t('hud.knock')} {!touch && <ActionPrompt action="interact" />}
            </button>
          )}
          {!touch && below && (
            <button
              type="button"
              className="chip knock descend"
              onClick={() => input?.queueInteract()}
            >
              {t('hud.goDown', { place: below.name })}{' '}
              {!touch && <ActionPrompt action="interact" />}
            </button>
          )}
          {mapView && (
            <div className="chip map-hint" role="status">
              {t(touch ? 'hud.mapHint.touch' : 'hud.mapHint.keys')}
            </div>
          )}
          {!touch && nearAscent && (
            <button
              type="button"
              className="chip knock descend"
              onClick={() => input?.queueInteract()}
            >
              {t('hud.goUp')} {!touch && <ActionPrompt action="interact" />}
            </button>
          )}
          {guide?.ghost && touch && <GhostFinger move={guide.ghost} step={guide.step} />}
          {guide ? (
            <div className="guide-panel" role="status">
              {guide.of > 0 && (
                <small className="guide-step">
                  {t('hud.guideStep', { step: guide.step, of: guide.of })}
                </small>
              )}
              {/* Graded (J2): the line waits until the highlight and the finger have had a go. */}
              <p className={!guide.grade || guide.grade === 'text' ? undefined : 'sr-only'}>
                <strong>{t('hud.ashwick')}</strong> {guide.text}
              </p>
              {guide.skippable && (
                <button
                  type="button"
                  className="chip knock guide-skip"
                  onClick={() => skipTutorial(true)}
                >
                  {t('hud.skipGuide')}
                </button>
              )}
            </div>
          ) : hint ? (
            <p className="coach" role="status">
              <strong>{t('hud.ashwick')}</strong> {hint}
            </p>
          ) : (
            sprocket && (
              <div
                key={`sprocket-${sprocket.id}`}
                className={`sprocket-banner ${sprocket.mood}`}
                role="status"
              >
                <SprocketPortrait mood={sprocket.mood} />
                <p>
                  <strong>{t('hud.sprocket')}</strong>
                  {sprocket.text}
                </p>
              </div>
            )
          )}
        </div>
      )}
      <div className="hud-spacer" />
      {!touch && counts}
      {touch && phase === 'playing' && action && (
        <button
          key={action.id}
          type="button"
          className={`action-button ${action.id}`}
          onClick={action.run}
        >
          {action.label}
        </button>
      )}
      {phase === 'playing' && !hud.below && !untimed && hud.timeLeft <= 30 && hud.timeLeft > 0 && (
        <div className="urgent-vignette" aria-hidden="true" />
      )}
    </div>
  );
}

/** Where the Warden stands on the page, in pixels, followed every frame while `on`. */
function useWardenOnScreen(on: boolean): { x: number; y: number } | null {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!on) {
      setAt(null);
      return;
    }
    let frame = 0;
    const follow = () => {
      const canvas = document.querySelector('.game canvas');
      if (canvas && wardenScreen.on) {
        const box = canvas.getBoundingClientRect();
        const x = box.left + ((wardenScreen.x + 1) / 2) * box.width;
        const y = box.top + ((1 - wardenScreen.y) / 2) * box.height;
        setAt((was) =>
          was && Math.abs(was.x - x) < 1 && Math.abs(was.y - y) < 1 ? was : { x, y },
        );
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [on]);
  return at;
}

/**
 * A story scene's current line: who is speaking, with their portrait, along the bottom of the
 * screen. Click it for the next line, or Skip. Shown even before the day's HUD has anything to
 * show, as the first morning's scene plays before the day begins.
 */
export function ScenePanel() {
  const scene = useGameStore((state) => state.scene);
  const nextSceneLine = useGameStore((state) => state.nextSceneLine);
  const endScene = useGameStore((state) => state.endScene);
  const line = scene ? scene.scene.lines[scene.line] : null;
  // Tindle and the Warden are on the field: their lines are a bubble over the Warden (J12). The
  // others speak on the radio, along the bottom.
  const bubble = line !== null && (line.who === 'tindle' || line.who === 'warden');
  const at = useWardenOnScreen(bubble);
  if (!scene || !line) return null;
  return (
    <div
      className={bubble && at ? 'scene-line bubble' : 'scene-line'}
      style={bubble && at ? { left: at.x, top: at.y } : undefined}
      role="dialog"
      aria-label={t('hud.scene')}
    >
      <button type="button" className="scene-say" onClick={nextSceneLine}>
        {speakerPortrait(line.who)}
        <span>
          <strong>{SPEAKER_NAMES[line.who]}</strong>
          {line.text}
        </span>
      </button>
      <button type="button" className="secondary small scene-skip" onClick={endScene}>
        {t('hud.skip')}
      </button>
    </div>
  );
}
