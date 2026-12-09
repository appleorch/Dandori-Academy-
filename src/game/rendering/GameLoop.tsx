import { SoundCues } from './soundCues';
import { coachRing, ghostTarget, guideRing, wardenScreen } from '../story/ghostTarget';
import { CASTAWAYS } from '../story/castaways';
import { t as say } from '../../i18n/i18n';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { Vector3 } from 'three';
import { fastAllowed } from '../commands/fastForward';
import { audio } from '../audio/audioManager';
import type { Intensity } from '../audio/music';
import type { InputController } from '../commands/input';
import { assistAim, jobSpots } from '../commands/aimAssist';
import { connectedPads } from '../commands/gamepad';
import { FixedClock } from '../core/clock';
import { CAPTAIN, SIM_DT } from '../core/config';
import { useGameStore } from '../core/gameStore';
import { PartnerPad } from '../commands/partner';
import { battleHash } from '../net/lockstep';
import { splitKey } from '../save/saveManager';
import { ENEMY_SPECS, type EnemyKind } from '../enemies/enemyKinds';
import { PHOTO_GOALS, photoTarget, takePhoto } from '../story/photos';
import { t as tr } from '../../i18n/i18n';
import { NO_ENTITY } from '../core/ecs';
import type { MessageKey } from '../../i18n/en';
import type { Battle, BattleOutcome } from '../modes/battle';
import type { Expedition } from '../simulation/expedition';
import type { Simulation } from '../simulation/Simulation';
import { heightAt } from '../world/heightMap';
import { wayDownNear } from '../world/level';
import { createMover, steerTo } from '../navigation/steering';

/** How near a place tapped on the map the Warden stops walking. */
const WALK_ARRIVE = 1.2;
import { Coach, spokenKey, type CoachControls } from '../story/coach';
import { padName } from '../commands/bindings';
import { useInputDevice } from '../commands/device';
import { Headmaster } from '../story/headmaster';
import { relicFor } from '../story/relics';
import type { Feedback } from './feedback';
import { recordSteps } from './perf';

/** Seconds between a carrying crew's chants, and how near the Warden one must be to hear it. */
const HEAVE_SECONDS = 1.1;
const HEAVE_RANGE = 16;
import { PLUCK_INTERVAL, pluck, sproutsNear } from '../workers/growth';
import { Recorder, replayable } from '../replay/replay';
import { spotted } from './rareSights';
import { bestKey, LAST_KEY, putReplay } from '../replay/replayStore';
import { GAME_VERSION } from '../core/changelog';
import type { ModeId } from '../modes/modes';
import { endingScene, KIND_SCENES, LINE_SECONDS, openingScene } from '../story/scenes';
import { twistScene } from '../campaign/twist';
import { CAMPAIGN_SECTIONS, sectionById } from '../campaign/sections';
import {
  advanceGuide,
  FIRST_DAY_WARNING,
  GUIDE_STEPS,
  ghostMove,
  guideControl,
  guideFocus,
  guideText,
  hintGrade,
  KIND_TRIES,
  newGuide,
  SUNSET_WARNING,
  type GuideProgress,
} from '../story/guide';
import { currentSection, sectionFinishedOn, sunsetFates } from '../campaign/campaign';
import { dropPin, pinAt, pinsLeft } from '../commands/plan';
import type { DayPhase } from '../audio/music';
import { STORY_SUNSET_SECONDS } from './SkyLight';
import { ambientEmitters, nearestEmitters } from '../audio/spatial';
import { SPROUT_KINDS, type SproutKind } from '../workers/sprouts';

const HUD_INTERVAL_FRAMES = 6;
/** A chime sounds when this much of the day is left, and the music picks up. */
const LAST_CALL_SECONDS = 30;
/** In the story, the Headmaster calls sunset with this much daylight left. */
const SUNSET_CALL = 60;
/** How long the field shows who is safe at sunset before the day's card (K3), unless tapped. */
export const SUNSET_SHOW_MS = 3200;
/** The clock ticks aloud through the final seconds. */
const TICKING_SECONDS = 10;
/** How far the Warden walks from where a scene began before the rest of it is skipped (J12). */
const SCENE_WALK_AWAY = 8;
/** Simulation speed while fast-forward is held. */
const FAST_FORWARD = 3;
/** Distance the Warden walks between footsteps. */
const STRIDE = 1.5;
/** How close the Warden must stand to the little door to knock. */
const SECRET_RANGE = 2.6;
/** Sproutlings a press of the action key calls out of the Kiln. */
const KILN_CALL = 10;
const probe = new Vector3();
/** A Warden's place on screen, for touches on them (see wardenGesture.ts). */
const onScreen = new Vector3();

/** The relic nearest the Warden that nobody carries yet, on screen: what the throw step means. */
function relicToThrowAt(
  sim: Simulation,
  ndc: (x: number, z: number) => { x: number; y: number } | null,
): { x: number; y: number } | null {
  let best: { x: number; z: number } | null = null;
  let bestDistance = Infinity;
  for (const [entity, carryable] of sim.carryables.entries()) {
    if (carryable.kind !== 'treasure' || carryable.carriers.length > 0) continue;
    const at = sim.transforms.get(entity);
    if (!at) continue;
    const distance = Math.hypot(at.x - sim.captainTransform.x, at.z - sim.captainTransform.z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = at;
    }
  }
  return best ? ndc(best.x, best.z) : null;
}

