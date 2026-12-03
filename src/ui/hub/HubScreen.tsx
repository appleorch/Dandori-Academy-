import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { allPartsHome, stockTotal, totalParts } from '../../game/campaign/campaign';
import { BUILDINGS, levelOf, rankName, type BuildingId } from '../../game/campaign/homeBase';
import { audio } from '../../game/audio/audioManager';
import { useGameStore } from '../../game/core/gameStore';
import { hasInterior, INTERIOR_VIEW, vaultFocus } from '../../game/hub/Interior';
import {
  areaOpen,
  AREA_GATES,
  HUB_ARRIVAL,
  HUB_START,
  hubSolids,
  hubTargets,
  LANDMARKS,
  plotFor,
  RESIDENTS,
  targetNear,
  type AreaId,
  type HubSpot,
  type HubTarget,
} from '../../game/hub/layout';
import { HubWalker } from '../../game/hub/walk';
import { SPROUT_KINDS, type SproutKind } from '../../game/workers/sprouts';
import type { MessageKey } from '../../i18n/en';
import { t } from '../../i18n/i18n';
import { EndingScreen } from '../EndingScreen';
import { useHomecoming } from '../Homecoming';
import { FieldNotes } from './FieldNotes';
import { GlobePanel } from './GlobePanel';
import { hubPad } from '../usePadNavigation';
import {
  BoardPanel,
  BuildingPanel,
  ClockPanel,
  foundRelics,
  KilnPanel,
  ResidentPanel,
  ShopPanel,
  spotTitle,
  VaultPlacard,
  WardrobePanel,
} from './HubPanels';

const HubCanvas = lazy(() => import('./HubCanvas'));

type Focus = { x: number; y: number; z: number; back: number; up: number };

/** The whole grounds from high above, for finding the way. */
const OVERVIEW: Focus = { x: 0, y: 0, z: 4, back: 62, up: 108 };

/** Where the camera looks for a place without a room: close in on it. */
function focusFor(spot: HubSpot): Focus | null {
  if (hasInterior(spot)) return INTERIOR_VIEW;
  switch (spot.kind) {
    case 'clock':
      return { x: LANDMARKS.clock.x, y: 5, z: LANDMARKS.clock.z, back: 15, up: 4 };
    case 'kiln':
      return { x: LANDMARKS.kiln.x, y: 1.5, z: LANDMARKS.kiln.z, back: 8, up: 4 };
    case 'board':
      return { x: LANDMARKS.board.x, y: 1.6, z: LANDMARKS.board.z, back: 5, up: 1.5 };
    case 'resident':
      return { x: RESIDENTS[spot.id].x, y: 1.3, z: RESIDENTS[spot.id].z, back: 5, up: 1.6 };
    default:
      return null;
  }
}

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

/** The verb on the prompt for each kind of place. */
function verbFor(spot: HubSpot): MessageKey {
  if (spot.kind === 'ship') return 'hub.verb.board';
  if (spot.kind === 'resident') return 'hub.verb.talk';
  if (hasInterior(spot)) return 'hub.verb.enter';
  return 'hub.verb.look';
}

/**
 * The story's home base, as a place: walk the grounds, go into buildings to build, buy and
 * dress, talk to the residents, and board the ship to set off for the next day from its globe.
 * Keys or a stick walk; a click or tap on the ground walks there; on a building, walks to its
 * door and goes in. The ledger (the old list view) stays a button away.
 */
