import { lazy, Suspense, useState } from 'react';
import {
  allPartsHome,
  baseStanding,
  buildAtBase,
  buyCosmetic,
  buySpray,
  equipCosmetic,
  totalParts,
} from '../game/campaign/campaign';
import { CLOCK_SLOTS, storyPartIds } from '../game/campaign/greatClock';
import {
  BUILDING_ORDER,
  BUILDINGS,
  cannotBuild,
  COSMETICS,
  cosmeticById,
  fieldLimitFor,
  levelOf,
  SHOP_OUTFITS,
  SPRAY_PRICES,
  type BuildingId,
  type CosmeticSlot,
} from '../game/campaign/homeBase';
import { audio } from '../game/audio/audioManager';
import { useGameStore } from '../game/core/gameStore';
import { OUTFITS } from '../game/progression/outfits';
import { SPROUT_KINDS, SPROUTS } from '../game/workers/sprouts';
import { KindGlyph } from './KindGlyph';
import { MenuNav } from './MenuNav';
import { t } from '../i18n/i18n';
import { HomecomingMarkers, useHomecoming, VAULT_AT } from './Homecoming';

const ClockViewer = lazy(() => import('./ClockViewer'));

/** Where new Sproutlings head when they come home: the bunks, the gardens and the yards. */
const SETTLING: readonly BuildingId[] = [
  'bunkhouse',
  'nursery',
  'nectarGarden',
  'drillYard',
  'sparringRing',
  'carryYard',
  'restWard',
];

/** Where each building stands on the grounds, round the Kiln and the Great Clock (0–100). */
const PLOTS: Record<BuildingId, { x: number; y: number }> = {
  bunkhouse: { x: 14, y: 22 },
  tradingPost: { x: 86, y: 22 },
  nursery: { x: 14, y: 50 },
  nectarGarden: { x: 14, y: 78 },
  restWard: { x: 30, y: 88 },
  drillYard: { x: 86, y: 50 },
  sparringRing: { x: 86, y: 78 },
  carryYard: { x: 70, y: 88 },
  thornKiln: { x: 50, y: 90 },
  emberHall: { x: 30, y: 10 },
  dewHall: { x: 42, y: 6 },
  stoneHall: { x: 58, y: 6 },
  sparkHall: { x: 70, y: 10 },
  thornHall: { x: 30, y: 32 },
};

const SLOT_NAMES: Record<CosmeticSlot, string> = {
  kiln: 'The Kiln',
  home: 'Home base roofs',
  sprout: 'Sproutling scarves',
};

type Tab = 'build' | 'shop' | 'wear';

