import type { SproutKind } from '../workers/sprouts';
import type { Simulation } from '../simulation/Simulation';
import type { CoachControls } from './coach';

/**
 * The guided morning: the story's first day, on a fenced lawn round the Kiln, taught one step
 * at a time. Each step's prompt stays up until the player has done it, read from the
 * simulation (which it never changes); the fence opens by itself once the first Clock part is
 * home (Simulation.openFence). Also here: the line for each kind met for the first time, and
 * the first day's sunset warning. Pure, so it is tested without a browser.
 */
export type GuideStep = 'move' | 'pluck' | 'throw' | 'carry' | 'whistle' | 'pod' | 'part' | 'open';

export const GUIDE_STEPS: readonly GuideStep[] = [
  'move',
  'pluck',
  'throw',
  'carry',
  'whistle',
  'pod',
  'part',
  'open',
];

export interface GuideProgress {
  step: number;
  /** Where the Warden started, for the first step. */
  startX: number;
  startZ: number;
  /** Seconds the last step's line has been up: it leaves after a while. */
  shownFor: number;
  /** Whether anyone has been thrown, or the whistle blown, today. */
  thrown: boolean;
  whistled: boolean;
}

/** How long the gate-open line stays before the guide bows out. */
const OPEN_SECONDS = 8;
/** How far the Warden walks to finish the first step. */
const WALK = 6;

export function newGuide(sim: Simulation): GuideProgress {
  return {
    step: 0,
    startX: sim.captainTransform.x,
    startZ: sim.captainTransform.z,
    shownFor: 0,
    thrown: false,
    whistled: false,
  };
}

/** Whether a step is done, by what the day shows. */
function done(step: GuideStep, sim: Simulation, guide: GuideProgress): boolean {
  switch (step) {
    case 'move':
      return (
        Math.hypot(sim.captainTransform.x - guide.startX, sim.captainTransform.z - guide.startZ) >
        WALK
      );
    case 'pluck':
      return sim.countWorkers().squad >= 3;
    case 'throw':
      return guide.thrown;
    case 'carry':
      return sim.stats.treasuresCollected.length > 0;
    case 'whistle':
      return guide.whistled;
    case 'pod':
      return sim.stats.grown > 0;
    case 'part':
      return sim.fenceOpened || sim.stats.treasuresCollected.some((id) => id.startsWith('part-'));
    case 'open':
      return guide.shownFor > OPEN_SECONDS;
  }
}

/**
 * Moves the guide on by `dt` seconds of play. Steps done out of order are skipped past, so a
 * player who carries something home before whistling is never asked to carry again. Returns
 * null once the guide is over.
 */
export function advanceGuide(
  guide: GuideProgress,
  sim: Simulation,
  dt: number,
): GuideProgress | null {
  let next = { ...guide, shownFor: guide.shownFor + dt };
  for (const [, worker] of sim.workers.entries()) {
    if (worker.state === 'thrown') next.thrown = true;
  }
  if (sim.captainState.whistleRadius > 0) next.whistled = true;
  while (next.step < GUIDE_STEPS.length && done(GUIDE_STEPS[next.step], sim, next)) {
    next = { ...next, step: next.step + 1, shownFor: 0 };
  }
  return next.step >= GUIDE_STEPS.length ? null : next;
}

/**
 * The prompt for a step, naming the player's own controls: one short line (I6). On a phone the
 * ghost finger shows the move as well, so the line need not explain it.
 */
export function guideText(step: GuideStep, controls: CoachControls, touch: boolean): string {
  const name = controls.name;
  const move = controls.pad()
    ? 'the left stick'
    : (['moveUp', 'moveLeft', 'moveDown', 'moveRight'] as const).map(name).join('');
  switch (step) {
    case 'move':
      return touch ? 'Drag the stick to walk.' : `Walk with ${move}.`;
    case 'pluck':
      return touch
        ? 'Walk to the Kiln and tap the button to call your Sproutlings out.'
        : `Walk to the Kiln and press ${name('interact')} to call your Sproutlings out.`;
    case 'throw':
      return touch
        ? 'Tap the shining relic to throw a Sproutling at it.'
        : `Point at the shining relic and press ${name('throw')} to throw.`;
    case 'carry':
      return 'The number is how many it takes to lift. Throw that many.';
    case 'whistle':
      return touch
        ? 'Hold your Warden to whistle everyone back.'
        : `Hold ${name('whistle')} to whistle everyone back.`;
    case 'pod':
      return touch
        ? 'Carry the seed pod to the Kiln, then tap the button to pluck the sprouts.'
        : `Carry the seed pod to the Kiln, then press ${name('interact')} to pluck the sprouts.`;
    case 'part':
      return 'A Clock part lies behind the old stone. Bring it home to open the gate.';
    case 'open':
      return 'The gate is open. Explore the Quad while daylight lasts.';
  }
}

