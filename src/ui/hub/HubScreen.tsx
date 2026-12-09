import { GoalsPanel, PinnedGoals } from '../GoalsPanel';
import { SHOW_SECONDS, showProgress, startShow } from '../../game/hub/roomShow';
import { EXPANSIONS, groundsOf, makeSafe, wayBuilt } from '../../game/hub/expansions';
import { CASTAWAYS } from '../../game/story/castaways';
import { useTouchDevice } from '../useTouchDevice';
import { useInputDevice } from '../../game/commands/device';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { HubFocus } from '../../game/hub/HubWorld';
import {
  allPartsHome,
  sectionOpen,
  buildAtBase,
  placeBuilding,
  stockTotal,
  totalParts,
  type CampaignState,
} from '../../game/campaign/campaign';
import { BUILDINGS, levelOf, rankName, type BuildingId } from '../../game/campaign/homeBase';
import { audio } from '../../game/audio/audioManager';
import { useGameStore } from '../../game/core/gameStore';
import { hasInterior, INTERIOR_AT, ROOM_CAMERA } from '../../game/hub/Interior';
import {
  outOfDoor,
  roomFor,
  roomSolids,
  stationNear,
  type Room,
  type Station,
} from '../../game/hub/rooms';
import {
  areaOpen,
  AREA_GATES,
  throughGate,
  HUB_ARRIVAL,
  HUB_START,
  hubSolids,
  hubTargets,
  LANDMARKS,
  placementOf,
  plotFor,
  RESIDENTS,
  targetNear,
  type AreaId,
  type HubSpot,
  type HubTarget,
} from '../../game/hub/layout';
import { zoomBy } from '../../game/hub/hubZoom';
import { buildPan, justDragged } from '../../game/hub/buildPan';
import { setDownProblem, trayBuildings, type SetDownProblem } from '../../game/hub/buildMode';
import { snapped, type Placement, type Turn } from '../../game/hub/placement';
import { BuildTray } from './BuildTray';
import { HubWalker } from '../../game/hub/walk';
import { SPROUT_KINDS, type SproutKind } from '../../game/workers/sprouts';
import type { MessageKey } from '../../i18n/en';
import { t } from '../../i18n/i18n';
import { EndingScreen } from '../EndingScreen';
import { useHomecoming } from '../Homecoming';
import { FieldNotes } from './FieldNotes';
import { RangeGame } from './RangeGame';
import { PlaceGame } from './PlaceGame';
import type { PlaceGameId } from '../../game/hub/placeGames';
import type { ExpansionId } from '../../game/hub/expansions';
import { PracticeGame } from './PracticeGame';
import type { EnemyKind } from '../../game/enemies/enemyKinds';
import { GlobePanel } from './GlobePanel';
import { CAMPAIGN_SECTIONS } from '../../game/campaign/sections';
import { sectionName } from '../../i18n/gameText';
import { hubPad } from '../usePadNavigation';
import {
  BoardPanel,
  BuildingPanel,
  ClockPanel,
  GardenPanel,
  KilnPanel,
  ResidentPanel,
  RoomPlacard,
  ShopPanel,
  spotTitle,
  WardrobePanel,
  WayPanel,
  PlotPanel,
  PersonPanel,
} from './HubPanels';

const HubCanvas = lazy(() => import('./HubCanvas'));

type Focus = HubFocus;

/** The whole grounds from high above, for finding the way. */
const OVERVIEW: Focus = { x: 0, y: 0, z: 4, back: 62, up: 108 };

