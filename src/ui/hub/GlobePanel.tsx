import { lazy, Suspense, useMemo, useState } from 'react';
import { weatherFor } from '../../game/campaign/weather';
import { duskOpen } from '../../game/campaign/dusk';
import {
  sectionCompletion,
  sectionOpen,
  sectionProgress,
  STORY_DIFFICULTIES,
  switchSection,
  dayEvent,
  clockWhole,
  type CampaignState,
} from '../../game/campaign/campaign';
import { holdSlots, SUPPLIES, SUPPLY_IDS, type SupplyId } from '../../game/campaign/homeBase';
import { CAMPAIGN_SECTIONS } from '../../game/campaign/sections';
import { decodeFog, explored } from '../../game/campaign/fog';
import { dioramaOf } from '../../game/hub/diorama';
import { useGameStore } from '../../game/core/gameStore';
import { audio } from '../../game/audio/audioManager';
import type { MessageKey } from '../../i18n/en';
import { t } from '../../i18n/i18n';
import { sectionBrief, sectionName } from '../../i18n/gameText';
import { SectionMap, StillOut } from '../CampScreen';
import { CoopSwitch } from '../CoopSwitch';
import type { GlobePlace } from './GlobeView';

const GlobeView = lazy(() => import('./GlobeView'));
const SectionDiorama = lazy(() => import('./SectionDiorama'));

/** Each section's colour on the globe, by its look. */
const THEME_COLOURS: Record<string, string> = {
  meadow: '#5aa846',
  marsh: '#4a8a6a',
  dusk: '#8a6ab8',
  autumn: '#d8902a',
  terrarium: '#c8a040',
  winter: '#b8d8f0',
  rooftop: '#6a7a8a',
  cave: '#6a5a4a',
};

/**
 * The ship's globe: every section of the grounds, where it lies and how much of it is found.
 * Hovering over a place (or tapping it once) shows its numbers, its map and what is still out
 * there; a second tap on the same place, or the button, sets off for it with the supplies packed.
 */
