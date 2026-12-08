import { adviceFor } from '../game/campaign/advice';
import { CoopSwitch } from './CoopSwitch';
import { useState, type ReactNode } from 'react';
import {
  allPartsHome,
  campaignAbilities,
  currentSection,
  partsOutOfReach,
  sectionCompletion,
  sectionOpen,
  sectionProgress,
  stockTotal,
  totalParts,
  STORY_DIFFICULTIES,
  type CampaignState,
} from '../game/campaign/campaign';
import { CAMPAIGN_SECTIONS } from '../game/campaign/sections';
import { daysLeft } from '../game/campaign/endings';
import { decodeFog, explored, FOG_CELL, fogSize, isSeen } from '../game/campaign/fog';
import { CLOCK_UPGRADES, nextUpgrade, type Ability } from '../game/campaign/upgrades';
import type { MessageKey } from '../i18n/en';
import { useGameStore } from '../game/core/gameStore';
import { relicFor } from '../game/story/relics';
import { SPROUT_KINDS } from '../game/workers/sprouts';
import type { Box } from '../game/navigation/NavGrid';
import { MenuNav } from './MenuNav';
import { t } from '../i18n/i18n';
import {
  kindPlural,
  levelName,
  relicDescription,
  relicName,
  sectionBrief,
  sectionName,
} from '../i18n/gameText';
import { KindGlyph } from './KindGlyph';
import { EndingScreen } from './EndingScreen';

const giftName = (ability: Ability) => t(`gift.${ability}.name` as MessageKey);
const giftText = (ability: Ability) => t(`gift.${ability}.text` as MessageKey);

/** The Kiln's stock after each day, as a small line graph. */
function KilnHistory({ history }: { history: readonly number[] }) {
  const w = 220;
  const h = 48;
  const top = Math.max(1, ...history);
  const points = history
    .map((count, i) => `${(i / (history.length - 1)) * w},${h - (count / top) * (h - 4) - 2}`)
    .join(' ');
  return (
    <figure className="kiln-history">
      <figcaption className="eyebrow">{t('camp.history')}</figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={t('camp.history')}>
        <polyline points={points} fill="none" stroke="#ffb347" strokeWidth={2} />
      </svg>
    </figure>
  );
}

/** Map scale: pixels per world unit. */
const SCALE = 4;

/**
 * The section as the expedition knows it: what stands where, which parts are home and which
 * are still out, what has been opened up, and where the Kiln and the beacons are.
 */