/** Where the camera looks for a place without a room: close in on it. */
function focusFor(spot: HubSpot): Focus | null {
  switch (spot.kind) {
    case 'clock':
      return { x: LANDMARKS.clock.x, y: 5, z: LANDMARKS.clock.z, back: 15, up: 4 };
    case 'kiln':
      return { x: LANDMARKS.kiln.x, y: 1.5, z: LANDMARKS.kiln.z, back: 8, up: 4 };
    case 'board':
      return { x: LANDMARKS.board.x, y: 1.6, z: LANDMARKS.board.z, back: 5, up: 1.5 };
    case 'garden':
      return { x: LANDMARKS.garden.x, y: 0.5, z: LANDMARKS.garden.z, back: 6, up: 4 };
    case 'person': {
      const home = CASTAWAYS[spot.id].home;
      return { x: home.x, y: 1, z: home.z, back: 4, up: 2 };
    }
    case 'way': {
      const box = EXPANSIONS[spot.id].box;
      return { x: box.x, y: 1.5, z: box.z, back: 12, up: 7 };
    }
    case 'resident':
      // From the side and a little above, clear of the lamp posts along the paths.
      return { x: RESIDENTS[spot.id].x, y: 1.3, z: RESIDENTS[spot.id].z, back: 4, up: 2.2 };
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
function verbFor(spot: HubSpot, state: CampaignState): MessageKey {
  if (spot.kind === 'building' && levelOf(state.buildings, spot.id) === 0) return 'hub.verb.build';
  if (spot.kind === 'way')
    return wayBuilt(state, spot.id)
      ? (`hub.verb.way.${EXPANSIONS[spot.id].way}` as MessageKey)
      : 'hub.verb.site';
  if (spot.kind === 'ship') return 'hub.verb.board';
  if (spot.kind === 'gate') return 'hub.verb.gate';
  if (spot.kind === 'resident' || spot.kind === 'person') return 'hub.verb.talk';
  if (hasInterior(spot)) return 'hub.verb.enter';
  return 'hub.verb.look';
}

/** How long the tour of what was built stays on each building: the site, its pop, a look. */
const TOUR_STOP = 3200;

/**
 * The room bar's way to the building's page: what raising it costs, that it is done, or (greyed
 * out) that the builders are at it already.
 */
function upgradeButton(
  state: Pick<CampaignState, 'buildings' | 'sites'>,
  id: BuildingId,
): { label: string; building: boolean } {
  const level = levelOf(state.buildings, id);
  if ((state.sites[id] ?? 0) > level) return { label: t('hub.building'), building: true };
  const next = BUILDINGS[id].levels[level];
  return {
    label: next ? t('hub.upgrade', { cost: next.cost }) : t('hub.buildingPage'),
    building: false,
  };
}

/**
 * The story's home base, as a place: walk the grounds, go into buildings to build, buy and
 * dress, talk to the residents, and board the ship to set off for the next day from its globe.
 * Keys or a stick walk; a click or tap on the ground walks there; on a building, walks to its
 * door and goes in. The ledger (the old list view) stays a button away.
 */
/** A building being carried in build mode: setting a blueprint down builds it. */
interface Carried {
  id: BuildingId;
  blueprint: boolean;
  turn: Turn;
}

/** Build mode's camera: high over the grounds, looking well down. */
const BUILD_CAMERA = { back: 22, up: 34 } as const;
/** How fast the movement keys pan build mode's view, in world units a second. */
const BUILD_PAN_SPEED = 28;

/** Where to pick up on coming back from a screen opened at home (J1), or null. */
const hubResume: {
  current: {
    spot: HubSpot;
    inside: { x: number; z: number };
    outside: { x: number; z: number };
  } | null;
} = { current: null };

export function HubScreen() {
  // Prompts for what the player is holding (I7): touch, pad or keyboard.
  const lastDevice = useInputDevice((store) => store.device);
  const touchScreen = useTouchDevice();
  const device = lastDevice === 'pad' ? 'pad' : touchScreen ? 'touch' : lastDevice;
  const state = useGameStore((store) => store.save.campaign);
  const change = useGameStore((store) => store.changeCampaign);
  const showScreen = useGameStore((store) => store.showScreen);
  const dismissEnding = useGameStore((store) => store.dismissEnding);
  const setOff = useGameStore((store) => store.setOff);
  // Where the gate goes (J2): the place last gone to.
  const gateTo = CAMPAIGN_SECTIONS.find((s) => s.id === state.section);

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

  // Back from one of the home's own screens (J1): where the Warden was, indoors and out.
  const [resume] = useState(() => {
    const was = hubResume.current;
    hubResume.current = null;
    return arriving ? null : was;
  });
  const warden = useRef({
    x: resume?.outside.x ?? (arriving ? HUB_ARRIVAL : HUB_START).x,
    z: resume?.outside.z ?? (arriving ? HUB_ARRIVAL : HUB_START).z,
    facing: Math.PI,
  });
  const openKey = (Object.keys(AREA_GATES) as AreaId[])
    .map((a) => (areaOpen(state, a) ? '1' : '0'))
    .join('');
  // Where buildings were set down by hand (I2): the walking ground changes with them.
  const placedKey = JSON.stringify(state.placed ?? {});
  const walker = useRef<HubWalker | null>(null);
  useMemo(() => {
    walker.current = new HubWalker(hubSolids(state), warden.current, warden.current.facing);
    warden.current.x = walker.current.x;
    warden.current.z = walker.current.z;
    // Rebuilt only when a district opens or a building is set down somewhere new.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey, placedKey]);
  const targets = useMemo(() => hubTargets(state), [state]);
  const focus = useRef<Focus | null>(null);
  const keys = useRef(new Set<string>());
  const pending = useRef<HubTarget | null>(null);
  const padUse = useRef(false);
  const gateWalked = useRef(false);
  const [near, setNear] = useState<HubTarget | null>(null);
  const nearRef = useRef<HubTarget | null>(null);
  const [panel, setPanel] = useState<HubSpot | null>(null);
  const [globe, setGlobe] = useState(false);
  // The goals the player has pinned, and the list to pin them from (J7).
  const [goals, setGoals] = useState(false);
  const [overview, setOverview] = useState(false);
  const [notes, setNotes] = useState(false);
  const [range, setRange] = useState(false);
  // A new place's plot, open (I3).
  const [plot, setPlot] = useState<ExpansionId | null>(null);
  // A place's little game, or the hill's fight for its event (I3).
  const [placeGame, setPlaceGame] = useState<{
    game: PlaceGameId;
    fight: ExpansionId | null;
  } | null>(null);
  const [practice, setPractice] = useState<EnemyKind | null>(null);
  const layoutRef = useRef({ layout: state.layout, placed: state.placed });
  layoutRef.current = { layout: state.layout, placed: state.placed };

  // Indoors: the room the Warden is in, walked on its own small grid in the room's own frame.
  const [insideSpot, setInsideSpot] = useState<HubSpot | null>(resume?.spot ?? null);
  const room = useMemo<Room | null>(
    () => (insideSpot ? roomFor(insideSpot, state) : null),
    [insideSpot, state],
  );
  const roomRef = useRef<Room | null>(null);
  roomRef.current = room;
  const local = useRef(resume ? { ...resume.inside } : { x: 0, z: 0 });
  const roomWalker = useRef<HubWalker | null>(null);
  useMemo(() => {
    roomWalker.current = room
      ? new HubWalker(roomSolids(room), local.current, roomWalker.current?.facing ?? Math.PI, {
          w: room.w + 2,
          d: room.d + 2,
          pace: 5,
        })
      : null;
  }, [room]);
  const [roomNear, setRoomNear] = useState<Station | null>(null);
  const roomNearRef = useRef<Station | null>(null);
  // A thing being looked at, and which of its lines is showing.
  const [looking, setLooking] = useState<{ station: Station; line: number } | null>(null);
  const lookingRef = useRef(looking);
  lookingRef.current = looking;

  // Build mode (I2a): a free camera over the grounds, a tray of buildings, and the one being
  // carried, which sits at the middle of the view while the grounds are dragged under it.
  const [build, setBuild] = useState<{ carrying: Carried | null } | null>(null);
  const buildRef = useRef(build);
  buildRef.current = build;
  const [ghost, setGhost] = useState<{ at: Placement; problem: SetDownProblem | null } | null>(
    null,
  );
  const ghostRef = useRef(ghost);
  ghostRef.current = ghost;
  const stateRef = useRef(state);
  stateRef.current = state;

  const busy =
    panel !== null ||
    globe ||
    goals ||
    notes ||
    range ||
    placeGame !== null ||
    plot !== null ||
    practice !== null ||
    playing ||
    tour.length > 0 ||
    build !== null;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const enter = useCallback(
    (target: HubTarget) => {
      pending.current = null;
      audio.play('select');
      if (target.spot.kind === 'ship') {
        setGlobe(true);
        return;
      }
      if (target.spot.kind === 'gate') {
        // Out through the gate to the day's place, as it was left; the globe, if it can't be.
        if (gateTo && sectionOpen(state, gateTo)) setOff(gateTo.id, []);
        else setGlobe(true);
        return;
      }
      setOverview(false);
      const empty =
        (target.spot.kind === 'building' && levelOf(state.buildings, target.spot.id) === 0) ||
        (target.spot.kind === 'way' && !wayBuilt(state, target.spot.id));
      if (hasInterior(target.spot) && !empty) {
        // In through the door: the Warden appears just inside, facing into the room.
        const inside = roomFor(target.spot, state);
        local.current = { ...inside.entry };
        roomWalker.current = null;
        if (walker.current) walker.current.goal = null;
        setInsideSpot(target.spot);
        setLooking(null);
        focus.current = null;
        return;
      }
      setPanel(target.spot);
      focus.current = focusFor(target.spot);
    },
    [state, gateTo, setOff],
  );
  const leaveRoom = useCallback(() => {
    setInsideSpot(null);
    setPanel(null);
    setLooking(null);
    roomNearRef.current = null;
    setRoomNear(null);
    focus.current = null;
    const w = walker.current;
    if (w) {
      // Back out on the doorstep, facing away from the door.
      w.facing = 0;
      warden.current.x = w.x;
      warden.current.z = w.z;
      warden.current.facing = 0;
    }
  }, []);
  /** Use what is in reach indoors: a desk opens the building's page, a thing has its say. */
  const operate = useCallback(
    (station: Station) => {
      const act = station.act;
      if (act.kind === 'panel' && insideSpot) {
        audio.play('select');
        setPanel(insideSpot);
      } else if (act.kind === 'range') {
        audio.play('select');
        setRange(true);
      } else if (act.kind === 'notes') {
        audio.play('select');
        setNotes(true);
      } else if (act.kind === 'look') {
        audio.play('select');
        setLooking({ station, line: 0 });
      } else if (act.kind === 'show') {
        // Not again while one is running: the Sproutlings are still at it.
        if (showProgress() !== null) return;
        audio.play(act.show.sound);
        startShow(act.show);
      } else if (act.kind === 'screen') {
        audio.play('select');
        const w = roomWalker.current;
        if (insideSpot)
          hubResume.current = {
            spot: insideSpot,
            inside: { x: w?.x ?? local.current.x, z: w?.z ?? local.current.z },
            outside: { x: warden.current.x, z: warden.current.z },
          };
        showScreen(act.screen);
      } else if (act.kind === 'plot') {
        audio.play('select');
        setPlot(act.place);
      } else if (act.kind === 'game') {
        audio.play('select');
        setPlaceGame({ game: act.game, fight: null });
      } else if (act.kind === 'clear' && act.fight) {
        // A fight first; the show and the place made safe come once it is won.
        audio.play('select');
        setPlaceGame({ game: act.fight, fight: act.place });
      } else if (act.kind === 'clear') {
        // A new place's event: the Sproutlings set to, and when they are done it is safe.
        if (showProgress() !== null) return;
        audio.play(act.show.sound);
        startShow(act.show);
        const place = act.place;
        window.setTimeout(() => {
          audio.play('unlock');
          change((s) => makeSafe(s, place));
        }, SHOW_SECONDS * 650);
      }
    },
    [insideSpot, change, showScreen],
  );
  const advanceLook = useCallback(() => {
    setLooking((now) => {
      if (!now || now.station.act.kind !== 'look') return null;
      return now.line + 1 < now.station.act.lines.length ? { ...now, line: now.line + 1 } : null;
    });
  }, []);
  /** E, Enter or a pad's A: on with what is being looked at, else use what is in reach. */
  const press = useCallback(() => {
    if (busyRef.current) return false;
    if (roomRef.current) {
      if (lookingRef.current) {
        advanceLook();
        return true;
      }
      const station = roomNearRef.current;
      if (station && !station.auto) {
        operate(station);
        return true;
      }
      return false;
    }
    const target = nearRef.current;
    if (target) {
      enter(target);
      return true;
    }
    return false;
  }, [enter, operate, advanceLook]);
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
    // And a step to any place in the room the Warden is in: __roomAt(x, z).
    (window as unknown as { __roomAt?: (x: number, z: number) => void }).__roomAt = (x, z) => {
      const w = roomWalker.current;
      if (!w) return;
      const spot = w.nav.nearestWalkable(x, z);
      w.x = spot.x;
      w.z = spot.z;
      w.goal = null;
    };
  }, [targets, enter]);
  const close = useCallback(() => {
    setPanel(null);
    if (!roomRef.current) focus.current = null;
  }, []);
  /** Quick travel from the notice board: straight to a doorstep, and in. */
  const travel = useCallback(
    (target: HubTarget) => {
      setPanel(null);
      focus.current = null;
      const w = walker.current;
      if (w) {
        // On the doorstep, facing the door (doors face +z, so the Warden looks back along -z).
        w.place(target.at.x, target.at.z, Math.PI);
        warden.current.x = w.x;
        warden.current.z = w.z;
        warden.current.facing = Math.PI;
      }
      enter(target);
    },
    [enter],
  );

  // Whether the grounds are on screen yet: the 3D view loads after the screen, and on a slow
  // phone that can take seconds, so the tour of what was built waits for its first frame.
  const [drawing, setDrawing] = useState(false);
  const drawingRef = useRef(false);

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
      if (!drawing) return;
      const plot = plotFor(layoutRef.current, tour[0].id);
      // Far enough back to see the whole building spring up, even on a phone held upright.
      focus.current = { x: plot.x, y: 2, z: plot.z, back: 26, up: 15 };
      audio.play('logPlaced');
      const timer = window.setTimeout(() => setTour((list) => list.slice(1)), TOUR_STOP);
      return () => window.clearTimeout(timer);
    }
    if (!panel && !insideSpot) focus.current = overview ? OVERVIEW : null;
  }, [playing, homecoming.stage, tour, panel, overview, insideSpot, drawing]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
      if (typing) return;
      if (buildRef.current && !KEYS[event.code]) {
        // Build mode's keys: R turns what is carried, Enter sets it down.
        if (event.code === 'KeyR') buildKeys.current.turn();
        if (event.code === 'Enter' || event.code === 'Space') {
          event.preventDefault();
          buildKeys.current.place();
        }
        return;
      }
      if (KEYS[event.code]) {
        keys.current.add(event.code);
        if (event.code.startsWith('Arrow')) event.preventDefault();
        return;
      }
      if (event.code === 'KeyM' && !busyRef.current && !roomRef.current) {
        setOverview((on) => !on);
        return;
      }
      const onPage =
        event.target === document.body || (event.target as HTMLElement)?.tagName === 'CANVAS';
      if (event.code === 'KeyE' || ((event.code === 'Enter' || event.code === 'Space') && onPage)) {
        if (press()) event.preventDefault();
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
  }, [press]);

  // Escape and a pad's B close what is open before leaving the base; the stick walks.
  useEffect(() => {
    hubPad.walking = !busy && !overview;
    hubPad.back = () => {
      if (buildRef.current?.carrying) {
        setGhost(null);
        setBuild({ carrying: null });
      } else if (buildRef.current) {
        setBuild(null);
        focus.current = null;
      } else if (globe) setGlobe(false);
      else if (notes) setNotes(false);
      else if (panel) close();
      else if (looking) setLooking(null);
      else if (insideSpot) leaveRoom();
      else if (overview) setOverview(false);
      else return false;
      return true;
    };
  }, [busy, overview, globe, notes, panel, close, looking, insideSpot, leaveRoom]);
  useEffect(
    () => () => {
      hubPad.walking = false;
      hubPad.back = null;
    },
    [],
  );

  const onFrame = useCallback(
    (dt: number) => {
      if (!drawingRef.current) {
        drawingRef.current = true;
        setDrawing(true);
      }
      const building = buildRef.current;
      if (building) {
        // The movement keys pan the view.
        let kx = 0;
        let kz = 0;
        for (const code of keys.current) {
          const dir = KEYS[code];
          if (dir) {
            kx += dir[0];
            kz += dir[1];
          }
        }
        buildPan.x = Math.max(-66, Math.min(66, buildPan.x + kx * BUILD_PAN_SPEED * dt));
        buildPan.z = Math.max(-44, Math.min(52, buildPan.z + kz * BUILD_PAN_SPEED * dt));
        // The camera looks where the grounds were dragged to; a carried building follows.
        focus.current = { x: buildPan.x, y: 0, z: buildPan.z, ...BUILD_CAMERA, zoomable: true };
        const carried = building.carrying;
        if (carried) {
          const at = snapped({ x: buildPan.x, z: buildPan.z, turn: carried.turn });
          const was = ghostRef.current?.at;
          if (!was || was.x !== at.x || was.z !== at.z || was.turn !== at.turn) {
            const problem = setDownProblem(stateRef.current, carried.id, at);
            ghostRef.current = { at, problem };
            setGhost(ghostRef.current);
          }
        }
        return;
      }
      const inRoom = roomRef.current;
      const w = inRoom ? roomWalker.current : walker.current;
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
          if (pressed && !padUse.current) press();
          padUse.current = pressed;
        }
      } else {
        w.goal = null;
      }
      // Small steps, so a slow frame never walks the Warden through a corner.
      let arrived = false;
      const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
      for (let i = 0; i < steps; i++) arrived = w.step(dt / steps, { x: px, z: pz }) || arrived;
      if (inRoom) {
        local.current.x = w.x;
        local.current.z = w.z;
        warden.current.x = INTERIOR_AT.x + w.x;
        warden.current.z = INTERIOR_AT.z + w.z;
        warden.current.facing = w.facing;
        focus.current = {
          x: warden.current.x,
          y: 0.8,
          // Near the door the camera still looks into the room, not out at the dark beyond it.
          z: INTERIOR_AT.z + Math.min(w.z, inRoom.d / 2 - 4),
          ...ROOM_CAMERA,
          zoomable: true,
        };
        const station = stationNear(inRoom, w.x, w.z);
        if (station !== roomNearRef.current) {
          roomNearRef.current = station;
          setRoomNear(station);
          // Walking away from something puts it out of mind.
          if (lookingRef.current && lookingRef.current.station !== station) setLooking(null);
        }
        if (!busyRef.current && outOfDoor(inRoom, w.x, w.z)) leaveRoom();
        return;
      }
      warden.current.x = w.x;
      warden.current.z = w.z;
      warden.current.facing = w.facing;
      const now = targetNear(targets, w.x, w.z);
      // Walked on out through the gate: off for the day, once (J2).
      const outside = throughGate(w.x, w.z);
      if (outside && !gateWalked.current && !busyRef.current) {
        const gate = targets.find((target) => target.spot.kind === 'gate');
        if (gate) enter(gate);
      }
      gateWalked.current = outside;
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
    [targets, enter, press, leaveRoom],
  );

  const openBuild = () => {
    if (busy || room) return;
    buildPan.x = warden.current.x;
    buildPan.z = warden.current.z;
    setOverview(false);
    setGhost(null);
    setBuild({ carrying: null });
    audio.play('select');
  };
  const pickUp = (id: BuildingId) => {
    const kind = trayBuildings(state).find((card) => card.id === id)?.kind;
    if (!kind || kind === 'ruin') return;
    const from = placementOf(state, id);
    buildPan.x = from.x;
    buildPan.z = from.z;
    setGhost(null);
    setBuild({ carrying: { id, blueprint: kind === 'blueprint', turn: from.turn } });
    audio.play('select');
  };
  const turnCarried = () => {
    audio.play('select');
    setBuild((was) =>
      was?.carrying
        ? { carrying: { ...was.carrying, turn: ((was.carrying.turn + 1) % 4) as Turn } }
        : was,
    );
  };
  // The last building moved, and where it stood, so the move can be undone (K4). A move costs
  // nothing, so trying a layout is free; a new building cannot be unbuilt this way.
  const [lastMove, setLastMove] = useState<{ id: BuildingId; from: Placement } | null>(null);
  const undoMove = () => {
    if (!lastMove) return;
    change((s) => placeBuilding(s, lastMove.id, lastMove.from));
    audio.play('logPlaced');
    setLastMove(null);
  };
  const setDown = () => {
    const carried = build?.carrying;
    if (!carried || !ghost || ghost.problem) return;
    const at = ghost.at;
    setLastMove(
      carried.blueprint ? null : { id: carried.id, from: placementOf(state, carried.id) },
    );
    change((s) => {
      const placed = placeBuilding(s, carried.id, at);
      return carried.blueprint ? buildAtBase(placed, carried.id) : placed;
    });
    audio.play(carried.blueprint ? 'bridgeBuilt' : 'logPlaced');
    setGhost(null);
    setBuild({ carrying: null });
  };
  const buildKeys = useRef({ turn: () => {}, place: () => {} });
  buildKeys.current = { turn: () => build?.carrying && turnCarried(), place: setDown };
  const closeBuild = () => {
    setLastMove(null);
    setGhost(null);
    setBuild(null);
    focus.current = overview ? OVERVIEW : null;
  };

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

  return (
    <main className={build ? 'hub-screen building' : 'hub-screen'}>
      <Suspense
        fallback={
          <div className="loading-kiln" role="status">
            {t('loading.screen')}
          </div>
        }
      >
        <HubCanvas
          paused={globe}
          inside={
            room
              ? {
                  room,
                  local,
                  near: roomNear,
                  onFloor: (x, z) => {
                    if (!busy) roomWalker.current?.walkTo(x, z);
                  },
                }
              : null
          }
          away={room !== null}
          onFrame={onFrame}
          state={state}
          walker={walker}
          warden={warden}
          focus={focus}
          near={busy || room ? null : near}
          installed={installed}
          flying={homecoming.flying}
          onGround={(x, z) => {
            if (busy) return;
            pending.current = null;
            walker.current?.walkTo(x, z);
          }}
          onBuilding={(id) => {
            if (build) {
              // In build mode a tap picks a building up; the tap that ends a drag does not.
              if (!justDragged() && !build.carrying) pickUp(id);
              return;
            }
            walkTo(targets.find((tg) => tg.spot.kind === 'building' && tg.spot.id === id));
          }}
          build={
            build
              ? {
                  carrying:
                    build.carrying && ghost
                      ? { id: build.carrying.id, at: ghost.at, ok: ghost.problem === null }
                      : null,
                }
              : null
          }
          onShip={() => !build && walkTo(targets.find((tg) => tg.spot.kind === 'ship'))}
          onSpot={(kind) => !build && walkTo(targets.find((tg) => tg.spot.kind === kind))}
          revealing={
            tour.length > 0
              ? {
                  now: playing || !drawing ? null : tour[0].id,
                  waiting: tour.map((b) => b.id),
                }
              : null
          }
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
        {groundsOf(state).spares > 0 && (
          <span className="camp-day">{t('hub.spares', { count: groundsOf(state).spares })}</span>
        )}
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
            onClick={openBuild}
            disabled={busy || room !== null}
          >
            {t('build.open')}
          </button>
          <button
            type="button"
            className="secondary"
            aria-pressed={overview}
            onClick={() => setOverview((on) => !on)}
            disabled={room !== null}
          >
            {overview ? t('hub.mapClose') : t('hub.map')}
            {!overview && device === 'keyboard' && ' (M)'}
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
        {!playing && !build && (
          <div className="hub-goals">
            <PinnedGoals onOpen={() => setGoals(true)} />
          </div>
        )}
      </header>
      {/*
        Everything along the foot of the screen, stacked in one column so nothing covers anything
        else on a narrow phone: the zoom buttons, a placard, the prompt, then the room bar.
      */}
      <div className="hub-dock">
        {!busy && !playing && (
          <div className="hub-zoom" aria-label={t('hub.zoom')}>
            <button
              type="button"
              className="secondary"
              aria-label={t('hub.zoomIn')}
              onClick={() => zoomBy(1 / 1.35)}
            >
              +
            </button>
            <button
              type="button"
              className="secondary"
              aria-label={t('hub.zoomOut')}
              onClick={() => zoomBy(1.35)}
            >
              −
            </button>
          </div>
        )}
        {room && !busy && (looking || roomNear?.auto) && (
          <RoomPlacard
            state={state}
            station={looking?.station ?? (roomNear as Station)}
            line={looking?.line ?? 0}
            onNext={advanceLook}
            onPractice={setPractice}
          />
        )}
        {near && !busy && !room && (
          <button type="button" className="hub-prompt" onClick={() => enter(near)}>
            {device === 'keyboard' && <kbd>E</kbd>}{' '}
            {t(verbFor(near.spot, state), {
              name: near.spot.kind === 'gate' && gateTo ? sectionName(gateTo) : near.name,
              day: state.day + 1,
            })}
          </button>
        )}
        {room && !busy && !looking && roomNear && !roomNear.auto && (
          <button type="button" className="hub-prompt" onClick={() => operate(roomNear)}>
            {device === 'keyboard' && <kbd>E</kbd>}{' '}
            {roomNear.act.kind === 'show' ||
            roomNear.act.kind === 'clear' ||
            roomNear.act.kind === 'game' ||
            roomNear.act.kind === 'plot' ||
            roomNear.act.kind === 'screen'
              ? // A building's own thing to do is named by its verb already: “Ring for breakfast”.
                roomNear.name
              : t(roomNear.act.kind === 'look' ? 'hub.verb.look' : 'hub.verb.use', {
                  // “Look at the stove”, “Use your field notes”: the name runs on from the verb.
                  name: roomNear.name.replace(/^(The|Your) /, (word) => word.toLowerCase()),
                })}
          </button>
        )}
        {room && insideSpot && !busy && (
          <div className="hub-room-bar">
            <strong>{spotTitle(insideSpot)}</strong>
            <span className="hub-room-actions">
              {insideSpot.kind === 'building' &&
                (() => {
                  const upgrade = upgradeButton(state, insideSpot.id);
                  return (
                    <button
                      type="button"
                      className="primary small"
                      disabled={upgrade.building}
                      onClick={() => {
                        audio.play('select');
                        setPanel(insideSpot);
                      }}
                    >
                      {upgrade.label}
                    </button>
                  );
                })()}
              <button type="button" className="secondary small" onClick={leaveRoom}>
                {t(insideSpot?.kind === 'way' ? 'hub.leaveWay' : 'hub.leave')}
              </button>
            </span>
          </div>
        )}
        {!busy && !near && !room && state.day === 0 && (
          <p className="hub-hint">{t(`hub.firstHint.${device}`)}</p>
        )}
      </div>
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
          {playing && arriving.relics.length > 0 && (
            <span className="clock-coins">+{arriving.relics.length} 🔩</span>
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
      {panel && (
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
          {panel.kind === 'garden' && <GardenPanel state={state} />}
          {panel.kind === 'board' && (
            <BoardPanel
              state={state}
              onLedger={() => showScreen('ledger')}
              places={targets.filter(
                (tg) =>
                  tg.spot.kind !== 'board' &&
                  tg.spot.kind !== 'resident' &&
                  tg.spot.kind !== 'person',
              )}
              onTravel={travel}
            />
          )}
          {panel.kind === 'resident' && <ResidentPanel state={state} id={panel.id} />}
          {panel.kind === 'person' && <PersonPanel state={state} id={panel.id} />}
          {panel.kind === 'way' && (
            <WayPanel
              state={state}
              id={panel.id}
              onBuilt={() => {
                audio.play('bridgeBuilt');
                close();
              }}
            />
          )}
          <div className="menu-actions">
            <button type="button" className="primary" onClick={close}>
              {t('hub.back')}
            </button>
          </div>
        </aside>
      )}
      {build && (
        <>
          {build.carrying && <span className="build-reticle" aria-hidden="true" />}
          <BuildTray
            state={state}
            carrying={
              build.carrying
                ? {
                    id: build.carrying.id,
                    blueprint: build.carrying.blueprint,
                    problem: ghost?.problem ?? null,
                  }
                : null
            }
            onPick={pickUp}
            onTurn={turnCarried}
            onPlace={setDown}
            onCancel={() => {
              setGhost(null);
              setBuild({ carrying: null });
            }}
            onClose={closeBuild}
            onUndo={lastMove ? undoMove : undefined}
          />
        </>
      )}
      {notes && <FieldNotes state={state} onClose={() => setNotes(false)} />}
      {range && <RangeGame state={state} onClose={() => setRange(false)} />}
      {plot && (
        <aside className="hub-panel" role="dialog" aria-label={t('hub.plot.title')}>
          <h2>{t('hub.plot.title')}</h2>
          <PlotPanel state={state} place={plot} />
          <div className="menu-actions">
            <button type="button" className="primary" onClick={() => setPlot(null)}>
              {t('hub.back')}
            </button>
          </div>
        </aside>
      )}
      {placeGame && (
        <PlaceGame
          state={state}
          game={placeGame.game}
          fight={placeGame.fight !== null}
          onClose={() => setPlaceGame(null)}
          onWon={() => {
            const place = placeGame.fight;
            const station = room?.stations.find(
              (s) => s.act.kind === 'clear' && s.act.place === place,
            );
            setPlaceGame(null);
            if (!place) return;
            if (station?.act.kind === 'clear') {
              audio.play(station.act.show.sound);
              startShow(station.act.show);
            }
            window.setTimeout(() => {
              audio.play('unlock');
              change((s) => makeSafe(s, place));
            }, SHOW_SECONDS * 650);
          }}
        />
      )}
      {practice && <PracticeGame kind={practice} onClose={() => setPractice(null)} />}
      {globe && <GlobePanel state={state} onClose={() => setGlobe(false)} />}
      {goals && <GoalsPanel onClose={() => setGoals(false)} />}
    </main>
  );
}