export function GlobePanel({ state, onClose }: { state: CampaignState; onClose: () => void }) {
  const setOff = useGameStore((store) => store.setOff);
  const setDifficulty = useGameStore((store) => store.setStoryDifficulty);
  const skipTutorial = useGameStore((store) => store.skipTutorial);
  const [selected, setSelected] = useState<string>(state.section);
  const [hover, setHover] = useState<string | null>(null);
  const [packed, setPacked] = useState<SupplyId[]>([]);
  const [look, setLook] = useState<'model' | 'map'>('model');
  const shown = hover ?? selected;
  const section = CAMPAIGN_SECTIONS.find((s) => s.id === shown) ?? CAMPAIGN_SECTIONS[0];
  const open = sectionOpen(state, section);
  const view = section.id === state.section ? state : switchSection(state, section.id);
  const event = dayEvent(view);
  const progress = sectionProgress(view);
  const model = useMemo(() => dioramaOf(state, section.id), [state, section.id]);
  const slots = holdSlots(state.buildings);
  const places: GlobePlace[] = CAMPAIGN_SECTIONS.map((s, i) => ({
    id: s.id,
    open: sectionOpen(state, s),
    here: s.id === state.section,
    found: sectionCompletion(state, s.id),
    colour: THEME_COLOURS[s.level.theme ?? 'meadow'] ?? '#5aa846',
    lon: (i / CAMPAIGN_SECTIONS.length) * Math.PI * 2,
    lat: [0.25, -0.2, 0.45, -0.35, 0.05][i % 5],
    theme: s.level.theme ?? 'meadow',
  }));
  const go = (atDusk = false) => {
    const target = CAMPAIGN_SECTIONS.find((s) => s.id === selected);
    if (!target || !sectionOpen(state, target)) return;
    audio.play('select');
    setOff(target.id, packed, atDusk);
  };
  const pick = (id: string) => {
    if (id === selected) {
      go();
      return;
    }
    setSelected(id);
    audio.play('select');
  };
  const toggle = (id: SupplyId) =>
    setPacked((list) =>
      list.includes(id)
        ? list.filter((x) => x !== id)
        : list.length >= slots
          ? list
          : [...list, id],
    );
  const owned = SUPPLY_IDS.filter((id) => (state.supplies[id] ?? 0) > 0);
  const chosen = CAMPAIGN_SECTIONS.find((s) => s.id === selected);
  const canGo = chosen !== undefined && sectionOpen(state, chosen);

  return (
    <div className="hub-overlay globe-overlay" role="dialog" aria-label={t('hub.globe.title')}>
      <div className="globe-stage">
        <Suspense fallback={null}>
          <GlobeView places={places} selected={selected} onHover={setHover} onPick={pick} />
        </Suspense>
        <ol className="globe-list" aria-label={t('hub.globe.places')}>
          {CAMPAIGN_SECTIONS.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className={
                  s.id === selected ? 'secondary globe-place active' : 'secondary globe-place'
                }
                aria-pressed={s.id === selected}
                onClick={() => pick(s.id)}
                onMouseEnter={() => setHover(s.id)}
                onMouseLeave={() => setHover(null)}
              >
                {sectionName(s)}
                <small>
                  {sectionOpen(state, s)
                    ? t('camp.complete', {
                        percent: Math.floor(sectionCompletion(state, s.id) * 100),
                      })
                    : t('hub.globe.locked', { count: s.opensAt ?? 0 })}
                </small>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <aside className="globe-card" aria-live="polite">
        <p className="eyebrow">
          {section.id === state.section ? t('hub.globe.lastHere') : t('hub.globe.place')}
        </p>
        <h2>{sectionName(section)}</h2>
        {open ? (
          <>
            <p className="map-status">
              {progress.partsTotal > 0 && (
                <span>
                  {t('camp.partsHome', { count: progress.parts, total: progress.partsTotal })}
                </span>
              )}
              <span>
                {t('camp.relics', { count: progress.relics, total: progress.relicsTotal })}
              </span>
              <span>
                {t('camp.beasts', { count: progress.beasts, total: progress.beastsTotal })}
              </span>
              <span>
                {t('camp.explored', {
                  percent: Math.round(explored(decodeFog(view.seen, section.level)) * 100),
                })}
              </span>
            </p>
            <div className="globe-look" role="group" aria-label={t('hub.globe.look')}>
              {(['model', 'map'] as const).map((which) => (
                <button
                  key={which}
                  type="button"
                  className={look === which ? 'secondary active' : 'secondary'}
                  aria-pressed={look === which}
                  onClick={() => setLook(which)}
                >
                  {t(`hub.globe.${which}` as MessageKey)}
                </button>
              ))}
            </div>
            {look === 'model' && model ? (
              <div className="globe-diorama" aria-label={t('hub.globe.modelLabel')}>
                <Suspense fallback={null}>
                  <SectionDiorama model={model} />
                </Suspense>
              </div>
            ) : (
              <div className="globe-map">
                <SectionMap state={view} />
              </div>
            )}
            <StillOut state={view} />
          </>
        ) : (
          <p className="note warn">{t('hub.globe.locked', { count: section.opensAt ?? 0 })}</p>
        )}
        {!open || <p className="note">{sectionBrief(section)}</p>}
        {open && (
          <p className="note forecast">
            {t(`weather.${weatherFor(section.id, state.day + 1, clockWhole(view))}` as MessageKey)}
          </p>
        )}
        {open && event && <p className="note forecast">{t(`event.${event}` as MessageKey)}</p>}
        {open && clockWhole(view) && <p className="note">{t('hub.globe.after')}</p>}
        <fieldset className="globe-pack">
          <legend>{t('hub.globe.hold', { slots })}</legend>
          {owned.length === 0 ? (
            <p className="note">{t('hub.globe.noSupplies')}</p>
          ) : (
            owned.map((id) => (
              <label key={id}>
                <input
                  type="checkbox"
                  checked={packed.includes(id)}
                  disabled={!packed.includes(id) && packed.length >= slots}
                  onChange={() => toggle(id)}
                />
                <strong>
                  {SUPPLIES[id].name} ×{state.supplies[id]}
                </strong>
                <small>{SUPPLIES[id].text}</small>
              </label>
            ))
          )}
        </fieldset>
        {state.day === 0 && (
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
            {state.tutorial !== 'done' && (
              <label className="skip-guide">
                <input
                  type="checkbox"
                  checked={state.tutorial === 'skipped'}
                  onChange={(event) => skipTutorial(event.target.checked)}
                />
                {t('camp.skipGuide')}
              </label>
            )}
          </fieldset>
        )}
        <CoopSwitch />
        <div className="menu-actions">
          <button
            type="button"
            className="primary"
            disabled={!canGo}
            onClick={() => go()}
            autoFocus
          >
            {state.day === 0
              ? t('camp.begin')
              : t('hub.globe.setOff', {
                  day: state.day + 1,
                  place: chosen ? sectionName(chosen) : '',
                })}
          </button>
          {duskOpen(state) && (
            <button
              type="button"
              className="secondary dusk"
              disabled={!canGo}
              onClick={() => go(true)}
              title={t('hub.globe.duskNote')}
            >
              {t('hub.globe.dusk', { day: state.day + 1 })}
            </button>
          )}
          <button type="button" className="secondary" onClick={onClose}>
            {t('hub.back')}
          </button>
        </div>
        {duskOpen(state) && <p className="note">{t('hub.globe.duskNote')}</p>}
        <p className="note">{t('hub.globe.hint')}</p>
      </aside>
    </div>
  );
}