export function SectionMap({
  state,
  onPin,
  overlay,
  view,
}: {
  state: CampaignState;
  onPin?: (x: number, z: number) => void;
  /** Drawn over the map, in its own coordinates (the day's path, L6). */
  overlay?: (px: (x: number) => number, pz: (z: number) => number) => ReactNode;
  /** Only this part of the field, in world units, instead of all of it. */
  view?: { x: number; z: number; w: number; d: number };
}) {
  const section = currentSection(state);
  const level = section.level;
  const done = new Set(state.done);
  const radar = campaignAbilities(state).has('radar');
  const outOfReach = partsOutOfReach(state);
  const seen = decodeFog(state.seen, level);
  const { cols, rows } = fogSize(level);
  const below = (section.caves ?? [])
    .flatMap((cave) => cave.treasures)
    .filter((t) => !done.has(`treasure:${t.id}`)).length;
  const w = level.width * SCALE;
  const h = level.depth * SCALE;
  const px = (x: number) => (x + level.width / 2) * SCALE;
  const pz = (z: number) => (z + level.depth / 2) * SCALE;
  const rect = (box: Box, key: string, className: string) => (
    <rect
      key={key}
      className={className}
      x={px(box.x - box.w / 2)}
      y={pz(box.z - box.d / 2)}
      width={box.w * SCALE}
      height={box.d * SCALE}
    />
  );
  return (
    <svg
      className="camp-map"
      viewBox={
        view ? `${px(view.x)} ${pz(view.z)} ${view.w * SCALE} ${view.d * SCALE}` : `0 0 ${w} ${h}`
      }
      role="img"
      aria-label={t('camp.mapLabel', { section: sectionName(section) })}
      onClick={(event) => {
        if (!onPin) return;
        const box = event.currentTarget.getBoundingClientRect();
        const x = ((event.clientX - box.left) / box.width) * level.width - level.width / 2;
        const z = ((event.clientY - box.top) / box.height) * level.depth - level.depth / 2;
        onPin(x, z);
      }}
    >
      <rect x={0} y={0} width={w} height={h} className="camp-ground" />
      {(level.plateaus ?? []).map((p, i) => rect(p, `p${i}`, 'camp-plateau'))}
      {(level.water ?? []).map((box, i) => rect(box, `w${i}`, 'camp-water'))}
      {(level.bridges ?? []).map((box, i) =>
        rect(box, `b${i}`, done.has(`bridge:${i}`) ? 'camp-bridge' : 'camp-water'),
      )}
      {level.obstacles.map((box, i) => rect(box, `o${i}`, 'camp-wall'))}
      {(level.gates ?? []).map((gate, i) =>
        done.has(`gate:${i}`)
          ? null
          : rect(
              gate,
              `g${i}`,
              gate.style === 'crystal'
                ? 'camp-gate crystal'
                : gate.style === 'hidden'
                  ? 'camp-wall'
                  : 'camp-gate',
            ),
      )}
      {(level.beacons ?? []).map((beacon, i) => (
        <circle
          key={`l${i}`}
          cx={px(beacon.x)}
          cy={pz(beacon.z)}
          r={done.has(`beacon:${i}`) ? 9 : 6}
          className={done.has(`beacon:${i}`) ? 'camp-beacon lit' : 'camp-beacon'}
        />
      ))}
      {/* Relics: still out (once seen, or with the Clock's chime) as bright diamonds; home as faint ticks. */}
      {level.treasures
        .filter((t) => !t.id.startsWith('part-'))
        .map((t) => {
          const home = done.has(`treasure:${t.id}`);
          if (!home && !radar && !isSeen(seen, level, t.x, t.z)) return null;
          return home ? (
            <path
              key={t.id}
              d={`M${px(t.x) - 4} ${pz(t.z)} l3 3 l6 -7`}
              className="camp-relic home"
            />
          ) : (
            <path
              key={t.id}
              d={`M${px(t.x)} ${pz(t.z) - 7} l6 7 l-6 7 l-6 -7 Z`}
              className="camp-relic out"
            >
              <title>{relicName(relicFor(level.id, t.id))}</title>
            </path>
          );
        })}
      {/* Beasts still standing, where they have been seen. */}
      {level.enemies.map((enemy, i) =>
        enemy.kind === 'mound' ||
        done.has(`enemy:${i}`) ||
        !isSeen(seen, level, enemy.x, enemy.z) ? null : (
          <circle key={`e${i}`} cx={px(enemy.x)} cy={pz(enemy.z)} r={5} className="camp-beast" />
        ),
      )}
      {/* The way down, with what is still out below it. */}
      {level.descent && (
        <g transform={`translate(${px(level.descent.x)} ${pz(level.descent.z)})`}>
          <rect x={-8} y={-8} width={16} height={16} rx={3} className="camp-descent" />
          {below > 0 && (
            <text y={-12} textAnchor="middle" className="camp-label">
              {t('camp.below', { count: below })}
            </text>
          )}
        </g>
      )}
      {section.parts.map((id) => {
        const part = level.treasures.find((t) => t.id === id);
        if (!part) return null;
        const home = state.parts[id] !== undefined;
        // Parts still out show once the Clock can chime for them (the first gift), or once
        // the Warden has seen where they lie.
        if (!home && !radar && !isSeen(seen, level, part.x, part.z)) return null;
        return (
          <g key={id} transform={`translate(${px(part.x)} ${pz(part.z)})`}>
            <title>
              {relicName(relicFor(level.id, id))}
              {home ? ` ${t('camp.partHomeOn', { day: state.parts[id] })}` : ''}
            </title>
            <circle
              r={9}
              className={
                home ? 'camp-part home' : outOfReach.has(id) ? 'camp-part locked' : 'camp-part'
              }
            />
            <path d="M0 -5 L0 0 L4 2" className="camp-part-hand" />
          </g>
        );
      })}
      {/* Fog of war: ground the Warden has not yet seen. */}
      {Array.from({ length: rows }, (_, row) =>
        Array.from({ length: cols }, (_, col) =>
          seen[row * cols + col] ? null : (
            <rect
              key={`f${row}:${col}`}
              className="camp-fog"
              x={col * FOG_CELL * SCALE}
              y={row * FOG_CELL * SCALE}
              width={FOG_CELL * SCALE + 0.5}
              height={FOG_CELL * SCALE + 0.5}
            />
          ),
        ),
      )}
      {(state.pins[state.section] ?? []).map((pin, i) => (
        <g key={`pin${i}`} transform={`translate(${px(pin.x)} ${pz(pin.z)})`} className="camp-pin">
          <path d="M0 0 L-6 -14 A7 7 0 1 1 6 -14 Z" />
          <circle cy={-16} r={3} />
        </g>
      ))}
      <circle cx={px(level.kiln.x)} cy={pz(level.kiln.z)} r={12} className="camp-kiln" />
      <text
        x={px(level.kiln.x)}
        y={pz(level.kiln.z) - 18}
        textAnchor="middle"
        className="camp-label"
      >
        {t('camp.kilnMark')}
      </text>
      {overlay?.(px, pz)}
    </svg>
  );
}