export function HubScreen() {
  const state = useGameStore((store) => store.save.campaign);
  const change = useGameStore((store) => store.changeCampaign);
  const showScreen = useGameStore((store) => store.showScreen);
  const dismissEnding = useGameStore((store) => store.dismissEnding);

  // The day's haul arriving: parts onto the Clock, relics into the vault, Sproutlings home.
  const [arriving] = useState(state.homecoming);
  const homecoming = useHomecoming(
    arriving,
    allPartsHome(state) - (arriving?.parts.length ?? 0),
    () => change((s) => (s.homecoming ? { ...s, homecoming: null } : s)),
  );
  const playing = homecoming.stage !== 'done' && arriving !== null;
  // Then a look at each building finished while the Warden was out.
  const [tour, setTour] = useState<{ id: BuildingId; level: number }[]>(
    () => arriving?.built ?? [],
  );

  const warden = useRef({
    x: (arriving ? HUB_ARRIVAL : HUB_START).x,
    z: (arriving ? HUB_ARRIVAL : HUB_START).z,
    facing: Math.PI,
  });
  const openKey = (Object.keys(AREA_GATES) as AreaId[])
    .map((a) => (areaOpen(state, a) ? '1' : '0'))
    .join('');
  const walker = useRef<HubWalker | null>(null);
  useMemo(() => {
    walker.current = new HubWalker(hubSolids(state), warden.current, warden.current.facing);
    // Rebuilt only when a district opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey]);
  const targets = useMemo(() => hubTargets(state), [state]);
  const focus = useRef<Focus | null>(null);
  const keys = useRef(new Set<string>());
  const pending = useRef<HubTarget | null>(null);
  const padUse = useRef(false);
  const [near, setNear] = useState<HubTarget | null>(null);
  const nearRef = useRef<HubTarget | null>(null);
  const [panel, setPanel] = useState<HubSpot | null>(null);
  const [globe, setGlobe] = useState(false);
  const [overview, setOverview] = useState(false);
  const [notes, setNotes] = useState(false);
  const [picked, setPicked] = useState(-1);
  const layoutRef = useRef(state.layout);
  layoutRef.current = state.layout;
  const found = useMemo(() => foundRelics(state), [state]);
  const pick = useCallback((index: number) => {
    setPicked(index);
    focus.current = vaultFocus(index);
  }, []);
  // The arrow keys step along the vault's plinths while it is open.
  const vaultStep = useRef<((by: number) => void) | null>(null);
  vaultStep.current =
    panel?.kind === 'vault' && found.length > 0
      ? (by) => pick((((picked + by) % found.length) + found.length) % found.length)
      : null;
  const busy = panel !== null || globe || notes || playing || tour.length > 0;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const enter = useCallback((target: HubTarget) => {
    pending.current = null;
    audio.play('select');
    if (target.spot.kind === 'ship') {
      setGlobe(true);
      return;
    }
    setOverview(false);
    setPanel(target.spot);
    setPicked(-1);
    focus.current = target.spot.kind === 'vault' ? vaultFocus(-1) : focusFor(target.spot);
  }, []);
  // In development, a way in for scripted screenshots: __hubEnter('vault').
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __hubEnter?: (kind: string, id?: string) => void }).__hubEnter = (
      kind,
      id,
    ) => {
      const target = targets.find(
        (tg) => tg.spot.kind === kind && (!id || ('id' in tg.spot && tg.spot.id === id)),
      );
      if (target) enter(target);
    };
    (window as unknown as { __hubFocus?: (f: Focus | null) => void }).__hubFocus = (f) => {
      focus.current = f;
    };
  }, [targets, enter]);
  const close = useCallback(() => {
    setPanel(null);
    focus.current = null;
  }, []);

  // The camera's place during the homecoming and the tour of what was built.
  useEffect(() => {
    if (playing) {
      focus.current =
        homecoming.stage === 'parts'
          ? { x: LANDMARKS.clock.x, y: 5, z: LANDMARKS.clock.z, back: 16, up: 4 }
          : homecoming.stage === 'vault'
            ? { x: LANDMARKS.vault.x, y: 2, z: LANDMARKS.vault.z, back: 12, up: 6 }
            : { x: 0, y: 1, z: 2, back: 18, up: 12 };
      return;
    }
    if (tour.length > 0) {
      const plot = plotFor({ layout: layoutRef.current }, tour[0].id);
      focus.current = { x: plot.x, y: 2, z: plot.z, back: 14, up: 8 };
      audio.play('logPlaced');
      const timer = window.setTimeout(() => setTour((list) => list.slice(1)), 2600);
      return () => window.clearTimeout(timer);
    }
    if (!panel) focus.current = overview ? OVERVIEW : null;
  }, [playing, homecoming.stage, tour, panel, overview]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
      if (typing) return;
      if (vaultStep.current && (event.code === 'ArrowLeft' || event.code === 'ArrowRight')) {
        event.preventDefault();
        vaultStep.current(event.code === 'ArrowLeft' ? -1 : 1);
        return;
      }
      if (KEYS[event.code]) {
        keys.current.add(event.code);
        if (event.code.startsWith('Arrow')) event.preventDefault();
        return;
      }
      if (event.code === 'KeyM' && !busyRef.current) {
        setOverview((on) => !on);
        return;
      }
      const onPage =
        event.target === document.body || (event.target as HTMLElement)?.tagName === 'CANVAS';
      if (
        (event.code === 'KeyE' || ((event.code === 'Enter' || event.code === 'Space') && onPage)) &&
        !busyRef.current
      ) {
        const target = nearRef.current;
        if (target) {
          event.preventDefault();
          enter(target);
        }
      }
    };
    const up = (event: KeyboardEvent) => keys.current.delete(event.code);
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [enter]);

  // Escape and a pad's B close what is open before leaving the base; the stick walks.
  useEffect(() => {
    hubPad.walking = !busy && !overview;
    hubPad.back = () => {
      if (globe) setGlobe(false);
      else if (notes) setNotes(false);
      else if (panel) close();
      else if (overview) setOverview(false);
      else return false;
      return true;
    };
  }, [busy, overview, globe, notes, panel, close]);
  useEffect(
    () => () => {
      hubPad.walking = false;
      hubPad.back = null;
    },
    [],
  );

  const onFrame = useCallback(
    (dt: number) => {
      const w = walker.current;
      if (!w) return;
      let px = 0;
      let pz = 0;
      if (!busyRef.current) {
        for (const code of keys.current) {
          const dir = KEYS[code];
          if (dir) {
            px += dir[0];
            pz += dir[1];
          }
        }
        const pad =
          typeof navigator !== 'undefined' && navigator.getGamepads
            ? navigator.getGamepads()[0]
            : null;
        if (pad) {
          const ax = pad.axes[0] ?? 0;
          const az = pad.axes[1] ?? 0;
          if (Math.hypot(ax, az) > 0.2) {
            px += ax;
            pz += az;
          }
          const pressed = pad.buttons[0]?.pressed ?? false;
          if (pressed && !padUse.current && nearRef.current) enter(nearRef.current);
          padUse.current = pressed;
        }
      } else {
        w.goal = null;
      }
      // Small steps, so a slow frame never walks the Warden through a corner.
      let arrived = false;
      const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
      for (let i = 0; i < steps; i++) arrived = w.step(dt / steps, { x: px, z: pz }) || arrived;
      warden.current.x = w.x;
      warden.current.z = w.z;
      warden.current.facing = w.facing;
      const now = targetNear(targets, w.x, w.z);
      if (now !== nearRef.current) {
        nearRef.current = now;
        setNear(now);
      }
      if (arrived && pending.current && !busyRef.current) {
        const target = pending.current;
        if (Math.hypot(target.at.x - w.x, target.at.z - w.z) < 1.5) enter(target);
        pending.current = null;
      }
    },
    [targets, enter],
  );

  const walkTo = (target: HubTarget | undefined) => {
    if (!target || busy) return;
    pending.current = target;
    walker.current?.walkTo(target.at.x, target.at.z);
  };

  if (state.ending && !state.endingShown) {
    return <EndingScreen ending={state.ending} onDone={dismissEnding} />;
  }

  const installed = new Set(
    [
      ...Object.keys(state.parts),
      ...Object.values(state.others).flatMap((record) => Object.keys(record.parts)),
    ].filter((id) => !playing || !arriving.parts.includes(id) || homecoming.landed.has(id)),
  );
  const insideLevel = panel?.kind === 'building' ? levelOf(state.buildings, panel.id) : 2;

  return (
    <main className="hub-screen">
      <Suspense
        fallback={
          <div className="loading-kiln" role="status">
            {t('loading.screen')}
          </div>
        }
      >
        <HubCanvas
          paused={globe}
          inside={panel && hasInterior(panel) ? panel : null}
          insideLevel={insideLevel}
          relics={found.map((f) => f.relic)}
          picked={picked}
          onFrame={onFrame}
          state={state}
          walker={walker}
          warden={warden}
          focus={focus}
          near={busy ? null : near}
          installed={installed}
          flying={homecoming.flying}
          onGround={(x, z) => {
            if (busy) return;
            pending.current = null;
            walker.current?.walkTo(x, z);
          }}
          onBuilding={(id) =>
            walkTo(targets.find((tg) => tg.spot.kind === 'building' && tg.spot.id === id))
          }
          onShip={() => walkTo(targets.find((tg) => tg.spot.kind === 'ship'))}
          onSpot={(kind) => walkTo(targets.find((tg) => tg.spot.kind === kind))}
          arriving={
            playing
              ? {
                  stage: homecoming.stage,
                  relics: arriving.relics.length,
                  sprouts: SPROUT_KINDS.flatMap((kind) =>
                    Array<SproutKind>(arriving.sprouts[kind]).fill(kind),
                  ),
                }
              : null
          }
        />
      </Suspense>
      <header className="hub-hud">
        <button type="button" className="secondary small" onClick={() => showScreen('menu')}>
          ‹ {t('nav.menu')}
        </button>
        <h1>{t('base.title')}</h1>
        <span className="camp-day">{t('camp.day', { day: state.day + 1 })}</span>
        <span className="camp-day money-chip">{t('hud.money', { coins: state.money })}</span>
        <span className="camp-day">
          {t('hub.parts', { parts: allPartsHome(state), of: totalParts() })}
        </span>
        <span className="camp-day">{t('hub.kilnChip', { count: stockTotal(state.stock) })}</span>
        <span className="hub-hud-actions">
          <button
            type="button"
            className="primary"
            onClick={() => !playing && setGlobe(true)}
            disabled={playing}
          >
            {t('hub.setOffButton')}
          </button>
          <button
            type="button"
            className="secondary"
            aria-pressed={overview}
            onClick={() => setOverview((on) => !on)}
          >
            {overview ? t('hub.mapClose') : t('hub.map')}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => !playing && setNotes(true)}
            disabled={playing}
          >
            {t('hub.notes')}
          </button>
          <button type="button" className="secondary" onClick={() => showScreen('ledger')}>
            {t('hub.ledger')}
          </button>
        </span>
      </header>
      {near && !busy && (
        <button type="button" className="hub-prompt" onClick={() => enter(near)}>
          <kbd>E</kbd> {t(verbFor(near.spot), { name: near.name })}
        </button>
      )}
      {!busy && !near && state.day === 0 && <p className="hub-hint">{t('hub.firstHint')}</p>}
      {(playing || tour.length > 0) && (
        <div className="clock-caption hub-caption" role="status">
          {playing &&
            (homecoming.caption ? (
              <>
                <strong>{homecoming.caption.title}</strong>
                <p>
                  {homecoming.caption.who && <em>{homecoming.caption.who}: </em>}
                  {homecoming.caption.text}
                </p>
              </>
            ) : (
              <strong>{t('hub.homeAgain', { day: arriving.day })}</strong>
            ))}
          {!playing && tour[0] && (
            <>
              <strong>
                {t('hub.builtTitle', {
                  name: BUILDINGS[tour[0].id].name,
                  rank: rankName(tour[0].id, tour[0].level),
                })}
              </strong>
              <p>{t('hub.builtText', { effect: BUILDINGS[tour[0].id].effect(tour[0].level) })}</p>
            </>
          )}
          {playing && arriving.coins > 0 && (
            <span className="clock-coins">+{arriving.coins} 🪙</span>
          )}
          <button
            type="button"
            className="secondary small"
            onClick={() => {
              if (playing) homecoming.skip();
              setTour([]);
            }}
          >
            {t('base.skip')}
          </button>
        </div>
      )}
      {panel?.kind === 'vault' && (
        <VaultPlacard found={found} picked={picked} onPick={pick} onLeave={close} />
      )}
      {panel && panel.kind !== 'vault' && (
        <aside className="hub-panel" role="dialog" aria-label={spotTitle(panel)}>
          <h2>{spotTitle(panel)}</h2>
          {panel.kind === 'building' &&
            (panel.id === 'tradingPost' ? (
              <>
                <BuildingPanel state={state} id="tradingPost" />
                <ShopPanel state={state} />
              </>
            ) : (
              <BuildingPanel state={state} id={panel.id} />
            ))}
          {panel.kind === 'cottage' && <WardrobePanel state={state} />}
          {panel.kind === 'clock' && <ClockPanel state={state} />}
          {panel.kind === 'kiln' && <KilnPanel state={state} />}
          {panel.kind === 'board' && (
            <BoardPanel state={state} onLedger={() => showScreen('ledger')} />
          )}
          {panel.kind === 'resident' && <ResidentPanel state={state} id={panel.id} />}
          <div className="menu-actions">
            <button type="button" className="primary" onClick={close}>
              {hasInterior(panel) ? t('hub.leave') : t('hub.back')}
            </button>
          </div>
        </aside>
      )}
      {notes && <FieldNotes state={state} onClose={() => setNotes(false)} />}
      {globe && <GlobePanel state={state} onClose={() => setGlobe(false)} />}
    </main>
  );
}
