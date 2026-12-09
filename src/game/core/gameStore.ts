import { CASTAWAYS } from '../story/castaways';
import type { DeathCause } from '../workers/squad';
import type { GhostMove, HintGrade } from '../story/guide';
import { create } from 'zustand';
import { GEAR_ICON } from '../captain/gear';
import { evaluateDay, type ScoreBreakdown } from '../dandori/scoring';
import { grantAchievement, unlockAchievements } from '../progression/achievements';
import {
  bestClearTime,
  modeBest,
  storyCleared,
  discover,
  emptySave,
  loadSaveChecked,
  markPosted,
  queueForBoard,
  runKey,
  recordDay,
  writeSave,
  type DayRecord,
  type SaveData,
} from '../save/saveManager';
import { damageTaken, wardenWeakness } from '../enemies/combat';
import { ENEMY_SPECS } from '../enemies/enemyKinds';
import type { DayEnd, Simulation } from '../simulation/Simulation';
import { bonusParts, defineLevel, LEVELS, levelById, registerLevel } from '../world/level';
import type { Line } from '../story/headmaster';
import type { Haul } from '../simulation/expedition';
import { makeChallengeRun, makeTimeRun, type RunEntry } from '../leaderboard/runCode';
import {
  isBattle,
  isChallenge,
  scoreChallenge,
  type BattleId,
  type ChallengeScore,
  type ModeId,
} from '../modes/modes';
import { challengeFacts, liveChallenge, type LiveChallenge } from '../modes/facts';
import type { BattleOutcome, RaceSnapshot, RivalLevel } from '../modes/battle';
import { tallyDay, type DayTally } from '../dandori/tally';
import {
  campaignEnding,
  dayField,
  newCampaign,
  sectionOpen,
  setOff,
  settleDay,
  switchSection,
  togglePin,
  type CampaignReport,
  type CampaignState,
  type StoryDifficulty,
  type SunsetFate,
} from '../campaign/campaign';
import type { PlanPin } from '../commands/plan';
import { sectionById } from '../campaign/sections';
import type { SupplyId } from '../campaign/homeBase';
import { dayFeats } from '../progression/feats';
import { GAME_VERSION } from './changelog';
import type { SproutKind } from '../workers/sprouts';
import { CHAIN, SIM_DT, TWIN } from './config';
import { twinStyle } from '../world/twins';
import { penaltyPerLoss, type Difficulty } from './difficulty';
import { ReplayRun, type DayLog } from '../replay/replay';
import { Lockstep, type Transport } from '../net/lockstep';
import type { Scene } from '../story/scenes';
import { encodeTrack, TRACK_EVERY } from '../modes/timeAttack';
import { splitKey } from '../save/saveManager';
import { t } from '../../i18n/i18n';
import { rareSightName } from '../rendering/rareSights';
import {
  loadSettings,
  newPlayerId,
  writeSettings,
  DEFAULT_SETTINGS,
  type Settings,
} from './settings';