/**
 * What is still out on the section, plainly: the relics and parts the Warden has seen by name
 * (with where they are, and what a part still needs), how many are below in the caves, how many
 * are still to be found, and the beasts left standing.
 */
export function StillOut({ state }: { state: CampaignState }) {
  const section = currentSection(state);
  const level = section.level;
  const done = new Set(state.done);
  const seen = decodeFog(state.seen, level);
  const radar = campaignAbilities(state).has('radar');
  const outOfReach = partsOutOfReach(state);
  const left = level.treasures.filter(
    (t) => !done.has(`treasure:${t.id}`) && state.parts[t.id] === undefined,
  );
  const known = left.filter((t) => radar || isSeen(seen, level, t.x, t.z));
  const caves = (section.caves ?? []).map((cave) => ({
    cave,
    left: cave.treasures.filter((t) => !done.has(`treasure:${t.id}`)),
  }));
  const beasts = level.enemies.filter(
    (e, i) => e.kind !== 'mound' && !done.has(`enemy:${i}`),
  ).length;
  const unseen = left.length - known.length;
  if (left.length === 0 && caves.every((c) => c.left.length === 0) && beasts === 0) {
    return <p className="note best">{t('camp.allFound')}</p>;
  }
  return (
    <div className="still-out">
      <p className="eyebrow">{t('camp.stillOutList')}</p>
      <ul>
        {known.map((treasure) => {
          const gift = outOfReach.get(treasure.id);
          return (
            <li key={treasure.id} className={treasure.id.startsWith('part-') ? 'part' : 'relic'}>
              {relicName(relicFor(level.id, treasure.id))}
              {gift && <small> · {t('camp.needsGift', { gift: giftName(gift) })}</small>}
            </li>
          );
        })}
        {caves.map(({ cave, left: below }) =>
          below.length === 0 ? null : (
            <li key={cave.id} className="cave">
              {t('camp.inCave', { count: below.length, cave: levelName(cave) })}
              {below.some((tr) => outOfReach.has(tr.id)) && (
                <small>
                  {' '}
                  ·{' '}
                  {t('camp.needsGift', {
                    gift: giftName(
                      outOfReach.get(
                        below.find((tr) => outOfReach.has(tr.id))?.id ?? '',
                      ) as Ability,
                    ),
                  })}
                </small>
              )}
            </li>
          ),
        )}
        {unseen > 0 && <li className="unseen">{t('camp.unseen', { count: unseen })}</li>}
        {beasts > 0 && <li className="beast">{t('camp.beastsLeft', { count: beasts })}</li>}
      </ul>
    </div>
  );
}

/**
 * The story's base camp, between days: the section and how much of it is done, the Kiln's
 * stock for tomorrow, the Great Clock's parts, and the way into the next day.
 */