/** How a ghost finger shows a step on a phone, or null for a step with no gesture to show. */
export interface GhostMove {
  /** A drag, a quick tap, or a press held while a ring grows. */
  gesture: 'drag' | 'tap' | 'hold';
  /** Where: the walking stick, the action button, the relic to throw at, or the Warden. */
  at: 'stick' | 'action' | 'relic' | 'warden';
}

export function ghostMove(step: GuideStep): GhostMove | null {
  switch (step) {
    case 'move':
      return { gesture: 'drag', at: 'stick' };
    case 'pluck':
    case 'pod':
      return { gesture: 'tap', at: 'action' };
    case 'throw':
      return { gesture: 'tap', at: 'relic' };
    case 'whistle':
      return { gesture: 'hold', at: 'warden' };
    default:
      return null;
  }
}

/**
 * Graded hints (J2), at the player's own pace: first a highlight on the thing to do; if it is
 * still not done after a while, the ghost finger doing the move (phones); only then the line.
 * Doing the thing moves the guide on, so its hints go at once and the next step starts again
 * from a highlight. A quick player never waits, and a slow one is never left without help.
 */
export type HintGrade = 'highlight' | 'hand' | 'text';

/** Seconds on a step before the ghost finger shows the move (phones). */
export const HAND_SECONDS = 4;
/** Seconds on a step before the line shows: later on a phone, where the finger came first. */
export const TEXT_SECONDS = { touch: 10, other: 6 } as const;

export function hintGrade(step: GuideStep, shownFor: number, touch: boolean): HintGrade {
  // The gate opening is news, not a hint: it is said at once.
  if (step === 'open') return 'text';
  if (shownFor >= TEXT_SECONDS[touch ? 'touch' : 'other']) return 'text';
  if (touch && shownFor >= HAND_SECONDS && ghostMove(step)) return 'hand';
  return 'highlight';
}

/** The phone control a step is done with, if it is one: it glows from the step's start. */
export function guideControl(step: GuideStep): 'stick' | 'action' | null {
  const at = ghostMove(step)?.at;
  return at === 'stick' || at === 'action' ? at : null;
}

/** The nearest loose haul of a kind to the Warden, matching `pick`, if any. */
function nearestHaul(sim: Simulation, pick: (id: string, kind: string) => boolean) {
  let best: { x: number; z: number } | null = null;
  let bestDistance = Infinity;
  for (const [entity, carryable] of sim.carryables.entries()) {
    if (carryable.carriers.length > 0 || !pick(carryable.id, carryable.kind)) continue;
    const at = sim.transforms.get(entity);
    if (!at) continue;
    const distance = Math.hypot(at.x - sim.captainTransform.x, at.z - sim.captainTransform.z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = { x: at.x, z: at.z };
    }
  }
  return best;
}

/** Where a step's highlight goes on the field, or null for a step with nothing to point at. */
export function guideFocus(step: GuideStep, sim: Simulation): { x: number; z: number } | null {
  const warden = { x: sim.captainTransform.x, z: sim.captainTransform.z };
  switch (step) {
    case 'move':
    case 'whistle':
      return warden;
    case 'pluck':
      return { ...sim.level.kiln };
    case 'throw':
    case 'carry':
      return nearestHaul(sim, (_, kind) => kind === 'treasure');
    case 'pod':
      return nearestHaul(sim, (_, kind) => kind === 'pod') ?? { ...sim.level.kiln };
    case 'part':
      return nearestHaul(sim, (id) => id.startsWith('part-'));
    case 'open':
      return null;
  }
}

/** The line for a kind met for the first time in the story, and what to try with it. */
export const KIND_TRIES: Record<Exclude<SproutKind, 'ember'>, string> = {
  dew: 'Dewlings wade where others drown. I have dropped a shard in the water nearby: send a Dewling for it.',
  stone:
    'Stonelings lift like two. There is a heavy shard by the Kiln that wants four hands: try two Stonelings.',
  spark:
    'Sparklings fly farthest. The ledge in this ground\u2019s corner is out of every other kind\u2019s reach: try a Sparkling.',
  thorn:
    'Thornlings tear through bramble three times as fast as anyone, and whatever bites one regrets it. Find a bramble gate.',
};

/** The first day's gentle warning, three minutes before sunset. */
export const SUNSET_WARNING =
  'Three minutes of daylight left. At sunset, anyone outside the rings round the Kiln and the lit beacons is lost. Tonight I will fetch any stragglers myself, just this once.';

/** Seconds before sunset the first day's warning comes, and the safe rings appear. */
export const FIRST_DAY_WARNING = 180;