/** Ashwick names the controls the player has bound, on whatever they are holding right now. */
const liveControls: CoachControls = {
  pad: () => useInputDevice.getState().device === 'pad',
  name: (action) => {
    const bindings = useGameStore.getState().settings.bindings;
    if (useInputDevice.getState().device === 'pad') {
      const button = bindings.pad[action];
      if (button !== null) return padName(button);
    }
    const code = bindings.keys[action].find((slot) => slot !== null);
    return code ? spokenKey(code) : 'its key (none is bound: see Settings)';
  },
  toggled: (action) => {
    const settings = useGameStore.getState().settings;
    return action === 'whistle' ? settings.whistleToggle : settings.fastToggle;
  },
};

interface GameLoopProps {
  expedition: Expedition;
  /** The rival's day, run alongside, in a battle. */
  battle: Battle | null;
  input: InputController;
  fx: Feedback;
  /** Called when the Warden goes down a way down or comes back up: the scene follows. */
  onSwitch: (sim: Simulation) => void;
}

/** The part of the day the music is arranged for, by the day clock. */
function musicPhase(sim: Simulation): DayPhase {
  const length = sim.level.dayLength;
  if (length <= 0 || sim.visit) return 'day';
  const gone = 1 - sim.timeLeft / length;
  const sunset = sim.story ? STORY_SUNSET_SECONDS : length * 0.15;
  if (sim.timeLeft <= sunset) return 'sunset';
  if (gone < 0.12) return 'morning';
  return 'day';
}

/** Seconds a boss's intro holds the day. */
const BOSS_INTRO_SECONDS = 3;

/** Each boss's variation on the boss music: the key it is played in. */
const BOSS_KEYS: Partial<Record<EnemyKind, number>> = {
  gravelmaw: -2,
  lanternroot: 3,
  bellwether: 0,
  snuffer: -5,
  galewing: 5,
  mirelord: -3,
  hollowwarden: -7,
};

/** A line under each boss's name in its intro. */
const BOSS_TITLES: Partial<Record<string, string>> = {
  gravelmaw: 'Old Tenant of the Pit',
  lanternroot: 'The Light That Grew Teeth',
  bellwether: 'It Tolls for Thee, Mostly',
  snuffer: 'Keeper of the Undercroft Dark',
  galewing: 'Rider of the Evening Wind',
  mirelord: 'Sovereign of the Flooded Pool',
  hollowwarden: 'Keeper of the Stopped Hour',
};

/** The first boss to be roused (hunting, hurt or clung to), with where it is. */
function rousedBoss(sim: Simulation): { kind: EnemyKind; x: number; z: number } | null {
  for (const [entity, enemy] of sim.enemies.entries()) {
    if (!ENEMY_SPECS[enemy.kind].boss || enemy.hp <= 0) continue;
    if (!enemy.alert && enemy.hp >= enemy.maxHp && enemy.latched.length === 0) continue;
    const at = sim.transforms.require(entity);
    return { kind: enemy.kind, x: at.x, z: at.z };
  }
  return null;
}

/** How tense the music should be: a boss fight, danger nearby, or an ordinary working day. */
function mood(sim: Simulation): { boss: boolean; intensity: Intensity } {
  let boss = false;
  let danger = false;
  for (const [, enemy] of sim.enemies.entries()) {
    const spec = ENEMY_SPECS[enemy.kind];
    if (spec.attack === 'none' || enemy.hp <= 0) continue;
    const roused = enemy.alert || enemy.latched.length > 0 || enemy.state !== 'roam';
    if (spec.boss && (roused || enemy.hp < enemy.maxHp)) boss = true;
    if (roused) danger = true;
  }
  return { boss, intensity: danger ? 2 : 1 };
}

/**
 * Keeps a finished day's replay: always as the last day played, and as the field's best when
 * the day was a new best (the fastest clear, or the best score).
 */
async function keepReplay(recorder: Recorder, sim: Simulation, mode: ModeId): Promise<void> {
  const log = await recorder.log(
    { level: sim.level.id, difficulty: sim.level.difficulty, mode },
    GAME_VERSION,
  );
  await putReplay(LAST_KEY, log);
  const result = useGameStore.getState().result;
  const best =
    result !== null &&
    (mode === 'lessons'
      ? result.clearTime !== null &&
        (result.previousBest === null || result.clearTime < result.previousBest)
      : result.isBestScore);
  if (best)
    await putReplay(bestKey(log.level, log.difficulty, mode, log.partner !== undefined), log);
}

/** How long a new kind's first try stays up, at most, and the first sunset's warning. */
const KIND_TRY_SECONDS = 40;
/** Frames waited on the other player before the HUD says so. */
const STALL_FRAMES = 30;
const WARNING_SECONDS = 12;

/**
 * The main loop. Each rendered frame it projects the pointer onto the ground, runs
 * the fixed simulation steps that are due, hands their events to the feedback layer,
 * and forwards state to the HUD store, the coach and the soundtrack.
 * While the game is paused, or the briefing is still up, no steps run and no time
 * accumulates. It runs before every other frame callback so meshes read fresh state.
 */