export function CampScreen() {
  const state = useGameStore((store) => store.save.campaign);
  const startDay = useGameStore((store) => store.startDay);
  const chooseSection = useGameStore((store) => store.chooseSection);
  const dismissEnding = useGameStore((store) => store.dismissEnding);
  const setDifficulty = useGameStore((store) => store.setStoryDifficulty);
  const skipTutorial = useGameStore((store) => store.skipTutorial);
  const showScreen = useGameStore((store) => store.showScreen);
  const relaxed = state.difficulty === 'relaxed';
  const advice = adviceFor(state);
  const pinAt = useGameStore((store) => store.togglePin);
  const restartCampaign = useGameStore((store) => store.restartCampaign);
  const [confirming, setConfirming] = useState(false);
  const section = currentSection(state);
  const progress = sectionProgress(state);
  const total = stockTotal(state.stock);
  const home = allPartsHome(state);
  const left = daysLeft(state.day, relaxed);
  const gifts = campaignAbilities(state);
  const next = nextUpgrade(home);
  const outOfReach = partsOutOfReach(state);
  const seenShare = Math.round(explored(decodeFog(state.seen, section.level)) * 100);

  if (state.ending && !state.endingShown) {
    return <EndingScreen ending={state.ending} onDone={dismissEnding} />;
  }

  return (
    <main className="screen">
      <div className="panel wide map-wide">
        <MenuNav />
        <div className="lesson-head">
          <h1>{t('camp.title')}</h1>
          <span className="camp-day">{t('camp.day', { day: state.day + 1 })}</span>
          <span className="camp-day camp-deadline">
            {left === null
              ? t('camp.relaxed')
              : left > 0
                ? t('camp.daysLeft', { days: left })
                : t('camp.daysOver')}
          </span>
        </div>
        <p className="map-status">
          {progress.partsTotal > 0 && (
            <span>
              {t('camp.partsHome', { count: progress.parts, total: progress.partsTotal })}
            </span>
          )}
          {CAMPAIGN_SECTIONS.length > 1 && (
            <span>{t('camp.allParts', { count: home, total: totalParts() })}</span>
          )}
          <span>{t('camp.explored', { percent: seenShare })}</span>
          <span>{t('camp.relics', { count: progress.relics, total: progress.relicsTotal })}</span>
          <span>{t('camp.beasts', { count: progress.beasts, total: progress.beastsTotal })}</span>
          <span>
            {t('camp.losses', { lost: state.totals.lost, night: state.totals.leftBehind })}
          </span>
        </p>
        <div className="story-map">
          <div>
            <SectionMap state={state} onPin={pinAt} />
            <p className="note camp-legend">{t('camp.legend')}</p>
            <StillOut state={state} />
            <p className="note">{t('camp.pinHint')}</p>
          </div>
          <aside className="map-panel" aria-live="polite">
            <p className="eyebrow">{t('camp.eyebrow')}</p>
            <h2>{sectionName(section)}</h2>
            {state.finished !== null ? (
              <p className="best">{t('camp.finished', { day: state.finished })}</p>
            ) : (
              <p>{sectionBrief(section)}</p>
            )}
            <button
              type="button"
              className="primary home-base-go"
              onClick={() => showScreen('camp')}
            >
              {t('camp.homeBase', { coins: state.money })}
            </button>
            <div className="camp-stock" aria-label={t('camp.kilnLabel')}>
              <p className="eyebrow">{t('camp.kiln')}</p>
              <ul>
                {SPROUT_KINDS.filter((kind) => kind !== 'thorn' || state.stock.thorn > 0).map(
                  (kind) => (
                    <li key={kind} className={state.stock[kind] > 0 ? kind : `${kind} none`}>
                      <KindGlyph kind={kind} /> {state.stock[kind]} {kindPlural(kind)}
                    </li>
                  ),
                )}
              </ul>
              {total === 0 && <p className="note warn">{t('camp.kilnEmpty')}</p>}
              <p className="note">{t('camp.kilnAll')}</p>
              {(state.items.emberbrew > 0 || state.items.stillwater > 0) && (
                <p className="note">
                  {t('camp.items', { ember: state.items.emberbrew, still: state.items.stillwater })}
                </p>
              )}
              {state.history.length > 1 && <KilnHistory history={state.history} />}
            </div>
            {state.day === 0 ? (
              <fieldset className="story-difficulty">
                <legend>{t('camp.difficulty')}</legend>
                {STORY_DIFFICULTIES.map((difficulty) => (
                  <label key={difficulty}>
                    <input
                      type="radio"
                      name="story-difficulty"
                      checked={state.difficulty === difficulty}
                      onChange={() => setDifficulty(difficulty)}
                    />
                    <strong>{t(`camp.diff.${difficulty}` as MessageKey)}</strong>
                    <small>{t(`camp.diff.${difficulty}Text` as MessageKey)}</small>
                  </label>
                ))}
                <p className="note">{t('camp.difficultyNote')}</p>
                {state.tutorial !== 'done' && (
                  <>
                    <label className="skip-guide">
                      <input
                        type="checkbox"
                        checked={state.tutorial === 'skipped'}
                        onChange={(event) => skipTutorial(event.target.checked)}
                      />
                      {t('camp.skipGuide')}
                    </label>
                    {state.tutorial === 'pending' && <p className="note">{t('camp.guideNote')}</p>}
                  </>
                )}
              </fieldset>
            ) : (
              <p className="note">
                {t('camp.diffShown', { name: t(`camp.diff.${state.difficulty}` as MessageKey) })}
              </p>
            )}
            <CoopSwitch />
            <button type="button" onClick={() => startDay(section.level.id, 'campaign')} autoFocus>
              {state.day === 0 ? t('camp.begin') : t('camp.startDay', { day: state.day + 1 })}
            </button>
            <p className="note">{t('camp.sunsetNote')}</p>
          </aside>
        </div>
        {advice && (
          <section className="camp-advice">
            <h2>{t('camp.advice.title')}</h2>
            <p>{t(`camp.advice.${advice.weakness}` as MessageKey)}</p>
            <button
              type="button"
              className="secondary small"
              onClick={() =>
                advice.lesson ? startDay(advice.lesson, 'lessons') : showScreen(advice.screen)
              }
            >
              {t('camp.advice.go')}
            </button>
          </section>
        )}
        <section className="camp-parts">
          <h2>{t('camp.grounds')}</h2>
          <ol>
            {CAMPAIGN_SECTIONS.map((other) => {
              const open = sectionOpen(state, other);
              const here = other.id === state.section;
              return (
                <li key={other.id} className={here ? 'home' : undefined}>
                  <strong>
                    {sectionName(other)}{' '}
                    {t('camp.complete', {
                      percent: Math.floor(sectionCompletion(state, other.id) * 100),
                    })}
                  </strong>
                  {here ? (
                    <small>{t('camp.sectionHere')}</small>
                  ) : open ? (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => chooseSection(other.id)}
                    >
                      {t('camp.sectionGo')}
                    </button>
                  ) : (
                    <small>{t('camp.sectionLocked', { count: other.opensAt ?? 0 })}</small>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
        <section className="camp-parts">
          <h2>{t('camp.gifts')}</h2>
          <ol>
            {CLOCK_UPGRADES.filter((ability) => gifts.has(ability)).map((ability) => (
              <li key={ability} className="home">
                <strong>{giftName(ability)}</strong>
                <small>{giftText(ability)}</small>
              </li>
            ))}
          </ol>
          {next && <p className="note">{t('camp.giftNext', { name: giftName(next) })}</p>}
          {!gifts.has('radar') && <p className="note">{t('camp.noRadar')}</p>}
        </section>
        <section className="camp-parts">
          <h2>{t('camp.clock')}</h2>
          <ol>
            {section.parts.map((id) => {
              const relic = relicFor(section.level.id, id);
              const day = state.parts[id];
              return (
                <li key={id} className={day !== undefined ? 'home' : undefined}>
                  <strong>{day !== undefined ? relicName(relic) : t('camp.missingPart')}</strong>
                  <small>
                    {day !== undefined
                      ? t('camp.partHome', { description: relicDescription(relic), day })
                      : outOfReach.has(id)
                        ? t('camp.needsGift', { gift: giftName(outOfReach.get(id) as Ability) })
                        : t('camp.stillOut', { section: sectionName(section) })}
                  </small>
                </li>
              );
            })}
          </ol>
        </section>
        {state.day > 0 && (
          <details className="how-to">
            <summary>{t('camp.startOver')}</summary>
            {confirming ? (
              <>
                <p className="note warn">{t('camp.startOverWarning')}</p>
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    restartCampaign();
                    setConfirming(false);
                  }}
                >
                  {t('camp.startOverConfirm')}
                </button>
                <button type="button" className="secondary" onClick={() => setConfirming(false)}>
                  {t('camp.keepGoing')}
                </button>
              </>
            ) : (
              <button type="button" className="secondary" onClick={() => setConfirming(true)}>
                {t('camp.startOverAsk')}
              </button>
            )}
          </details>
        )}
      </div>
    </main>
  );
}