/** A small house drawn on the grounds: built, with its roof in the chosen paint, or an empty plot. */
function Plot({
  id,
  level,
  roof,
  trim,
  selected,
  ready,
  onPick,
}: {
  id: BuildingId;
  level: number;
  roof: string;
  trim: string;
  selected: boolean;
  ready: boolean;
  onPick: () => void;
}) {
  const { x, y } = PLOTS[id];
  const spec = BUILDINGS[id];
  const max = spec.levels.length;
  return (
    <g
      transform={`translate(${x * 8} ${y * 5.2})`}
      className={`base-plot${selected ? ' selected' : ''}${level > 0 ? ' built' : ''}${ready ? ' ready' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`${spec.name}${level > 0 ? `, level ${level}` : ', not built'}`}
      onClick={onPick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onPick();
      }}
    >
      <ellipse cx={0} cy={14} rx={42} ry={14} className="base-plot-ground" />
      {level > 0 ? (
        <>
          <rect x={-26} y={-12} width={52} height={28} rx={3} fill="#f0e2c4" stroke="#7a5a3a" strokeWidth={2} />
          <path d="M-32 -10 L0 -34 L32 -10 Z" fill={roof} stroke={trim} strokeWidth={2} />
          <rect x={-6} y={2} width={12} height={14} fill="#7a5232" />
          <rect x={-20} y={-4} width={9} height={8} fill="#9ad0ff" stroke="#7a5a3a" />
          <rect x={11} y={-4} width={9} height={8} fill="#9ad0ff" stroke="#7a5a3a" />
        </>
      ) : (
        <>
          <rect x={-26} y={-12} width={52} height={28} rx={4} className="base-plot-empty" />
          <text x={0} y={8} textAnchor="middle" className="base-plot-plus">
            +
          </text>
        </>
      )}
      <text x={0} y={36} textAnchor="middle" className="base-plot-name">
        {spec.name}
      </text>
      <g transform={`translate(${-(max - 1) * 5} 46)`}>
        {spec.levels.map((_, i) => (
          <circle key={i} cx={i * 10} cy={0} r={3.2} className={i < level ? 'pip on' : 'pip'} />
        ))}
      </g>
    </g>
  );
}

/** The Great Clock in the middle of the grounds: a ring of its parts, lit as they come home. */
function ClockTower({ home }: { home: ReadonlySet<string> }) {
  const ids = storyPartIds().filter((id) => CLOCK_SLOTS[id]);
  const got = ids.filter((id) => home.has(id)).length;
  return (
    <g transform="translate(400 250)" aria-label={`The Great Clock: ${got} of ${ids.length} parts`}>
      <rect x={-34} y={-70} width={68} height={140} rx={6} fill="#7b573b" stroke="#4a3426" strokeWidth={3} />
      <path d="M-44 -70 L0 -104 L44 -70 Z" fill="#4a3426" />
      <circle cx={0} cy={-28} r={28} fill="#f4ead2" stroke="#d9aa4c" strokeWidth={4} />
      {ids.map((id, i) => {
        const angle = (i / ids.length) * Math.PI * 2 - Math.PI / 2;
        return (
          <circle
            key={id}
            cx={Math.cos(angle) * 22}
            cy={-28 + Math.sin(angle) * 22}
            r={2.2}
            fill={home.has(id) ? '#d9aa4c' : '#cfc4ae'}
          />
        );
      })}
      <line x1={0} y1={-28} x2={0} y2={-44} stroke="#3a2c1e" strokeWidth={3} />
      <line x1={0} y1={-28} x2={12} y2={-22} stroke="#3a2c1e" strokeWidth={2} />
      <rect x={-20} y={6} width={40} height={50} fill="#2a1f17" />
      <line x1={0} y1={8} x2={home.has('part-pendulum') ? 8 : 0} y2={46} stroke="#b8c2cc" strokeWidth={2} />
      <circle cx={home.has('part-pendulum') ? 8 : 0} cy={48} r={6} fill={home.has('part-pendulum') ? '#d9aa4c' : '#5a4a3a'} />
      <text x={0} y={92} textAnchor="middle" className="base-plot-name">
        {t('base.clock', { got, of: ids.length })}
      </text>
    </g>
  );
}

/**
 * The story's home base, between days with no clock running: the grounds, where buildings are
 * put up with money from the days' finds, the Trading Post's sprays and cosmetics, and what to
 * wear.
 */
export function HomeBase() {
  const state = useGameStore((store) => store.save.campaign);
  const save = useGameStore((store) => store.save);
  const outfit = useGameStore((store) => store.settings.outfit);
  const updateSettings = useGameStore((store) => store.updateSettings);
  const change = useGameStore((store) => store.changeCampaign);
  const showScreen = useGameStore((store) => store.showScreen);
  const [tab, setTab] = useState<Tab>('build');
  const [picked, setPicked] = useState<BuildingId>('bunkhouse');
  const standing = baseStanding(state);
  const roof = cosmeticById(state.looks.home);
  const home = new Set([
    ...Object.keys(state.parts),
    ...Object.values(state.others).flatMap((record) => Object.keys(record.parts)),
  ]);
  const shopOpen = levelOf(state.buildings, 'tradingPost') > 0;
  const spec = BUILDINGS[picked];
  const level = levelOf(state.buildings, picked);
  const next = spec.levels[level];
  const why = cannotBuild(standing, picked);
  const act = (fn: Parameters<typeof change>[0], sound: 'logPlaced' | 'select' = 'select') => {
    change(fn);
    audio.play(sound);
  };
  // The last day's haul, arriving: parts onto the Clock, relics into the vault, Sproutlings home.
  const [arriving] = useState(state.homecoming);
  const homecoming = useHomecoming(arriving, allPartsHome(state) - (arriving?.parts.length ?? 0), () =>
    change((s) => (s.homecoming ? { ...s, homecoming: null } : s)),
  );
  const playing = homecoming.stage !== 'done' && arriving !== null;
  const installed = new Set(
    [...home].filter((id) => !playing || !arriving.parts.includes(id) || homecoming.landed.has(id)),
  );
  const vaultCount = state.done.filter((key) => key.startsWith('treasure:') && !key.startsWith('treasure:part-')).length +
    Object.values(state.others).reduce(
      (sum, record) => sum + record.done.filter((key) => key.startsWith('treasure:') && !key.startsWith('treasure:part-')).length,
      0,
    );
  const settling = SETTLING.filter((id) => levelOf(state.buildings, id) > 0).map((id) => ({
    id,
    x: PLOTS[id].x * 8,
    y: PLOTS[id].y * 5.2,
  }));

  return (
    <main className="screen">
      <div className="panel wide map-wide home-base">
        <MenuNav />
        <div className="lesson-head">
          <h1>{t('base.title')}</h1>
          <span className="camp-day money-chip">{t('hud.money', { coins: state.money })}</span>
          <span className="camp-day">
            {t('base.status', {
              field: fieldLimitFor(state.buildings),
              parts: allPartsHome(state),
              of: totalParts(),
            })}
          </span>
        </div>
        <div className="clock-stage">
          <div className="clock-viewer">
            <Suspense fallback={null}>
              <ClockViewer installed={installed} flying={homecoming.flying} />
            </Suspense>
          </div>
          {playing && (
            <div className="clock-caption" role="status">
              {homecoming.caption && (
                <>
                  <strong>{homecoming.caption.title}</strong>
                  <p>
                    {homecoming.caption.who && <em>{homecoming.caption.who}: </em>}
                    {homecoming.caption.text}
                  </p>
                </>
              )}
              <button type="button" className="secondary small" onClick={homecoming.skip}>
                {t('base.skip')}
              </button>
            </div>
          )}
          {playing && arriving.coins > 0 && <span className="clock-coins">+{arriving.coins} 🪙</span>}
        </div>
        <p className="note">{t('base.intro')}</p>
        <div className="base-tabs" role="tablist">
          {(
            [
              ['build', t('base.tab.build')],
              ['shop', t('base.tab.shop')],
              ['wear', t('base.tab.wear')],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? 'base-tab active' : 'base-tab'}
              onClick={() => setTab(id)}
            >
              {name}
            </button>
          ))}
        </div>
        {tab === 'build' && (
          <div className="base-layout">
            <svg className="base-grounds" viewBox="0 0 800 520" role="group" aria-label="The grounds">
              <rect x={0} y={0} width={800} height={520} rx={18} className="base-grass" />
              <path d="M400 360 L400 520 M110 260 L690 260" className="base-path" />
              <circle cx={400} cy={360} r={26} fill="#5e4636" />
              <circle cx={400} cy={350} r={20} fill={cosmeticById(state.looks.kiln)?.colour ?? '#c87a4a'} />
              <circle cx={400} cy={356} r={8} fill={cosmeticById(state.looks.kiln)?.trim ?? '#ffb347'} />
              <ClockTower home={installed} />
              <g transform={`translate(${VAULT_AT.x} ${VAULT_AT.y})`} aria-label={t('base.vault', { count: vaultCount })}>
                <ellipse cx={0} cy={14} rx={36} ry={12} className="base-plot-ground" />
                <rect x={-22} y={-16} width={44} height={30} rx={4} fill="#8a8f9a" stroke="#4a4f5a" strokeWidth={2} />
                <circle cx={0} cy={-1} r={8} fill="#c9ccd4" stroke="#4a4f5a" strokeWidth={2} />
                <text x={0} y={34} textAnchor="middle" className="base-plot-name">
                  {t('base.vault', { count: vaultCount })}
                </text>
              </g>
              {playing && <HomecomingMarkers hc={arriving} stage={homecoming.stage} places={settling} />}
              {BUILDING_ORDER.map((id) => (
                <Plot
                  key={id}
                  id={id}
                  level={levelOf(state.buildings, id)}
                  roof={roof?.colour ?? '#a0583a'}
                  trim={roof?.trim ?? '#f2d6a8'}
                  selected={picked === id}
                  ready={cannotBuild(standing, id) === null}
                  onPick={() => setPicked(id)}
                />
              ))}
            </svg>
            <aside className="map-panel base-panel" aria-live="polite">
              <p className="eyebrow">{level > 0 ? t('base.level', { level, of: spec.levels.length }) : t('base.notBuilt')}</p>
              <h2>{spec.name}</h2>
              <p>{spec.text}</p>
              {level > 0 && <p className="best">{t('base.now', { effect: spec.effect(level) })}</p>}
              {next && <p>{t('base.next', { effect: spec.effect(level + 1) })}</p>}
              {next ? (
                <button
                  type="button"
                  className="primary"
                  disabled={why !== null}
                  onClick={() => act((s) => buildAtBase(s, picked), 'logPlaced')}
                >
                  {level === 0 ? t('base.build') : t('base.raise')} · 🪙 {next.cost}
                </button>
              ) : (
                <p className="note">{t('base.maxed')}</p>
              )}
              {why && next && <p className="note warn">{why}.</p>}
            </aside>
          </div>
        )}
        {tab === 'shop' && (
          <section className="base-shop">
            {!shopOpen && <p className="note warn">{t('base.shopClosed')}</p>}
            <h2>{t('base.sprays')}</h2>
            <p className="note">
              {t('base.inHand', { ember: state.items.emberbrew, still: state.items.stillwater })}
            </p>
            <div className="base-wares">
              {(Object.keys(SPRAY_PRICES) as (keyof typeof SPRAY_PRICES)[]).map((spray) => (
                <button
                  key={spray}
                  type="button"
                  className="ware"
                  disabled={!shopOpen || state.money < SPRAY_PRICES[spray]}
                  onClick={() => act((s) => buySpray(s, spray))}
                >
                  {spray === 'emberbrew' ? 'Emberbrew' : 'Stillwater'} · 🪙 {SPRAY_PRICES[spray]}
                </button>
              ))}
            </div>
            {(['kiln', 'home', 'sprout'] as const).map((slot) => (
              <div key={slot}>
                <h2>{SLOT_NAMES[slot]}</h2>
                <div className="base-wares">
                  {COSMETICS.filter((c) => c.slot === slot).map((c) => {
                    const owned = state.owned.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className="ware"
                        disabled={owned || !shopOpen || state.money < c.price}
                        onClick={() => act((s) => buyCosmetic(s, c.id), 'logPlaced')}
                      >
                        <span className="swatch" style={{ background: c.colour, borderColor: c.trim }} />
                        {c.name}
                        <small>{owned ? t('base.owned') : `🪙 ${c.price}`}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <h2>{t('base.outfits')}</h2>
            <div className="base-wares">
              {SHOP_OUTFITS.map((look) => {
                const owned = state.owned.includes(look.id);
                return (
                  <button
                    key={look.id}
                    type="button"
                    className="ware"
                    disabled={owned || !shopOpen || state.money < look.price}
                    onClick={() => act((s) => buyCosmetic(s, look.id), 'logPlaced')}
                  >
                    <span className="swatch" style={{ background: look.suit, borderColor: look.trim }} />
                    {look.name}
                    <small>{owned ? t('base.owned') : `🪙 ${look.price}`}</small>
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {tab === 'wear' && (
          <section className="base-shop">
            {(['kiln', 'home', 'sprout'] as const).map((slot) => {
              const owned = COSMETICS.filter((c) => c.slot === slot && state.owned.includes(c.id));
              return (
                <div key={slot}>
                  <h2>{SLOT_NAMES[slot]}</h2>
                  <div className="base-wares">
                    <button
                      type="button"
                      className={!state.looks[slot] ? 'ware active' : 'ware'}
                      onClick={() => act((s) => equipCosmetic(s, slot, null))}
                    >
                      {t('base.plain')}
                    </button>
                    {owned.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={state.looks[slot] === c.id ? 'ware active' : 'ware'}
                        onClick={() => act((s) => equipCosmetic(s, slot, c.id))}
                      >
                        <span className="swatch" style={{ background: c.colour, borderColor: c.trim }} />
                        {c.name}
                      </button>
                    ))}
                    {owned.length === 0 && <p className="note">{t('base.noneOwned')}</p>}
                  </div>
                </div>
              );
            })}
            <h2>{t('base.warden')}</h2>
            <div className="base-wares">
              {OUTFITS.filter((o) => o.unlocked(save)).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className={outfit === o.id ? 'ware active' : 'ware'}
                  onClick={() => {
                    updateSettings({ outfit: o.id });
                    audio.play('select');
                  }}
                >
                  <span className="swatch" style={{ background: o.suit, borderColor: o.trim }} />
                  {o.name}
                </button>
              ))}
            </div>
          </section>
        )}
        <div className="camp-stock base-stock">
          <p className="eyebrow">{t('base.inKiln')}</p>
          <ul>
            {SPROUT_KINDS.filter((kind) => state.stock[kind] > 0).map((kind) => (
              <li key={kind} className={kind}>
                <KindGlyph kind={kind} /> {state.stock[kind]} {SPROUTS[kind].plural}
              </li>
            ))}
          </ul>
        </div>
        <div className="menu-actions">
          <button type="button" className="primary" onClick={() => showScreen('camp')}>
            {t('base.back')}
          </button>
        </div>
      </div>
    </main>
  );
}