export function GameLoop({ expedition, battle, input, fx, onSwitch }: GameLoopProps): null {
  const surface = expedition.surface;
  const element = useThree((state) => state.gl.domElement);
  const [clock] = useState(() => new FixedClock(SIM_DT, 5 * FAST_FORWARD));
  const [coach] = useState(
    () =>
      new Coach(
        typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
        liveControls,
      ),
  );
  const [headmaster] = useState(() => new Headmaster(surface));
  const frame = useRef(0);
  const pluckWait = useRef(0);
  const introTime = useRef(0);
  const sceneTime = useRef(0);
  const sceneLine = useRef(-1);
  const sceneOf = useRef('');
  const sceneFrom = useRef({ x: 0, z: 0 });
  /** The day whose opening scenes have all been told. */
  const startScenes = useRef<Simulation | null>(null);
  const partsToday = useRef(0);
  // The day's inputs, noted for its replay (every day but the story's and battles).
  const [recorder] = useState(() => {
    const { playMode } = useGameStore.getState();
    // A practice run's replay is not kept (it starts partway through another day). A co-op
    // day's notes both players' inputs.
    const practising = useGameStore.getState().practice !== null;
    return replayable(playMode) && !practising ? new Recorder() : null;
  });
  const [partnerPad] = useState(() => new PartnerPad());
  const stalled = useRef(0);
  /** The Warden's own way to a place tapped on the map (see InputController.walkTo). */
  const walker = useRef(createMover());
  const walkDir = useRef({ x: 0, z: 0 });
  // The guided morning (undefined until the day's first look), kinds already met, a new
  // kind's first try, and the first day's sunset warning.
  const guide = useRef<GuideProgress | null | undefined>(undefined);
  const known = useRef(new Set<SproutKind>());
  const kindTry = useRef<{ kind: Exclude<SproutKind, 'ember'>; shown: number } | null>(null);
  const warned = useRef(false);
  const warnFor = useRef(0);
  const heard = useRef(new Map<number, { alert: boolean; state: string; hp: number }>());
  const cues = useRef(new SoundCues());
  const emitting = useRef<Simulation | null>(null);
  // The field's ambient emitters stop with the day.
  useEffect(() => () => audio.stopEmitters(), []);
  const heaveBeat = useRef(-1);
  const walked = useRef(0);
  const lastSpot = useRef({ x: surface.captainTransform.x, z: surface.captainTransform.z });
  const wasFast = useRef(false);
  // The battle's outcome, once it has been called.
  const decided = useRef<BattleOutcome | null>(null);
  // Starts true if the scene remounts after the day already ended (a settings change).
  const finished = useRef(surface.ended !== null);
  // When the story's sunset began showing in the field (K3), in page time.
  const sunsetAt = useRef<number | null>(null);
  // The splits of the best clear, kept from before this day started.
  const bestSplits = useRef(
    useGameStore.getState().save.bestSplits[splitKey(surface.level.id, surface.level.difficulty)] ??
      null,
  );

  useEffect(() => input.attach(element), [input, element]);

  /** The story's teaching: the guided morning, each new kind, and the first sunset. */
  const storyGuide = (sim: Simulation, seconds: number): void => {
    const store = useGameStore.getState();
    const campaign = store.save.campaign;
    // A returning player may skip the guided morning, even partway through.
    if (campaign.tutorial === 'skipped' && sim.fenceUp) {
      sim.openFence();
      guide.current = null;
    }
    if (guide.current === undefined) {
      guide.current = sim.fenceUp ? newGuide(sim) : null;
      known.current = new Set([
        'ember',
        ...SPROUT_KINDS.filter((kind) => campaign.stock[kind] > 0),
      ]);
    }
    if (guide.current) guide.current = advanceGuide(guide.current, sim, seconds);
    // The step's highlight on the field, from its first moment until it is done (J2).
    const focus = guide.current ? guideFocus(GUIDE_STEPS[guide.current.step], sim) : null;
    guideRing.on = focus !== null;
    if (focus) {
      guideRing.x = focus.x;
      guideRing.z = focus.z;
    }
    // The first of a kind brought in: a short scene, then something to try with it.
    for (const [, worker] of sim.workers.entries()) {
      const kind = worker.kind;
      if (kind === 'ember' || known.current.has(kind)) continue;
      known.current.add(kind);
      if (!store.save.scenesSeen.includes(KIND_SCENES[kind].id)) {
        store.playScene(KIND_SCENES[kind]);
        kindTry.current = { kind, shown: 0 };
        // And a small, safe puzzle to try the new kind on.
        const spot = sim.spawnPractice(kind);
        if (spot) fx.popup('Something to try', spot.x, spot.z, '#bfe6ff');
      }
    }
    if (kindTry.current) {
      const trying = kindTry.current;
      trying.shown += seconds;
      let tried = false;
      for (const [, worker] of sim.workers.entries()) {
        if (worker.kind === trying.kind && worker.state === 'thrown') tried = true;
      }
      if (tried || trying.shown > KIND_TRY_SECONDS) kindTry.current = null;
    }
    // The first day: a gentle warning three minutes before sunset.
    if (campaign.day === 0 && sim.timeLeft <= FIRST_DAY_WARNING && !warned.current) {
      warned.current = true;
      warnFor.current = WARNING_SECONDS;
      audio.speak('ashwick', SUNSET_WARNING);
    }
    warnFor.current = Math.max(0, warnFor.current - seconds);
    if (warnFor.current > 0) {
      store.setGuide({ text: SUNSET_WARNING, step: 0, of: 0, skippable: false });
    } else if (guide.current) {
      const step = guide.current.step;
      const grade = hintGrade(GUIDE_STEPS[step], guide.current.shownFor, coach.touch);
      store.setGuide({
        text: guideText(GUIDE_STEPS[step], liveControls, coach.touch),
        step: step + 1,
        of: GUIDE_STEPS.length,
        skippable: GUIDE_STEPS[step] !== 'open',
        ghost: coach.touch && grade !== 'highlight' ? ghostMove(GUIDE_STEPS[step]) : null,
        grade,
        control: coach.touch ? guideControl(GUIDE_STEPS[step]) : null,
      });
    } else if (kindTry.current) {
      store.setGuide({ text: KIND_TRIES[kindTry.current.kind], step: 0, of: 0, skippable: false });
    } else {
      store.setGuide(null);
    }
  };

  useFrame(({ camera }, delta) => {
    const sim = expedition.active;
    const store = useGameStore.getState();
    // Presses count only while the day runs: any made while it is stopped are thrown away, not
    // saved up, and toggles let go.
    const live = store.phase === 'playing' && !store.paused && !store.briefing && !surface.ended;
    if (!live) input.clearPresses();
    input.live = live;
    // Co-op: the pad the second player joined with (or the last one plugged in) is theirs; the
    // first player keeps the rest.
    const pads = connectedPads();
    const shared = surface.coop
      ? PartnerPad.share(pads, store.partnerPad)
      : { first: pads, partner: null };
    input.pollPads(shared.first, delta);
    input.update(delta);
    // Where the Wardens are on screen, so a touch on one is a gesture rather than a throw. The
    // other Warden counts only in the story (a co-op partner is another player's).
    const ndc = (x: number, z: number) => {
      onScreen.set(x, heightAt(sim.level, x, z) + 0.8, z).project(camera);
      return onScreen.z < 1 ? { x: onScreen.x, y: onScreen.y } : null;
    };
    input.wardenAt = ndc(sim.captainTransform.x, sim.captainTransform.z);
    wardenScreen.on = input.wardenAt !== null;
    if (input.wardenAt) {
      wardenScreen.x = input.wardenAt.x;
      wardenScreen.y = input.wardenAt.y;
    }
    const other = sim.story && !sim.coop ? sim.otherWarden : null;
    input.otherAt = other ? ndc(other.x, other.z) : null;
    // The guided morning's ghost finger: the relic to throw at, or the Warden to hold.
    const show = guide.current ? ghostMove(GUIDE_STEPS[guide.current.step]) : null;
    const point =
      show?.at === 'warden'
        ? input.wardenAt
        : show?.at === 'relic'
          ? relicToThrowAt(sim, ndc)
          : null;
    ghostTarget.on = point !== null;
    if (point) {
      ghostTarget.x = point.x;
      ghostTarget.y = point.y;
    }
    probe.set(input.pointerX, input.pointerY, 0.5).unproject(camera).sub(camera.position);
    // Where the pointer meets the ground: first the flat floor, then the height found there,
    // twice, which settles onto a terrace top or a ramp.
    let t = -camera.position.y / probe.y;
    for (let i = 0; i < 2; i++) {
      const lift = heightAt(
        sim.level,
        camera.position.x + probe.x * t,
        camera.position.z + probe.z * t,
      );
      t = (lift - camera.position.y) / probe.y;
    }
    // Dragging the on-screen whistle button aims relative to the captain instead.
    // So does a gamepad's right stick, which snaps onto a job close to its line (aim assist).
    const aim = input.aimOffset;
    let cursorX = aim ? sim.captainTransform.x + aim.x : camera.position.x + probe.x * t;
    let cursorZ = aim ? sim.captainTransform.z + aim.z : camera.position.z + probe.z * t;
    // A tap on the map sends the Warden walking to the ground under it, or takes away the
    // plan pin it lands on; a press held there drops one (L5).
    const mapX = camera.position.x + probe.x * t;
    const mapZ = camera.position.z + probe.z * t;
    if (input.takeTap()) {
      const on = pinAt(store.dayPlan, mapX, mapZ);
      if (on >= 0) {
        store.setDayPlan(store.dayPlan.filter((_, i) => i !== on));
        audio.play('mapIn');
      } else {
        const spot = sim.nav.nearestWalkable(mapX, mapZ);
        input.walkTo = spot;
        walker.current = createMover();
      }
    }
    // Pins are for the field above: down in a cave a held press does nothing.
    if (input.takeHold() && !expedition.below) {
      store.setDayPlan(dropPin(store.dayPlan, Math.round(mapX), Math.round(mapZ)));
      audio.play('mapOut');
    }
    if (input.padOwnsAim && input.aimAssist && live) {
      const from = sim.captainTransform;
      const snapped = assistAim(
        from,
        { x: cursorX, z: cursorZ },
        jobSpots(sim),
        CAPTAIN.cursorRange,
      );
      cursorX = snapped.x;
      cursorZ = snapped.z;
    }

    if (store.endRequested) {
      useGameStore.setState({ endRequested: false });
      if (!surface.ended) {
        // Called from below: everyone comes back up first, with whatever the caves gave.
        const floors = expedition.comeUp();
        for (let i = 0; i < floors; i++) recorder?.event('up');
        if (floors > 0) onSwitch(expedition.active);
        surface.endNow();
        recorder?.event('end');
      }
    }
    if (store.paused || store.briefing) {
      audio.setWhistle(false);
      return;
    }
    // A story scene (J12): told while the day goes on. Each line stays a while (a tap on it moves
    // it on), and walking away from where it started skips the rest.
    if (store.scene) {
      const line = store.scene.scene.lines[store.scene.line];
      if (sceneLine.current !== store.scene.line || sceneOf.current !== store.scene.scene.id) {
        if (sceneOf.current !== store.scene.scene.id) {
          sceneFrom.current = { x: sim.captainTransform.x, z: sim.captainTransform.z };
        }
        sceneLine.current = store.scene.line;
        sceneOf.current = store.scene.scene.id;
        sceneTime.current = 0;
        audio.speak(line.who, line.text);
      }
      sceneTime.current += Math.min(delta, 0.25);
      const walked = Math.hypot(
        sim.captainTransform.x - sceneFrom.current.x,
        sim.captainTransform.z - sceneFrom.current.z,
      );
      if (walked > SCENE_WALK_AWAY) store.endScene();
      else if (sceneTime.current > (line.seconds ?? LINE_SECONDS)) store.nextSceneLine();
    } else {
      sceneLine.current = -1;
      sceneOf.current = '';
      // The story's beats at the start of a day: a section's first day opens with its scene,
      // and the morning after the Hollow Warden took a section back (L10) with the news.
      if (sim.story && sim === surface && startScenes.current !== sim) {
        const section = store.save.campaign.section;
        const opening = openingScene(section);
        const taken = sectionById(store.save.campaign.twist ?? '');
        // A section finished since (F2): its ending, the morning after, wherever this is.
        const ending = CAMPAIGN_SECTIONS.map((s) =>
          sectionFinishedOn(store.save.campaign, s.id) !== null ? endingScene(s.id) : null,
        ).find((scene) => scene && !store.save.scenesSeen.includes(scene.id));
        if (opening && !store.save.scenesSeen.includes(opening.id)) store.playScene(opening);
        else if (taken && !store.save.scenesSeen.includes('twist')) {
          store.playScene(twistScene(taken.name));
        } else if (ending) store.playScene(ending);
        else startScenes.current = sim;
      }
    }
    // A boss's intro: the day waits while it is shown; any press of the interact key, the
    // whistle or a click ends it early.
    if (store.bossIntro) {
      // Capped, so one slow frame never skips the intro altogether.
      introTime.current += Math.min(delta, 0.1);
      if (introTime.current > BOSS_INTRO_SECONDS || input.takeInteract() || input.held('whistle')) {
        store.showBossIntro(null);
      }
      audio.setWhistle(false);
      return;
    }
    const roused = rousedBoss(sim);
    if (roused && !store.save.bossIntros.includes(sim.level.id)) {
      introTime.current = 0;
      const spec = ENEMY_SPECS[roused.kind];
      store.showBossIntro({
        field: sim.level.id,
        kind: roused.kind,
        name: spec.name,
        title: BOSS_TITLES[roused.kind] ?? '',
        x: roused.x,
        z: roused.z,
      });
      audio.play('bossSting');
      audio.sting('boss');
      audio.playMusic('boss');
      return;
    }
    // Fast-forward waits for a moment when nothing needs the player.
    input.fastAllowed = fastAllowed(sim.countWorkers());
    const fast = input.fast && !sim.ended;
    if (fast !== wasFast.current) {
      audio.play(fast ? 'fastOn' : 'fastOff');
      wasFast.current = fast;
    }
    const before = sim.timeLeft;
    const delivered = sim.stats.deliveryTimes.length;
    // During hit-stop the world holds its breath: no steps run and no time is saved up.
    const steps = fx.hitstop > 0 ? 0 : clock.advance(delta * (fast ? FAST_FORWARD : 1));
    fx.listenerX = sim.captainTransform.x;
    fx.clock = performance.now() / 1000;
    fx.listenerZ = sim.captainTransform.z;
    audio.setListener(sim.captainTransform.x, sim.captainTransform.z);
    // The place being played's ambient emitters, placed from its own features.
    if (emitting.current !== sim) {
      emitting.current = sim;
      heard.current.clear();
      const all = ambientEmitters(sim.level);
      audio.startEmitters(nearestEmitters(all, sim.captainTransform.x, sim.captainTransform.z));
    }
    // A crew sent in one gesture (L1): a double press on a haul, or a press held still on it.
    // Read before the steps, so the press that asked throws no more. Noted for the replay; not
    // offered online, where only the inputs go between the browsers.
    const ask = store.online ? null : input.takeCrew();
    if (ask) {
      const sent = sim.sendCrew(ask === 'crewFull');
      recorder?.event(ask);
      if (sent > 0) {
        audio.play('select');
        fx.popup(
          tr(ask === 'crewFull' ? 'crew.full' : 'crew.sent', { n: sent }),
          sim.captainTransform.x,
          sim.captainTransform.z,
          '#c8f0a0',
        );
      }
    }
    let switched = false;
    const stepStart = performance.now();
    for (let i = 0; i < steps && !sim.ended; i++) {
      const sample = input.sample(cursorX, cursorZ);
      // Walking by themself to a place tapped on the map, until there or taken over.
      const goal = input.walkTo;
      if (goal) {
        const from = sim.captainTransform;
        if (Math.hypot(goal.x - from.x, goal.z - from.z) < WALK_ARRIVE) {
          input.walkTo = null;
        } else {
          steerTo(sim.nav, walker.current, sim.anchor, goal.x, goal.z, SIM_DT, walkDir.current);
          sample.moveX = walkDir.current.x;
          sample.moveZ = walkDir.current.z;
          if (input.tactical) {
            sample.cursorX = from.x + walkDir.current.x * 3;
            sample.cursorZ = from.z + walkDir.current.z * 3;
          }
        }
      }
      const online = store.online;
      if (online && battle && sim === surface) {
        // Online: this side's input is decided a few steps ahead and sent; a step is played
        // only once the other side's input for it is here, on both fields at once.
        online.lockstep.submit(sample);
        if (!online.lockstep.ready()) {
          stalled.current++;
          break;
        }
        stalled.current = 0;
        const both = online.lockstep.take();
        sim.step(both.mine);
        battle.stepRival(both.theirs);
        online.lockstep.check(() =>
          online.host ? battleHash(sim, battle.rival) : battleHash(battle.rival, sim),
        );
      } else {
        const partner = sim.partnerWarden;
        const raw = partner ? partnerPad.sample(shared.partner, partner.x, partner.z) : undefined;
        // Recorded days are played on the log's grid, so the log replays them exactly.
        const first = recorder ? recorder.input(sample) : sample;
        const second = raw && recorder ? recorder.partner(raw) : raw;
        sim.step(first, second);
      }
      // The rival keeps pace step by step, and the battle is called the moment it is won.
      if (battle && sim === surface && !surface.ended) {
        battle.advance(1);
        const outcome = battle.decide(surface);
        if (outcome) {
          decided.current = outcome;
          surface.ended = 'decided';
        }
      }
      for (const event of sim.events) {
        fx.handle(event);
        // Someone held by a boss is found (I8): their name over them, big.
        if (event.type === 'found') {
          const who = sim.castaways[event.amount];
          if (who)
            fx.popup(
              say('field.found', { name: CASTAWAYS[who.id].name }),
              event.x,
              event.z,
              '#bfe6ff',
              true,
            );
        }
      }
      if (sim === surface) headmaster.events(sim.events);
      // Below: a cave that is finished, or a Warden who fell there, settles the visit.
      if (expedition.below) {
        const was = expedition.active;
        expedition.settle();
        if (expedition.active !== was) {
          switched = true;
          break;
        }
      }
    }
    recordSteps(performance.now() - stepStart, steps);
    // Online news for the HUD: waiting on the other side, out of step, or left.
    const session = store.online;
    if (session) {
      store.setNetStatus(
        session.lockstep.left
          ? 'The other player has left.'
          : session.lockstep.desync !== null
            ? 'Out of step with the other player: the result may differ on their screen.'
            : stalled.current > STALL_FRAMES
              ? 'Waiting for the other player…'
              : null,
      );
    }
    // Sound as information (K2): a crew lifting its haul, one left idle, one in peril.
    if (steps > 0) cues.current.update(sim);
    // The beasts, heard: a call when one notices you, its tell as it winds up, a yelp when hurt,
    // and now and then an idle grumble.
    if (steps > 0) {
      for (const [entity, enemy] of sim.enemies.entries()) {
        if (enemy.shape || enemy.kind === 'mound' || enemy.kind === 'rootknot') continue;
        const at = sim.transforms.require(entity);
        const was = heard.current.get(entity);
        if (was) {
          if (enemy.alert && !was.alert) audio.creature(enemy.kind, 'alert', at);
          if (enemy.state === 'windup' && was.state !== 'windup')
            audio.creature(enemy.kind, 'tell', at);
          if (enemy.hp < was.hp - 4 && enemy.hp > 0) audio.creature(enemy.kind, 'hurt', at);
          if (enemy.hp <= 0 && was.hp > 0) audio.creature(enemy.kind, 'death', at);
        }
        if (!enemy.alert && enemy.hp > 0 && Math.random() < 0.0015)
          audio.creature(enemy.kind, 'idle', at);
        heard.current.set(entity, { alert: enemy.alert, state: enemy.state, hp: enemy.hp });
      }
    }
    fx.update(delta);
    if (switched) {
      audio.play('doorOpen');
      onSwitch(expedition.active);
      return;
    }
    // Each relic home is announced by name, and logged in the Field Guide by the save.
    for (let i = delivered; i < sim.stats.treasuresCollected.length; i++) {
      const id = sim.stats.treasuresCollected[i];
      const spawn = sim.level.treasures.find((t) => t.id === id);
      const relic = relicFor(sim.level.id, id, spawn?.variant);
      fx.popup(relic.name, sim.level.kiln.x, sim.level.kiln.z - 3, '#fff2c8');
      headmaster.relic(relic);
      // A Clock part home in the story: a sting and a word, and the day goes on. It is fitted
      // to the Great Clock at the home base, after the day.
      if (sim.story && currentSection(store.save.campaign).parts.includes(id)) {
        partsToday.current++;
        fx.popup(
          'A Clock part! It goes on the Clock tonight.',
          sim.level.kiln.x,
          sim.level.kiln.z - 5,
          '#ffe2a0',
          true,
        );
        audio.sting('part');
      }
    }
    // Each Sunshard home is compared with the same shard on the best story clear (surface only).
    const splits = sim === surface && store.playMode === 'lessons';
    for (let i = delivered; splits && i < sim.stats.deliveryTimes.length; i++) {
      const best = bestSplits.current?.[i];
      if (best === undefined) continue;
      const diff = sim.stats.deliveryTimes[i] - best;
      const { x, z } = sim.level.kiln;
      fx.popup(
        `${diff <= 0 ? '−' : '+'}${Math.abs(diff).toFixed(1)}s`,
        x - 2,
        z + 2,
        diff <= 0 ? '#7dff9a' : '#ff8a7a',
      );
      store.setSplit(diff);
    }
    audio.setWhistle(sim.captainState.whistleRadius > 0 && !sim.ended);
    if (before > LAST_CALL_SECONDS && sim.timeLeft <= LAST_CALL_SECONDS) audio.play('warning');
    // In the story the sun sets on whoever is still out: the minute before is called aloud.
    if (store.playMode === 'campaign' && before > SUNSET_CALL && sim.timeLeft <= SUNSET_CALL) {
      audio.play('warning');
      store.say({
        text: 'The sun is going down! Whistle everyone in and get them to the Kiln or a lit beacon.',
        mood: 'alarm',
      });
    }
    if (sim.timeLeft <= TICKING_SECONDS && Math.ceil(before) !== Math.ceil(sim.timeLeft)) {
      audio.play('tick');
    }

    // Footsteps, by distance walked rather than by time, so they keep pace with the Warden.
    const spot = sim.captainTransform;
    // A plan pin the Warden reaches is done (L5). Read afresh: a pin may have dropped this frame.
    const plan = useGameStore.getState().dayPlan;
    if (plan.length > 0 && !expedition.below) store.setDayPlan(pinsLeft(plan, spot.x, spot.z));
    const stride = Math.hypot(spot.x - lastSpot.current.x, spot.z - lastSpot.current.z);
    lastSpot.current.x = spot.x;
    lastSpot.current.z = spot.z;
    // A knock-back is not a step.
    if (stride < 1) walked.current += stride;
    if (walked.current > STRIDE) {
      walked.current = 0;
      audio.play('step', { gain: 0.8 });
    }

    if (surface.ended) {
      if (!finished.current) {
        // The story's sunset is shown in the field first (K3): who is safe, who is left.
        const showSunset =
          store.playMode === 'campaign' &&
          !expedition.below &&
          surface.workers.size > 0 &&
          (surface.ended === 'timeUp' || surface.ended === 'endedEarly');
        if (showSunset) {
          if (sunsetAt.current === null) {
            sunsetAt.current = performance.now();
            audio.play('dayEnd');
            store.setSunset([...sunsetFates(store.save.campaign, surface)]);
          }
          const shown = useGameStore.getState().sunset;
          if (shown && !shown.skip && performance.now() - sunsetAt.current < SUNSET_SHOW_MS) return;
        }
        finished.current = true;
        if (!showSunset) audio.play('dayEnd');
        let outcome = decided.current ?? undefined;
        if (battle && !outcome) {
          // Sunset, or the Warden or squad lost, is judged as it stands. Ending the day early
          // from the pause menu concedes.
          const race = battle.race(surface);
          outcome = (surface.ended !== 'endedEarly' && battle.decide(surface)) || {
            mode: battle.mode,
            outcome: 'lost',
            you: race.you,
            rival: race.rival,
            unit: race.unit,
            reason: 'You ended the day early, and conceded.',
          };
        }
        if (battle) store.setRace(battle.race(surface));
        store.finishDay(surface, surface.ended, expedition.haul, outcome);
        if (recorder) void keepReplay(recorder, surface, store.playMode);
      }
      return;
    }

    const secret = sim.level.secret;
    const atDoor =
      secret !== undefined && Math.hypot(spot.x - secret.x, spot.z - secret.z) < SECRET_RANGE;
    store.setNearSecret(atDoor);
    // The way down (on the surface) and the way back up (where the Warden arrived below).
    const descent = wayDownNear(sim.level, spot.x, spot.z) ?? undefined;
    const atStair =
      descent !== undefined && Math.hypot(spot.x - descent.x, spot.z - descent.z) < SECRET_RANGE;
    const start = sim.level.captain;
    const atAscent =
      expedition.below && Math.hypot(spot.x - start.x, spot.z - start.z) < SECRET_RANGE;
    if (atStair && store.nearDescent === null) audio.play('beaconLit');
    store.setNearDescent(atStair && descent ? descent.to : null);
    store.setNearAscent(atAscent);
    // Zooming out past play's end jumps to the map (and back in, back down): heard as a jump.
    if (input.tactical !== store.mapView) audio.play(input.tactical ? 'mapOut' : 'mapIn');
    store.setMapView(input.tactical);
    // The story's own actions: switch Warden, split the squad, spray.
    if (sim.story) {
      if (input.take('switchWarden')) {
        // A Warden sent walking from the map keeps going when the other is taken up.
        const leaving = input.walkTo;
        const arriving = sim.otherGoal;
        if (sim.switchWarden()) {
          audio.play(sim.activeWarden === 1 ? 'voiceFern' : 'voiceFirst');
          sim.otherGoal = leaving;
          input.walkTo = arriving;
          walker.current = createMover();
        }
      }
      if (input.take('splitSquad')) {
        const sent = sim.splitSquad();
        if (sent > 0) fx.popup(`${sent} sent to the other Warden`, spot.x, spot.z, '#bfe6ff');
      }
      // The field camera: what it would photograph, and a photo when asked.
      if (sim.tick % 10 === 0) {
        // Offered only while that kind still has photos worth taking.
        const target = photoTarget(sim);
        const kind = target === NO_ENTITY ? null : sim.enemies.require(target).kind;
        const got = kind
          ? [...(store.save.campaign?.photos?.[kind] ?? []), ...(sim.photos[kind] ?? [])]
          : [];
        store.setNearPhoto(kind && PHOTO_GOALS.some((goal) => !got.includes(goal)) ? kind : null);
      }
      if (input.take('photo')) {
        const shot = takePhoto(sim);
        if (shot) {
          audio.play('select');
          const name = ENEMY_SPECS[shot.kind].name;
          const met = shot.goals.map((goal) => tr(`photo.goal.${goal}` as MessageKey)).join(', ');
          fx.popup(
            met ? tr('photo.new', { name, goals: met }) : tr('photo.again', { name }),
            spot.x,
            spot.z,
            '#fff2c8',
          );
        }
      }
    }
    // Sorting the squad by kind: noted for the replay, as it is not an input.
    if (input.take('sortSquad')) {
      sim.sortSquad();
      recorder?.event('sort');
    }
    // Sprays: the story's, or a field's own. Noted for the replay, as they are not inputs.
    if (input.take('emberbrew') && sim.sprayEmberbrew()) {
      recorder?.event('emberbrew');
      fx.popup('Emberbrew!', spot.x, spot.z, '#ff9a5a');
    }
    if (input.take('stillwater') && sim.sprayStillwater()) {
      recorder?.event('stillwater');
      fx.popup('Stillwater!', spot.x, spot.z, '#9ad0ff');
    }
    const pressed = input.takeInteract();
    // The story's Kiln: Sproutlings wait inside it, called out and sent in by the Warden standing
    // at it, from the HUD's Kiln panel or (a press of the action key) ten at a time.
    const atKiln = sim.story && sim.atKiln();
    store.setNearKiln(atKiln);
    const sprouts = sim.story ? sproutsNear(sim) : 0;
    store.setNearSprouts(sprouts);
    for (const order of store.takeKilnOrders()) {
      if (order.type === 'pluck') {
        const picked = sim.story ? pluck(sim, Infinity) : 0;
        if (picked > 0) audio.play('pluck');
        continue;
      }
      if (!sim.story || !atKiln) continue;
      const moved = order.type === 'in' ? sim.sendIn() : sim.callOut(order.count, order.kind);
      if (moved > 0) {
        audio.play(order.type === 'in' ? 'rescued' : 'pluck');
        fx.popup(
          order.type === 'in' ? `${moved} into the Kiln` : `${moved} called out`,
          sim.level.kiln.x,
          sim.level.kiln.z,
          '#ffe2a0',
        );
      }
    }
    // The Observatory's telescope: look through it and hidden treasure appears.
    const scope = sim.level.telescope;
    const atScope =
      scope !== undefined &&
      !sim.telescopeAimed &&
      Math.hypot(spot.x - scope.x, spot.z - scope.z) < SECRET_RANGE;
    store.setNearTelescope(atScope);
    if (atScope && pressed) {
      sim.aimTelescope();
      fx.popup('Something glints out there…', scope.x, scope.z, '#9ad0ff');
      return;
    }
    // Sprouts in reach come first: a press plucks the nearest, and holding the key sweeps through
    // a whole patch, one after another.
    pluckWait.current = Math.max(0, pluckWait.current - delta);
    if (
      sprouts > 0 &&
      !atDoor &&
      !atStair &&
      !atAscent &&
      (pressed || (input.held('interact') && pluckWait.current === 0))
    ) {
      if (pluck(sim) > 0) {
        pluckWait.current = PLUCK_INTERVAL;
        audio.play('pluck');
      }
    } else if (atKiln && pressed && !atDoor && !atStair && !atAscent) {
      // Ten of the kind in hand, or of any kind when none of it are inside.
      const inHand = sim.kilnCounts()[sim.selected] > 0 ? sim.selected : undefined;
      const moved = sim.callOut(KILN_CALL, inHand);
      if (moved > 0) {
        audio.play('pluck');
        fx.popup(`${moved} called out`, sim.level.kiln.x, sim.level.kiln.z, '#ffe2a0');
      }
    } else if (pressed) {
      if (atDoor) {
        audio.play('knock');
        store.openPoker();
      } else if (atStair) {
        const why = expedition.blocked();
        if (why) {
          fx.popup(why, spot.x, spot.z, '#ffd0a0');
        } else if (expedition.descend()) {
          recorder?.event('down');
          audio.play('doorOpen');
          onSwitch(expedition.active);
          return;
        }
      } else if (atAscent) {
        expedition.ascend();
        recorder?.event('up');
        audio.play('doorOpen');
        onSwitch(expedition.active);
        return;
      }
    }

    // Crews chant as they carry, in time with each other: one "heave-ho" for the nearest haul
    // on the move, on a shared beat.
    const beat = Math.floor((sim.tick * SIM_DT) / HEAVE_SECONDS);
    if (beat !== heaveBeat.current) {
      heaveBeat.current = beat;
      let nearest = HEAVE_RANGE;
      let crew: SproutKind | null = null;
      let full = 0;
      for (const [entity, haul] of sim.carryables.entries()) {
        if (!haul.moving || haul.carriers.length === 0) continue;
        const at = sim.transforms.require(entity);
        const dist = Math.hypot(at.x - spot.x, at.z - spot.z);
        if (dist < nearest) {
          nearest = dist;
          crew = sim.workers.require(haul.carriers[0]).kind;
          full = haul.carriers.length / Math.max(1, haul.maxCarriers);
        }
      }
      // The carry chant (L13): heard only near the Warden, louder and higher as the crew fills.
      if (crew)
        audio.voice(crew, 'heave', {
          gain: (1 - nearest / HEAVE_RANGE) * (0.55 + 0.45 * full),
          pitch: 0.92 + 0.25 * full,
        });
    }

    frame.current++;
    if (battle && frame.current % HUD_INTERVAL_FRAMES === 0) store.setRace(battle.race(surface));
    if (frame.current % HUD_INTERVAL_FRAMES === 0 || sim.entityVersion !== store.entityVersion) {
      store.publish(
        sim,
        expedition.below ? { name: sim.level.name, timeLeft: surface.timeLeft } : null,
      );
    }
    if (frame.current % HUD_INTERVAL_FRAMES === 0) {
      const seconds = steps * SIM_DT * HUD_INTERVAL_FRAMES;
      // Ashwick and the Headmaster watch the surface; below, the Warden is on their own.
      if (sim === surface) {
        store.setHint(store.settings.hints ? coach.update(sim, seconds) : null);
        // A graded tip's ring, before it is said in words (J2).
        coachRing.on = store.settings.hints && coach.ring !== null;
        if (coach.ring) {
          coachRing.x = coach.ring.x;
          coachRing.z = coach.ring.z;
        }
        if (sim.story) storyGuide(sim, seconds);
        const line = headmaster.update(seconds);
        if (line && store.settings.commentary) store.say(line);
        const sights = spotted(sim);
        if (sights.length > 0) store.noteRareSights(sights);
      }
      const { boss, intensity } = mood(sim);
      audio.playMusic(boss ? 'boss' : sim.level.theme);
      const fight = rousedBoss(sim);
      if (fight) {
        const phase =
          [...sim.enemies.entries()].find(([, e]) => e.kind === fight.kind)?.[1].phase ?? 0;
        audio.setBossMusic(BOSS_KEYS[fight.kind] ?? 0, phase);
      }
      audio.setMusicMood(intensity, sim.timeLeft <= LAST_CALL_SECONDS);
      // The music follows the day: a morning arrangement, the working day, then sunset.
      audio.setDayPhase(musicPhase(sim));
    }
  }, -1);

  return null;
}