/** Phones and tablets start at medium graphics; they can raise it in Settings. */
function deviceDefaults(): Settings {
  try {
    return {
      ...DEFAULT_SETTINGS,
      graphics: window.matchMedia('(pointer: coarse)').matches
        ? 'medium'
        : DEFAULT_SETTINGS.graphics,
      // A player who asked their system for less motion starts with it here too.
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  } catch {
    // No window (tests): use the plain defaults.
  }
  return DEFAULT_SETTINGS;
}

/** Screens reachable from the main menu. */
export type MenuScreen =
  | 'menu'
  | 'camp'
  | 'homeBase'
  | 'ledger'
  | 'secrets'
  | 'map'
  | 'challenges'
  | 'battles'
  | 'achievements'
  | 'settings'
  | 'wardrobe'
  | 'journal'
  | 'guide'
  | 'leaderboard'
  | 'players';

/** The screen a day of a mode is chosen from, and returned to. */
export function screenFor(mode: ModeId): MenuScreen {
  if (mode === 'campaign') return 'camp';
  if (mode === 'lessons') return 'map';
  return isBattle(mode) ? 'battles' : 'challenges';
}
export type GamePhase = MenuScreen | 'story' | 'playing' | 'results' | 'replay';

export type PhotoFilter = 'none' | 'warm' | 'cool' | 'mono' | 'sepia' | 'vivid';

export interface PhotoSettings {
  filter: PhotoFilter;
  /** A shallow depth of field: the top and bottom of the picture blurred, as a tilt-shift. */
  depth: boolean;
  /** Sproutlings hop and cheer for the camera. */
  cheer: boolean;
}

/** The CSS filter for each photo filter: used on screen and baked into the saved picture. */
export const PHOTO_FILTERS: Record<PhotoFilter, string> = {
  none: 'none',
  warm: 'sepia(0.25) saturate(1.25) hue-rotate(-8deg)',
  cool: 'saturate(1.1) hue-rotate(18deg) brightness(1.04)',
  mono: 'grayscale(1) contrast(1.1)',
  sepia: 'sepia(0.85) contrast(1.05)',
  vivid: 'saturate(1.6) contrast(1.08)',
};

/** Low-frequency copy of simulation state for the HUD. */
/** An order at the Kiln: call Sproutlings out (of one kind, or any), or send the squad in. */
export type KilnOrder =
  | { type: 'call'; count: number; kind?: SproutKind }
  | { type: 'in' }
  /** Pluck every sprout in the Warden's reach (a tap, for touch screens). */
  | { type: 'pluck' };

export interface HudSnapshot {
  /**
   * Escort (J1a): whether the relic has set off, how far home it has come (percent), and how
   * long it has lain unlifted since.
   */
  escort: { started: boolean; distance: number; down: number } | null;
  /** Escort's second form (J1a): the guest's name, errand, hearts, and why they are held up. */
  guest: {
    who: string;
    errand: string;
    hp: number;
    held: 'waiting' | 'warden' | 'beast' | 'studying' | null;
  } | null;
  timeLeft: number;
  /** Seconds since the day began: the clock shown on a day with no clock of its own. */
  elapsed: number;
  /** Ids of the treasures home so far today. */
  treasureIds: readonly string[];
  squad: number;
  idle: number;
  working: number;
  total: number;
  treasureValue: number;
  treasuresCollected: number;
  treasuresTotal: number;
  /** Ranked bonus taken so far, and how much the lesson has: twin pairs on time, Dewglass whole. */
  bonusGot: number;
  bonusOf: number;
  /** Glowcaps brought home so far, and how many the lesson grows: extra, never ranked. */
  glowcapsGot: number;
  glowcapsOf: number;
  captainHp: number;
  /** The most health the Warden can have today. */
  captainMaxHp: number;
  /** Story only: the Warden's gear, as its icons. */
  gear: string;
  /** Story only: sprays in hand, seconds of Emberbrew left, and which Warden is played (or null). */
  items: { emberbrew: number; stillwater: number };
  brew: number;
  warden: number | null;
  boss: BossSnapshot | null;
  /** Seconds ahead (negative) or behind (positive) the best clear at the last delivery, or null. */
  split: number | null;
  chain: number;
  /** Sproutlings in the squad by kind, and the kind the Warden throws next. */
  squadKinds: Record<SproutKind, number>;
  selected: SproutKind;
  /** Throwing whoever stands nearest, whatever their kind; and the squad walking sorted by kind. */
  throwAny: boolean;
  sorted: boolean;
  /** Story: Sproutlings waiting in the Kiln, by kind. */
  kilnStock: Record<SproutKind, number>;
  /** How many Sproutlings the field holds today (fewer early in the story). */
  fieldLimit: number;
  /** The cave the Warden is in, by name, or null on the surface (whose clock is then stopped). */
  below: string | null;
  /** In a challenge: the score so far and the next medal. */
  challenge: LiveChallenge | null;
  /** Twin pairs with one half home and the other still out, and the seconds left to match it. */
  twins: { letter: string; colour: string; shape: string; left: number }[];
}

export interface BossIntro {
  /** The field it was shown on, and the boss. */
  field: string;
  kind: string;
  name: string;
  title: string;
  x: number;
  z: number;
}

export interface BossSnapshot {
  name: string;
  /** Remaining health, 0 to 1. */
  health: number;
  /** 'open' while it takes full damage, 'armoured' while it takes reduced damage, 'shielded' while it takes none. */
  guard: 'open' | 'armoured' | 'shielded' | 'dark';
  /** Health fractions where its phases begin, highest first, and the phase it is in. */
  phases: readonly number[];
  phase: number;
  /** The one kind that truly hurts it right now, for a boss like the Hollow Warden. */
  weakTo: SproutKind | null;
}

export interface DayResult {
  reason: DayEnd;
  score: ScoreBreakdown;
  treasuresCollected: number;
  treasuresTotal: number;
  isBestScore: boolean;
  /** True when this day opened the next lesson for the first time. */
  unlockedNext: boolean;
  /** True the first time the lesson is finished at all: its journal entry is new. */
  firstClear: boolean;
  /** Seconds of the day used. */
  elapsed: number;
  /** Clear time of this day when every shard came home, and the record it was measured against. */
  clearTime: number | null;
  previousBest: number | null;
  /** Time Attack: when each Sunshard came home today, and on the fastest clear before today. */
  splits: readonly number[];
  previousSplits: readonly number[] | null;
  bestChain: number;
  /** Sproutlings on the field and hauls home, every five seconds of the day. */
  timeline: { field: readonly number[]; home: readonly number[] };
  /** Relics brought up from caves on the way: for the Field Guide, not the rank. */
  caveRelics: number;
  /** The day as a leaderboard run, or null when it cannot be posted. */
  run: RunEntry | null;
  /** The day taken apart: required and optional treasure, and the squad. */
  tally: DayTally;
  enemiesDefeated: number;
  workersAlive: number;
  /** Sproutlings lost, by what took them (J6). */
  lostTo: Record<DeathCause, number>;
  /** Ids of achievements earned by this day. */
  achievements: string[];
  difficulty: Difficulty;
  mode: ModeId;
  /** A challenge's score by its rule, and its medal. */
  challenge: ChallengeScore | null;
  /** A battle's outcome. */
  battle: BattleOutcome | null;
  /** The story's day count after this day, and relics recovered for the first time today. */
  storyDay: number;
  newRelics: number;
  /** A story day: what it did to the expedition. */
  campaign: CampaignReport | null;
}

interface GameStore {
  phase: GamePhase;
  /** Id of the lesson being played or last played. */
  levelId: string;
  /** Difficulty of the day being played, fixed when it starts. */
  playDifficulty: Difficulty;
  /** How the day is being played: the story, a challenge or a battle. */
  playMode: ModeId;
  /** How hard the rival in a battle is. */
  rival: RivalLevel;
  /** Incremented for every new day so the scene builds a fresh simulation. */
  runId: number;
  /** Set by "End the day now": the game loop ends the day on its next frame. */
  endRequested: boolean;
  /** While true the simulation does not advance and the pause menu shows. */
  paused: boolean;
  /** While true the day has not begun: the briefing is showing over the field. */
  briefing: boolean;
  /** Proctor Ashwick's current line of advice, or null. */
  hint: string | null;
  /** The guided morning's prompt, or a kind's first try, while one is up. */
  guide: {
    text: string;
    step: number;
    of: number;
    skippable: boolean;
    /** How a phone's ghost finger shows the step, if it has a move to show. */
    ghost?: GhostMove | null;
    /** How far the step's graded hint has come (J2); a line with none is shown at once. */
    grade?: HintGrade;
    /** A phone control the step is done with, to glow from the first moment: stick or button. */
    control?: 'stick' | 'action' | null;
  } | null;
  setGuide: (guide: GameStore['guide']) => void;
  /**
   * The story's sunset shown in the field (K3): each Sproutling out there and how it fares,
   * shown for a moment before the day's card. `skip` once the player has tapped on.
   */
  sunset: { fates: readonly (readonly [number, SunsetFate])[]; skip: boolean } | null;
  /**
   * The story day just played, to watch again on its card (L6): the Warden's path, (x, z) every
   * `every` seconds, and when each haul came home.
   */
  dayPath: { track: readonly number[]; every: number; deliveries: readonly number[] } | null;
  /** The day's plan (L5): up to three numbered pins dropped on the map, for this day only. */
  dayPlan: readonly PlanPin[];
  setDayPlan: (plan: readonly PlanPin[]) => void;
  setSunset: (fates: readonly (readonly [number, SunsetFate])[]) => void;
  /** Whether the day just ended had its sunset shown in the field, for the day's card. */
  sunsetShown: boolean;
  skipSunset: () => void;
  /** The Headmaster's latest remark; `id` changes with every new one. */
  sprocket: (Line & { id: number }) | null;
  /** True while the Warden stands at the little door. */
  nearSecret: boolean;
  /** Story: the Warden stands at the Kiln, where Sproutlings are called out and sent in. */
  nearKiln: boolean;
  /** Story: sprouts in the ground within the Warden's reach, to be plucked. */
  nearSprouts: number;
  setNearSprouts: (count: number) => void;
  /** Story: the kind of beast the field camera would photograph now, or null. */
  nearPhoto: string | null;
  setNearPhoto: (kind: string | null) => void;
  /** Story: orders given at the Kiln from the HUD, for the loop to carry out on its next frame. */
  kilnOrders: KilnOrder[];
  orderKiln: (order: KilnOrder) => void;
  takeKilnOrders: () => KilnOrder[];
  /** Story: the Warden stands by a telescope not yet looked through. */
  nearTelescope: boolean;
  /** A boss being introduced: the day waits while its name card shows. */
  bossIntro: BossIntro | null;
  /** A story scene playing, and the line it is on; the day waits while it plays. */
  scene: { scene: Scene; line: number } | null;
  /** Id of the side lesson whose way down the Warden is standing at, or null. */
  nearDescent: string | null;
  /** True while the Warden stands at the way back up out of a cave. */
  nearAscent: boolean;
  /** True while the map view is open (see InputController.tactical). */
  mapView: boolean;
  /** True while the back room is open, over whatever screen was showing. */
  pokerOpen: boolean;
  /** Lantern Hollow, found by catching the menus' moth: open over everything else. */
  hollowOpen: boolean;
  openHollow: () => void;
  closeHollow: () => void;
  /** Square Hollow, opened straight from the Secrets menu once found through the back room. */
  squareOpen: boolean;
  openSquare: () => void;
  closeSquare: () => void;
  /** Records a secret found (or a page the moth was caught on), once. */
  discover: (id: string) => void;
  /** Notes rare sights the Warden can see (L12); a new one goes in the save and is named once. */
  noteRareSights: (sights: readonly string[]) => void;
  /** An online battle: the lockstep with the other browser, which side this is, and news. */
  online: { lockstep: Lockstep; host: boolean; status: string | null } | null;
  startOnline: (transport: Transport, host: boolean, levelId: string, mode: BattleId) => void;
  endOnline: () => void;
  setNetStatus: (status: string | null) => void;
  /** Photo mode, opened from pause: the camera is free, the HUD hidden, the day stopped. */
  photo: PhotoSettings | null;
  setPhoto: (photo: PhotoSettings | null) => void;
  /** Bumped to take a picture: the scene's PhotoShot watches it. */
  photoShot: number;
  takePhoto: () => void;
  /** Time Attack practice: a best run replayed to a chosen moment, to play on from there. */
  practice: { run: ReplayRun; shard: number } | null;
  startPractice: (log: DayLog, shard: number, step: number) => Promise<boolean>;
  /** Local co-op: a second player on a gamepad, in the story and challenges. */
  coop: boolean;
  setCoop: (coop: boolean) => void;
  /**
   * The gamepad (its browser index) the second player joined with on the Players screen, or null
   * for the old rule: the last pad plugged in. Player 1 keeps the keyboard, mouse and other pads.
   */
  partnerPad: number | null;
  /** Joins (an index) or drops (null) the second player, turning co-op on or off with them. */
  setPartnerPad: (index: number | null) => void;
  /** The replay being watched, and the screen to go back to after. */
  replay: { log: DayLog; title: string; back: GamePhase } | null;
  watchReplay: (log: DayLog, title: string) => void;
  leaveReplay: () => void;
  /** A ghost from the board to race on the next day of its field, with whose it is. */
  ghostRace: { level: string; difficulty: Difficulty; track: number[]; name: string } | null;
  raceGhost: (race: NonNullable<GameStore['ghostRace']>, mode: ModeId) => void;
  /** Whether the title screen has been passed this session (it shows once per launch). */
  titleDone: boolean;
  leaveTitle: () => void;
  /** Back from the main menu to the title. */
  showTitle: () => void;
  /** Which pages the story screen is showing. */
  storyKind: 'prologue' | 'epilogue';
  hud: HudSnapshot | null;
  /** A battle as it stands, or null outside battles. */
  race: RaceSnapshot | null;
  /** Mirrors Simulation.entityVersion so entity lists re-render when it changes. */
  entityVersion: number;
  result: DayResult | null;
  save: SaveData;
  settings: Settings;
  /** Starts a day on a lesson; the mode and rival stay as they were unless given. */
  startDay: (levelId: string, mode?: ModeId, rival?: RivalLevel) => void;
  showScreen: (screen: MenuScreen) => void;
  /** Ends a challenge day where it stands, or concedes a battle. */
  endDay: () => void;
  /** Leaves a day for the screen its mode is chosen from. */
  leaveDay: () => void;
  pause: () => void;
  resume: () => void;
  showStory: (kind: 'prologue' | 'epilogue') => void;
  /** Dismisses the briefing and starts the clock. */
  beginDay: () => void;
  setHint: (hint: string | null) => void;
  say: (line: Line) => void;
  setNearSecret: (near: boolean) => void;
  setNearKiln: (near: boolean) => void;
  setNearTelescope: (near: boolean) => void;
  /** Starts a boss's intro and remembers it was shown on this field; null ends it. */
  showBossIntro: (intro: BossIntro | null) => void;
  /** Plays a story scene (and remembers it was played); moves it on a line; ends it. */
  playScene: (scene: Scene) => void;
  nextSceneLine: () => void;
  endScene: () => void;
  /** The Warden is at a way down (or has left it): the side lesson is found for good. */
  setNearDescent: (levelId: string | null) => void;
  setNearAscent: (near: boolean) => void;
  setMapView: (open: boolean) => void;
  openPoker: () => void;
  closePoker: () => void;
  /** Grants an achievement earned outside a day. Returns true if it is new. */
  grant: (id: string) => boolean;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Replaces all progress, for loading a save file or erasing progress. */
  replaceSave: (save: SaveData) => void;
  /** Where unreadable save data found at start-up was kept, until the player dismisses the notice. */
  saveBackup: string | null;
  dismissSaveBackup: () => void;
  /** Gives up the story's expedition and starts it again from the first day. */
  restartCampaign: (difficulty?: StoryDifficulty) => void;
  /** Chooses the story's difficulty: only before its first day. */
  setStoryDifficulty: (difficulty: StoryDifficulty) => void;
  /** Skips the guided morning (or takes it back, before the first day). */
  skipTutorial: (skip: boolean) => void;
  /** Story: pins a spot on the current section's map, or takes a pin away. */
  togglePin: (x: number, z: number) => void;
  /** The home base: any change to the story made there (build, buy, wear), saved at once. */
  changeCampaign: (change: (state: CampaignState) => CampaignState) => void;
  /** Story: sets how many of each kind go out each morning (null: everyone). */
  setPlan: (plan: Record<SproutKind, number> | null) => void;
  /** Story: explores another (open) section from tomorrow. */
  chooseSection: (id: string) => void;
  /** Sets off from the ship for a section with supplies packed, and starts the day there. */
  setOff: (sectionId: string, packed: readonly SupplyId[], atDusk?: boolean) => void;
  /** Story: the ending's screen has been read. */
  dismissEnding: () => void;
  /**
   * Publishes the HUD. `below` is set while the Warden is down a cave: the cave's name and the
   * surface clock, which stands still until they come back up.
   */
  publish: (sim: Simulation, below?: { name: string; timeLeft: number } | null) => void;
  setSplit: (split: number) => void;
  setRace: (race: RaceSnapshot | null) => void;
  finishDay: (sim: Simulation, reason: DayEnd, haul?: Haul, battle?: BattleOutcome) => void;
  /** The relay has taken a run from the outbox. */
  runPosted: (run: RunEntry) => void;
  /** Puts one of the player's own runs in the outbox by hand (a best from before posting was on). */
  queueRun: (run: RunEntry) => void;
}

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function squadKinds(sim: Simulation): Record<SproutKind, number> {
  const counts: Record<SproutKind, number> = { ember: 0, dew: 0, stone: 0, spark: 0, thorn: 0 };
  for (const [, worker] of sim.workers.entries())
    if (worker.state === 'follow') counts[worker.kind]++;
  return counts;
}

/** Twin pairs waiting on their second half, while there is still time to bring it home. */
function pendingTwins(sim: Simulation): HudSnapshot['twins'] {
  const pending: HudSnapshot['twins'] = [];
  for (const [rune, arrival] of sim.twinArrivals) {
    const left = TWIN.window - (sim.elapsed - arrival.time);
    if (left <= 0) continue;
    const out = [...sim.carryables.entries()].some(([, carryable]) => carryable.twin === rune);
    if (!out) continue;
    const style = twinStyle(sim.level, rune);
    pending.push({ letter: style.letter, colour: style.colour, shape: style.shape, left });
  }
  return pending;
}

function snapshot(sim: Simulation): HudSnapshot {
  const counts = sim.countWorkers();
  return {
    items: { ...sim.items },
    brew: sim.brewTimer,
    warden: sim.otherWarden ? sim.activeWarden : null,
    twins: pendingTwins(sim),
    timeLeft: sim.timeLeft,
    elapsed: sim.elapsed,
    treasureIds: sim.stats.treasuresCollected.slice(),
    squad: counts.squad,
    idle: counts.idle,
    working: counts.working,
    total: counts.total,
    treasureValue: sim.stats.treasureValue,
    treasuresCollected: sim.stats.treasuresCollected.length,
    treasuresTotal: sim.stats.treasuresTotal,
    bonusGot: sim.stats.bonus.twins + sim.stats.bonus.dewglass,
    bonusOf: bonusParts(sim.level).twins + bonusParts(sim.level).dewglass,
    glowcapsGot: sim.stats.bonus.glowcaps,
    glowcapsOf: bonusParts(sim.level).glowcaps,
    captainHp: sim.captainState.hp,
    captainMaxHp: sim.captainMaxHp,
    gear: [...sim.gear].map((gear) => GEAR_ICON[gear]).join(''),
    boss: bossSnapshot(sim),
    split: null,
    squadKinds: squadKinds(sim),
    below: null,
    challenge: null,
    selected: sim.selected,
    throwAny: sim.throwAny,
    sorted: sim.squadSorted,
    kilnStock: sim.kilnCounts(),
    fieldLimit: sim.fieldLimit,
    chain: sim.chain >= 2 && sim.elapsed - sim.lastDelivery <= CHAIN.window ? sim.chain : 0,
    escort: sim.escort
      ? {
          started: sim.escort.started !== null,
          distance: sim.escortDistance,
          down: sim.escort.down,
        }
      : null,
    guest: sim.guest
      ? {
          who: CASTAWAYS[sim.guest.who].name,
          errand: sim.guest.errand,
          hp: sim.guest.hp,
          held: sim.guest.held,
        }
      : null,
  };
}

/** A settled story day, with the ending it reaches (once) noted on the expedition. */
/** Whether a day of this mode is played in co-op, given the co-op switch. */
export function coopDay(coop: boolean, mode: ModeId): boolean {
  return coop && (mode === 'campaign' || isChallenge(mode));
}

function withEnding<T extends { state: CampaignState }>(settled: T): T {
  const ending = campaignEnding(settled.state, settled.state.difficulty === 'relaxed');
  if (!ending || ending === settled.state.ending) return settled;
  return { ...settled, state: { ...settled.state, ending, endingShown: false } };
}

/** Whether a day opens on its briefing: never the story's; Time Attack's unless turned off. */
export function briefingFor(mode: ModeId, briefings: boolean, restart: boolean): boolean {
  if (mode === 'campaign') return false;
  if (mode === 'lessons') return briefings && !restart;
  return true;
}

/** Distance within which a hurt boss keeps its health bar while it is not roused. */
const BOSS_BAR_RANGE = 32;

function bossSnapshot(sim: Simulation): BossSnapshot | null {
  for (const [entity, enemy] of sim.enemies.entries()) {
    const spec = ENEMY_SPECS[enemy.kind];
    if (!spec.boss) continue;
    // The bar shows only in a fight (J3): a boss roused, or one hurt and close by.
    const at = sim.transforms.require(entity);
    const captain = sim.captainTransform;
    const far = Math.hypot(at.x - captain.x, at.z - captain.z) > BOSS_BAR_RANGE;
    if (!enemy.alert && (far || enemy.hp >= enemy.maxHp)) continue;
    const taken = damageTaken(sim, entity, enemy);
    return {
      name: spec.name,
      phases: spec.phases,
      phase: enemy.phase,
      weakTo: enemy.kind === 'hollowwarden' ? wardenWeakness(enemy) : null,
      health: Math.max(0, enemy.hp / enemy.maxHp),
      guard:
        taken === 0
          ? enemy.kind === 'snuffer'
            ? 'dark'
            : 'shielded'
          : taken < 1
            ? 'armoured'
            : 'open',
    };
  }
  return null;
}

export const useGameStore = create<GameStore>((set, get) => {
  const storage = browserStorage();
  const persist = (save: SaveData): void => {
    if (storage) writeSave(storage, save);
  };
  // Grant anything an older save already qualifies for, such as rank milestones.
  const stored = storage ? loadSaveChecked(storage) : { save: emptySave(), backupKey: null };
  const granted = unlockAchievements(stored.save, null, new Date());
  if (granted.unlocked.length > 0) persist(granted.save);
  const read = storage ? loadSettings(storage, deviceDefaults()) : deviceDefaults();
  // The old "relaxed story" setting is now the story's own difficulty: moved over once.
  const initial = read.relaxedStory
    ? {
        ...granted,
        save: {
          ...granted.save,
          campaign: { ...granted.save.campaign, difficulty: 'relaxed' as const },
        },
      }
    : granted;
  if (read.relaxedStory) persist(initial.save);
  const loaded = read.relaxedStory ? { ...read, relaxedStory: false } : read;
  if (storage && loaded !== read) writeSettings(storage, loaded);
  // Every browser gets its own player id for the board, made once and kept with the settings.
  const settings = loaded.playerId ? loaded : { ...loaded, playerId: newPlayerId() };
  if (storage && settings !== loaded) writeSettings(storage, settings);

  return {
    // A brand new player is told how things stand before seeing the lesson list.
    phase: settings.seenIntro || initial.save.totals.days > 0 ? 'menu' : 'story',
    storyKind: 'prologue',
    levelId: LEVELS[0].id,
    playDifficulty: 'normal',
    playMode: 'lessons',
    rival: 'normal',
    runId: 0,
    endRequested: false,
    paused: false,
    briefing: false,
    hint: null,
    guide: null,
    sunset: null,
    dayPath: null,
    dayPlan: [],
    setDayPlan: (plan) => {
      if (plan !== get().dayPlan) set({ dayPlan: plan });
    },
    sunsetShown: false,
    setSunset: (fates) => set({ sunset: { fates, skip: false }, sunsetShown: true }),
    skipSunset: () => {
      const sunset = get().sunset;
      if (sunset && !sunset.skip) set({ sunset: { ...sunset, skip: true } });
    },
    setGuide: (guide) => {
      const was = get().guide;
      if (
        was?.text === guide?.text &&
        was?.step === guide?.step &&
        was?.grade === guide?.grade &&
        was?.control === guide?.control
      )
        return;
      set({ guide });
    },
    sprocket: null,
    nearSecret: false,
    nearKiln: false,
    nearSprouts: 0,
    nearPhoto: null,
    setNearPhoto: (kind) => {
      if (kind !== get().nearPhoto) set({ nearPhoto: kind });
    },
    setNearSprouts: (count) => {
      if (count !== get().nearSprouts) set({ nearSprouts: count });
    },
    kilnOrders: [],
    orderKiln: (order) => set((state) => ({ kilnOrders: [...state.kilnOrders, order] })),
    takeKilnOrders: () => {
      const orders = get().kilnOrders;
      if (orders.length > 0) set({ kilnOrders: [] });
      return orders;
    },
    nearTelescope: false,
    bossIntro: null,
    scene: null,
    nearDescent: null,
    nearAscent: false,
    mapView: false,
    pokerOpen: false,
    hollowOpen: false,
    // The day waits while the Warden is down in the hollow.
    openHollow: () => {
      get().discover('lanternhollow');
      set((state) => ({ hollowOpen: true, paused: state.phase === 'playing' }));
    },
    closeHollow: () => set({ hollowOpen: false }),
    squareOpen: false,
    openSquare: () => set({ squareOpen: true }),
    closeSquare: () => set({ squareOpen: false }),
    noteRareSights: (sights) => {
      const before = get().save;
      const fresh = [...new Set(sights)].filter((sight) => !before.rareSights.includes(sight));
      if (fresh.length === 0) return;
      const save = { ...before, rareSights: [...before.rareSights, ...fresh] };
      persist(save);
      set({ save });
      if (get().settings.commentary)
        get().say({
          text: t('ui.rareSight.spotted', { name: rareSightName(fresh[0]) }),
          mood: 'cheer',
        });
    },
    discover: (id) => {
      const before = get().save;
      if (before.secrets.includes(id)) return;
      const save = unlockAchievements(
        { ...before, secrets: [...before.secrets, id] },
        null,
        new Date(),
      ).save;
      persist(save);
      set({ save });
    },
    titleDone: false,
    replay: null,
    coop: false,
    partnerPad: null,
    practice: null,
    startPractice: async (log, shard, step) => {
      const run = await ReplayRun.open(log);
      if (!run) return false;
      run.advance(step);
      // Started first (which clears any practice), then marked: the scene reads both at once.
      get().startDay(log.level, 'lessons');
      set({ practice: { run, shard } });
      return true;
    },
    photo: null,
    setPhoto: (photo) => set({ photo }),
    photoShot: 0,
    takePhoto: () => set((state) => ({ photoShot: state.photoShot + 1 })),
    online: null,
    startOnline: (transport, host, levelId, mode) => {
      get().online?.lockstep.close();
      set({ online: { lockstep: new Lockstep(transport), host, status: null } });
      get().startDay(levelId, mode);
    },
    endOnline: () => {
      get().online?.lockstep.close();
      set({ online: null });
    },
    setNetStatus: (status) => {
      const online = get().online;
      if (online && online.status !== status) set({ online: { ...online, status } });
    },
    setCoop: (coop) => set(coop ? { coop } : { coop, partnerPad: null }),
    setPartnerPad: (index) => set({ partnerPad: index, coop: index !== null }),
    watchReplay: (log, title) =>
      set((state) => ({
        replay: {
          log,
          title,
          back: state.phase === 'replay' ? (state.replay?.back ?? 'menu') : state.phase,
        },
        phase: 'replay',
        paused: false,
      })),
    leaveReplay: () =>
      set((state) => {
        const back = state.replay?.back ?? 'menu';
        // From the results, back to the results screen's own place: its mode's menu.
        const phase = back === 'results' || back === 'playing' ? screenFor(state.playMode) : back;
        return { replay: null, phase, result: null, hud: null };
      }),
    ghostRace: null,
    raceGhost: (race, mode) => {
      set({ ghostRace: race });
      get().startDay(race.level, mode);
    },
    leaveTitle: () => set({ titleDone: true }),
    showTitle: () => set({ titleDone: false, phase: 'menu' }),
    hud: null,
    race: null,
    entityVersion: 0,
    result: null,
    save: initial.save,
    settings,

    startDay: (levelId, mode, rival) =>
      set((state) => ({
        practice: null,
        phase: 'playing',
        levelId,
        playMode: mode ?? state.playMode,
        rival: rival ?? state.rival,
        // Hard is a Time Attack setting: everything else is played on the Normal day.
        playDifficulty:
          (mode ?? state.playMode) === 'lessons' ? state.settings.difficulty : 'normal',
        runId: state.runId + 1,
        endRequested: false,
        paused: false,
        // Challenges and battles always open on their rules; Time Attack's briefing can be
        // turned off, and a restart of the same lesson goes straight back in. A story day is
        // played, not read (J2): it opens on the field, with its scene if it has one.
        briefing: briefingFor(
          mode ?? state.playMode,
          state.settings.briefings,
          levelId === state.levelId && (state.phase === 'playing' || state.phase === 'results'),
        ),
        race: null,
        hint: null,
        sprocket: null,
        sunset: null,
        sunsetShown: false,
        dayPlan: [],
        dayPath: null,
        nearSecret: false,
        nearKiln: false,
        nearSprouts: 0,
        nearPhoto: null,
        bossIntro: null,
        scene: null,
        nearDescent: null,
        hud: null,
        result: null,
      })),

    showScreen: (screen) =>
      set({
        phase: screen,
        paused: false,
        briefing: false,
        hint: null,
        hud: null,
        result: null,
        ghostRace: null,
        practice: null,
      }),

    endDay: () => set({ endRequested: true, paused: false }),

    leaveDay: () => {
      get().endOnline();
      // A story day goes home first, where the day's haul arrives (once).
      const home = get().playMode === 'campaign' && get().save.campaign.homecoming !== null;
      get().showScreen(home ? 'homeBase' : screenFor(get().playMode));
    },

    showStory: (kind) =>
      set({
        phase: 'story',
        storyKind: kind,
        paused: false,
        briefing: false,
        hud: null,
        result: null,
      }),

    beginDay: () => set({ briefing: false }),

    say: (line) => set((state) => ({ sprocket: { ...line, id: (state.sprocket?.id ?? 0) + 1 } })),

    setHint: (hint) => {
      if (hint !== get().hint) set({ hint });
    },

    setNearSecret: (near) => {
      if (near !== get().nearSecret) set({ nearSecret: near });
    },
    setNearKiln: (near) => {
      if (near !== get().nearKiln) set({ nearKiln: near });
    },
    setNearTelescope: (near) => {
      if (near !== get().nearTelescope) set({ nearTelescope: near });
    },
    playScene: (scene) => {
      const before = get().save;
      const save = before.scenesSeen.includes(scene.id)
        ? before
        : { ...before, scenesSeen: [...before.scenesSeen, scene.id] };
      if (save !== before) persist(save);
      set({ scene: { scene, line: 0 }, save });
    },
    nextSceneLine: () => {
      const playing = get().scene;
      if (!playing) return;
      const line = playing.line + 1;
      set({ scene: line < playing.scene.lines.length ? { ...playing, line } : null });
    },
    endScene: () => set({ scene: null }),
    showBossIntro: (intro) => {
      if (!intro) {
        set({ bossIntro: null });
        return;
      }
      const before = get().save;
      const save = before.bossIntros.includes(intro.field)
        ? before
        : { ...before, bossIntros: [...before.bossIntros, intro.field] };
      if (save !== before) persist(save);
      set({ bossIntro: intro, save });
    },

    setNearDescent: (levelId) => {
      if (levelId === get().nearDescent) return;
      const before = get().save;
      const save = levelId ? discover(before, levelId) : before;
      if (save !== before) persist(save);
      set({ nearDescent: levelId, save });
    },

    queueRun: (run) => {
      const current = get().save;
      const key = runKey(run);
      if (current.outbox.some((queued) => runKey(queued) === key)) return;
      const save = {
        ...current,
        outbox: [
          ...current.outbox.filter(
            (queued) => !(queued.level === run.level && queued.difficulty === run.difficulty),
          ),
          run,
        ],
      };
      persist(save);
      set({ save });
    },

    runPosted: (run) => {
      const { save } = unlockAchievements(markPosted(get().save, run), null, new Date());
      persist(save);
      set({ save });
    },

    setNearAscent: (near) => {
      if (near !== get().nearAscent) set({ nearAscent: near });
    },

    setMapView: (open) => {
      if (open !== get().mapView) set({ mapView: open });
    },

    openPoker: () => {
      get().discover('poker');
      set((state) => ({ pokerOpen: true, paused: state.phase === 'playing' }));
    },

    closePoker: () => set({ pokerOpen: false }),

    grant: (id) => {
      const before = get().save;
      const save = grantAchievement(before, id, new Date());
      if (save === before) return false;
      persist(save);
      set({ save });
      return true;
    },

    pause: () => {
      if (get().phase === 'playing') set({ paused: true });
    },

    resume: () => set({ paused: false }),

    updateSettings: (patch) => {
      const settings = { ...get().settings, ...patch };
      if (storage) writeSettings(storage, settings);
      set({ settings });
    },

    saveBackup: stored.backupKey,
    dismissSaveBackup: () => set({ saveBackup: null }),

    restartCampaign: (difficulty) => {
      const save = {
        ...get().save,
        campaign: newCampaign(difficulty ?? get().save.campaign.difficulty),
      };
      persist(save);
      set({ save });
    },
    setStoryDifficulty: (difficulty) => {
      const campaign = get().save.campaign;
      if (campaign.day > 0) return;
      const save = { ...get().save, campaign: { ...campaign, difficulty } };
      persist(save);
      set({ save });
    },
    skipTutorial: (skip) => {
      const campaign = get().save.campaign;
      if (campaign.tutorial === 'done' || (!skip && campaign.day > 0)) return;
      const save = {
        ...get().save,
        campaign: { ...campaign, tutorial: skip ? ('skipped' as const) : ('pending' as const) },
      };
      persist(save);
      set({ save });
    },
    changeCampaign: (change) => {
      const before = get().save.campaign;
      const after = change(before);
      if (after === before) return;
      // Building and buying can earn achievements too.
      const save = unlockAchievements({ ...get().save, campaign: after }, null, new Date()).save;
      persist(save);
      set({ save });
    },
    togglePin: (x, z) => {
      const save = { ...get().save, campaign: togglePin(get().save.campaign, x, z) };
      persist(save);
      set({ save });
    },
    setPlan: (plan) => {
      const save = { ...get().save, campaign: { ...get().save.campaign, plan } };
      persist(save);
      set({ save });
    },
    chooseSection: (id) => {
      const before = get().save.campaign;
      const section = sectionById(id);
      if (!section || !sectionOpen(before, section)) return;
      const save = { ...get().save, campaign: switchSection(before, id) };
      persist(save);
      set({ save });
    },
    setOff: (sectionId, packed, atDusk = false) => {
      const campaign = setOff(get().save.campaign, sectionId, packed, atDusk);
      const save = { ...get().save, campaign };
      persist(save);
      set({ save });
      get().startDay(sectionById(campaign.section)?.level.id ?? sectionId, 'campaign');
    },
    dismissEnding: () => {
      const save = { ...get().save, campaign: { ...get().save.campaign, endingShown: true } };
      persist(save);
      set({ save });
    },

    replaceSave: (save) => {
      const checked = unlockAchievements(save, null, new Date()).save;
      persist(checked);
      set({ save: checked });
    },

    publish: (sim, below = null) =>
      set((state) => ({
        hud: {
          ...snapshot(sim),
          challenge: isChallenge(state.playMode) ? liveChallenge(state.playMode, sim) : null,
          ...(below ? { below: below.name, timeLeft: below.timeLeft } : {}),
          split: state.hud?.split ?? null,
        },
        entityVersion: sim.entityVersion,
      })),

    setRace: (race) => set({ race }),

    setSplit: (split) => set((state) => (state.hud ? { hud: { ...state.hud, split } } : {})),

    finishDay: (sim, reason, haul, battle) => {
      const { level, stats } = sim;
      const mode = get().playMode;
      const workersAlive = sim.workers.size;
      const cleared = stats.treasuresCollected.length === stats.treasuresTotal;
      // The story's classic breakdown is still worked out: the tally and the feats use it.
      const score = evaluateDay(
        {
          treasureValue: stats.treasureValue,
          treasuresCollected: stats.treasuresCollected.length,
          treasuresTotal: stats.treasuresTotal,
          timeLeft: sim.timeLeft,
          workersAlive,
          workersLost: stats.workersLost,
          glowcapPoints: stats.bonus.glowcapPoints,
        },
        level,
        penaltyPerLoss(level.difficulty),
      );
      const tally = tallyDay(level, {
        shardsHome: stats.treasuresCollected.length,
        treasureValue: stats.treasureValue,
        bonus: stats.bonus,
        alive: workersAlive,
        lost: stats.workersLost,
        grown: stats.grown,
        timeLeft: sim.timeLeft,
      });
      // A story day is settled into the expedition: what it took out of the world, and who
      // made it home by sunset.
      const settled =
        mode === 'campaign'
          ? withEnding(
              settleDay(
                get().save.campaign,
                dayField(get().save.campaign),
                sim,
                haul?.relics ?? [],
              ),
            )
          : null;
      const facts = isChallenge(mode) ? challengeFacts(sim) : null;
      const challenge = isChallenge(mode) && facts ? scoreChallenge(mode, level, facts) : null;
      const now = new Date();
      const day: DayRecord = {
        levelId: level.id,
        difficulty: level.difficulty,
        mode,
        // A side lesson never moves the numbered run along.
        stage: level.side ? 0 : level.stage,
        score: challenge?.total ?? 0,
        rank: challenge?.rank ?? null,
        battle: battle?.outcome,
        rival: battle ? get().rival : undefined,
        perfectBloom: challenge?.perfectBloom,
        workersAlive,
        workersLost: stats.workersLost,
        treasureIds: stats.treasuresCollected,
        treasuresTotal: stats.treasuresTotal,
        enemiesDefeated: stats.enemiesDefeated,
        enemiesTotal: level.enemies.length,
        captainHits: sim.captainMaxHp - Math.max(0, sim.captainState.hp),
        timeLeft: sim.timeLeft,
        dayLength: level.dayLength,
        bossesDefeated: stats.bossesDefeated,
        beastsBeaten: stats.beatenKinds,
        bloomsCollected: stats.bloomsCollected,
        splits: cleared ? stats.deliveryTimes : undefined,
        track: cleared && mode === 'lessons' ? encodeTrack(sim.track) : undefined,
        extraTreasures: haul?.relics ?? [],
        feats: { ...dayFeats(sim, tally, haul), online: get().online !== null },
        campaign: settled?.state,
        // A challenge day goes on its board by score; a Time Attack clear by its time.
        run:
          mode === 'lessons'
            ? cleared && !sim.coop
              ? (makeTimeRun(
                  {
                    levelId: level.id,
                    difficulty: level.difficulty,
                    elapsed: sim.elapsed,
                    timeLeft: sim.timeLeft,
                    shardsTotal: stats.treasuresTotal,
                    alive: workersAlive,
                    lost: stats.workersLost,
                  },
                  GAME_VERSION,
                  now,
                ) ?? undefined)
              : undefined
            : isChallenge(mode) && facts && challenge
              ? (makeChallengeRun(
                  {
                    levelId: level.id,
                    difficulty: level.difficulty,
                    mode,
                    facts,
                    score: challenge,
                    elapsed: sim.elapsed,
                    coop: coopDay(get().coop, mode),
                  },
                  GAME_VERSION,
                  now,
                ) ?? undefined)
              : undefined,
      };
      const previous = get().save;
      const recorded = recordDay(previous, day);
      // A new personal best goes in the outbox for the Academy board; it is sent while posting
      // is on, and waits there while it is off.
      const queued = day.run ? queueForBoard(previous, recorded, day.run) : recorded;
      const earned = unlockAchievements(queued, day, now);
      // A practice run (started partway through a best run) never counts: nothing is kept.
      const practising = get().practice !== null;
      const save = practising ? previous : earned.save;
      const unlocked = practising ? [] : earned.unlocked;
      if (!practising) persist(save);
      const relicKeys = [
        // A practice shard is no relic.
        ...stats.treasuresCollected
          .filter((id) => !id.startsWith('practice-'))
          .map((id) => `${level.id}:${id}`),
        ...(haul?.relics ?? []),
      ];
      set({
        phase: 'results',
        paused: false,
        sunset: null,
        dayPath:
          mode === 'campaign'
            ? {
                track: [...sim.track],
                every: TRACK_EVERY * SIM_DT,
                deliveries: [...stats.deliveryTimes],
              }
            : null,
        hint: null,
        nearSecret: false,
        nearKiln: false,
        nearSprouts: 0,
        nearPhoto: null,
        bossIntro: null,
        scene: null,
        nearDescent: null,
        hud: get().hud ?? snapshot(sim),
        save,
        result: {
          reason,
          score,
          treasuresCollected: stats.treasuresCollected.length,
          treasuresTotal: stats.treasuresTotal,
          isBestScore:
            challenge !== null &&
            challenge.total > modeBest(previous, mode, level.id, level.difficulty),
          unlockedNext: save.stage > previous.stage && level.stage < LEVELS.length,
          firstClear:
            mode === 'lessons' &&
            cleared &&
            !storyCleared(previous, level.id, 'normal') &&
            !storyCleared(previous, level.id, 'hard'),
          elapsed: sim.elapsed,
          clearTime: cleared ? sim.elapsed : null,
          previousBest:
            mode === 'lessons' ? bestClearTime(previous, level.id, level.difficulty) : null,
          splits: stats.deliveryTimes,
          previousSplits:
            mode === 'lessons'
              ? (previous.bestSplits[splitKey(level.id, level.difficulty)] ?? null)
              : null,
          bestChain: stats.bestChain,
          timeline: { field: [...sim.timeline.field], home: [...sim.timeline.home] },
          caveRelics: haul?.relics.length ?? 0,
          run: day.run ?? null,
          tally,
          enemiesDefeated: stats.enemiesDefeated,
          workersAlive,
          lostTo: { ...stats.lostTo },
          difficulty: level.difficulty,
          achievements: unlocked.map((achievement) => achievement.id),
          mode,
          challenge,
          battle: battle ?? null,
          storyDay: save.story.day,
          newRelics: relicKeys.filter((key) => !previous.treasuresCollected.includes(key)).length,
          campaign: settled?.report ?? null,
        },
      });
    },
  };
});

// Development builds only: lets browser checks start any day directly.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as { __store?: typeof useGameStore }).__store = useGameStore;
  // And play a field made on the spot (a copy of a lesson with new ground, say).
  Object.assign(window, {
    __levelById: levelById,
    __registerLevel: registerLevel,
    // A story section's field, whole, to look round it outside the story.
    __sectionLevel: (id: string) => {
      const section = sectionById(id);
      return section ? defineLevel(section.level) : undefined;
    },
  });
}
