import type { CampaignState } from '../campaign/campaign';
import { groundsOf, type ExpansionId } from './expansions';

/**
 * Each new place's little game (I3), played on the home ground, and the hill's fight:
 *
 *   Pond Island: skip a stone. A meter swings; tap to throw, then tap as the stone touches the
 *     water for another skip, quicker each time.
 *   The Hill Garden: see off the grazers. They come up out of the fog for the beds; tap to throw
 *     a Sproutling at one, and two hits send it off. Played once to make the garden safe (a
 *     fight, not a show), and after that at dusk for the best score.
 *   The Clock's crown: ring the bells. The four bells play a tune; ring it back, a note longer
 *     each round.
 *
 * Plain data and pure functions; the screens are in src/ui/hub/PlaceGame.tsx. The best score
 * of each is kept on the grounds, with a medal at three scores and coins the first time.
 */

export type PlaceGameId = 'stones' | 'grazers' | 'bells';
export const PLACE_GAME_IDS: readonly PlaceGameId[] = ['stones', 'grazers', 'bells'];
export const PLACE_GAME: Record<ExpansionId, PlaceGameId> = {
  island: 'stones',
  hill: 'grazers',
  tower: 'bells',
};

export interface PlaceMedal {
  id: 'bronze' | 'silver' | 'gold';
  score: number;
  coins: number;
}

export const PLACE_MEDALS: Record<PlaceGameId, readonly PlaceMedal[]> = {
  stones: [
    { id: 'bronze', score: 12, coins: 15 },
    { id: 'silver', score: 22, coins: 30 },
    { id: 'gold', score: 32, coins: 60 },
  ],
  grazers: [
    { id: 'bronze', score: 120, coins: 15 },
    { id: 'silver', score: 170, coins: 30 },
    { id: 'gold', score: 215, coins: 60 },
  ],
  bells: [
    { id: 'bronze', score: 4, coins: 15 },
    { id: 'silver', score: 7, coins: 30 },
    { id: 'gold', score: 10, coins: 60 },
  ],
};

export function placeBest(state: Pick<CampaignState, 'grounds'>, game: PlaceGameId): number {
  return groundsOf(state).best?.[game] ?? 0;
}

/** The best medal a score earns at a game, if any. */
export function placeMedalFor(game: PlaceGameId, score: number): PlaceMedal | null {
  let medal: PlaceMedal | null = null;
  for (const m of PLACE_MEDALS[game]) if (score >= m.score) medal = m;
  return medal;
}

/** A game finished: the best kept, and coins for each medal won for the first time. */
export function settlePlaceGame(
  state: CampaignState,
  game: PlaceGameId,
  score: number,
): { state: CampaignState; coins: number; newMedal: PlaceMedal | null } {
  const best = placeBest(state, game);
  const coins = PLACE_MEDALS[game]
    .filter((m) => score >= m.score && best < m.score)
    .reduce((sum, m) => sum + m.coins, 0);
  const before = placeMedalFor(game, best);
  const after = placeMedalFor(game, score);
  const grounds = groundsOf(state);
  return {
    state: {
      ...state,
      grounds: { ...grounds, best: { ...grounds.best, [game]: Math.max(best, score) } },
      money: state.money + coins,
      earned: state.earned + coins,
    },
    coins,
    newMedal: after && (!before || after.score > before.score) ? after : null,
  };
}

/* ------------------------------------------------------------------ Skip a stone */

export const STONES = 5;
/** Most skips one stone can make. */
export const MAX_SKIPS = 10;
/** How far either side of a touch the tap still catches it, in seconds. */
export const SKIP_WINDOW = 0.13;
/** How long the meter takes to swing up and back. */
const METER_PERIOD = 1.6;
/** Past this the stone goes in like a spade. */
export const TOO_HARD = 0.92;
/** Short of this it plops in where it lands. */
export const TOO_SOFT = 0.2;

/** The meter at a moment: up from 0 to 1 and back down. */
export function meterAt(time: number): number {
  const k = (((time / METER_PERIOD) % 1) + 1) % 1;
  return k < 0.5 ? k * 2 : 2 - k * 2;
}

/**
 * When the stone touches the water, seconds after the throw: each hop shorter than the last.
 * A good throw (towards the top, short of too hard) gives longer hops, so more time to catch
 * each. The first touch is a skip of itself; each after it wants a tap.
 */
export function touchdowns(power: number): number[] {
  if (power < TOO_SOFT || power > TOO_HARD) return [0.45];
  const times: number[] = [];
  let hop = 0.35 + power * 0.55;
  let at = 0;
  for (let i = 0; i < MAX_SKIPS; i++) {
    at += hop;
    times.push(at);
    hop *= 0.8;
  }
  return times;
}

/** Whether a throw skips at all (the first touch). */
export const skipsAtAll = (power: number) => power >= TOO_SOFT && power <= TOO_HARD;

/**
 * How many skips a stone makes for its throw and the taps after it (seconds after the throw):
 * the first touch always, if the throw was good, then one more for each touch caught in turn.
 * A touch missed and the stone sinks there.
 */
export function skipsFor(power: number, taps: readonly number[]): number {
  if (!skipsAtAll(power)) return 0;
  const times = touchdowns(power);
  let skips = 1;
  let tap = 0;
  for (let i = 1; i < times.length; i++) {
    // Taps too early for this touch are wasted; the first one near enough catches it.
    while (tap < taps.length && taps[tap] < times[i] - SKIP_WINDOW) tap++;
    if (tap < taps.length && Math.abs(taps[tap] - times[i]) <= SKIP_WINDOW) {
      skips++;
      tap++;
    } else break;
  }
  return skips;
}

/* ------------------------------------------------------------- See off the grazers */

/** The field is a unit square: the fog at the top (y 0), the beds along the bottom. */
export const BED_Y = 0.9;
export const BEDS_X: readonly number[] = [0.2, 0.5, 0.8];
/** Where the Warden throws from. */
export const THROWER = { x: 0.5, y: 1.02 };
/** How near a landing has to be to hit, and how far a hit knocks a grazer back. */
export const HIT_RADIUS = 0.085;
const KNOCK = 0.09;
const HITS_TO_SEND_OFF = 2;

export interface GrazerRules {
  count: number;
  /** Seconds between grazers, at first and at the last. */
  gapFrom: number;
  gapTo: number;
  /** Their walking pace, field heights a second, at first and at the last. */
  paceFrom: number;
  paceTo: number;
}

/** The first time: to make the garden safe. Gentle, and the beds need only one saved. */
export const GRAZER_EVENT: GrazerRules = {
  count: 8,
  gapFrom: 2.4,
  gapTo: 1.8,
  paceFrom: 0.08,
  paceTo: 0.1,
};
/** The game after, at dusk: more of them, quicker and closer together. */
export const GRAZER_GAME: GrazerRules = {
  count: 16,
  gapFrom: 1.9,
  gapTo: 0.9,
  paceFrom: 0.09,
  paceTo: 0.17,
};

export interface Grazer {
  x: number;
  y: number;
  pace: number;
  hits: number;
  /** Coming for the beds, off back into the fog (sent off or full), or gone. */
  state: 'come' | 'off' | 'full' | 'gone';
}

export interface Sprout {
  x: number;
  y: number;
  from: number;
  lands: number;
}

/** A Sproutling's time in the air to a spot. */
export function grazerFlight(x: number, y: number): number {
  return 0.2 + Math.hypot(x - THROWER.x, y - THROWER.y) * 0.35;
}

/** A small, steady run of numbers from a seed, so a field plays the same for the same seed. */
function lcg(seed: number): () => number {
  let s = Math.floor(seed) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A field of grazers, stepped along a frame at a time. */
export class GrazerField {
  time = 0;
  grazers: Grazer[] = [];
  sprouts: Sprout[] = [];
  beds: boolean[] = BEDS_X.map(() => true);
  sentOff = 0;
  /** Hits this step, for the screen's pops and sounds. */
  hits: { x: number; y: number; off: boolean }[] = [];
  misses: { x: number; y: number }[] = [];
  eaten: number[] = [];
  private spawned = 0;
  private nextAt = 0.8;
  private readonly random: () => number;

  constructor(
    readonly rules: GrazerRules,
    seed = 1,
  ) {
    this.random = lcg(seed);
  }

  get over(): boolean {
    if (!this.beds.some(Boolean)) return true;
    return this.spawned >= this.rules.count && this.grazers.every((g) => g.state === 'gone');
  }

  get bedsLeft(): number {
    return this.beds.filter(Boolean).length;
  }

  /** Ten for each grazer sent off, and fifteen for each bed still growing at the end. */
  get score(): number {
    return this.sentOff * 10 + (this.over ? this.bedsLeft * 15 : 0);
  }

  /** Whether the garden was kept: a bed or more left. */
  get won(): boolean {
    return this.over && this.bedsLeft > 0;
  }

  /** A Sproutling thrown to land at a spot. */
  throwAt(x: number, y: number): void {
    if (this.over) return;
    const cx = Math.max(0, Math.min(1, x));
    const cy = Math.max(0, Math.min(BED_Y, y));
    this.sprouts.push({ x: cx, y: cy, from: this.time, lands: this.time + grazerFlight(cx, cy) });
  }

  private nearestBed(x: number): number {
    let best = -1;
    let dist = Infinity;
    BEDS_X.forEach((bx, i) => {
      if (this.beds[i] && Math.abs(bx - x) < dist) {
        best = i;
        dist = Math.abs(bx - x);
      }
    });
    return best;
  }

  step(dt: number): void {
    this.hits = [];
    this.misses = [];
    this.eaten = [];
    if (this.over) return;
    this.time += dt;
    const { rules } = this;
    // A new grazer up out of the fog when it is due.
    if (this.spawned < rules.count && this.time >= this.nextAt) {
      const k = rules.count > 1 ? this.spawned / (rules.count - 1) : 0;
      this.grazers.push({
        x: 0.1 + this.random() * 0.8,
        y: -0.02,
        pace: rules.paceFrom + (rules.paceTo - rules.paceFrom) * k,
        hits: 0,
        state: 'come',
      });
      this.spawned++;
      this.nextAt = this.time + rules.gapFrom + (rules.gapTo - rules.gapFrom) * k;
    }
    // Sproutlings landing.
    this.sprouts = this.sprouts.filter((s) => {
      if (this.time < s.lands) return true;
      let target: Grazer | null = null;
      let dist = HIT_RADIUS;
      for (const g of this.grazers) {
        if (g.state !== 'come') continue;
        const d = Math.hypot(g.x - s.x, g.y - s.y);
        if (d <= dist) {
          target = g;
          dist = d;
        }
      }
      if (target) {
        target.hits++;
        target.y = Math.max(-0.02, target.y - KNOCK);
        const off = target.hits >= HITS_TO_SEND_OFF;
        if (off) {
          target.state = 'off';
          this.sentOff++;
        }
        this.hits.push({ x: target.x, y: target.y, off });
      } else this.misses.push({ x: s.x, y: s.y });
      return false;
    });
    // The grazers: in for the nearest bed still growing, or back off into the fog.
    for (const g of this.grazers) {
      if (g.state === 'gone') continue;
      if (g.state === 'off' || g.state === 'full') {
        g.y -= dt * 0.45;
        if (g.y < -0.08) g.state = 'gone';
        continue;
      }
      const bed = this.nearestBed(g.x);
      if (bed < 0) continue;
      const tx = BEDS_X[bed];
      const dx = tx - g.x;
      const dy = BED_Y - g.y;
      const len = Math.hypot(dx, dy) || 1;
      const stepLen = g.pace * dt;
      g.x += (dx / len) * Math.min(stepLen, len);
      g.y += (dy / len) * Math.min(stepLen, len);
      if (len <= 0.03) {
        this.beds[bed] = false;
        this.eaten.push(bed);
        g.state = 'full';
      }
    }
  }
}

/* ------------------------------------------------------------------ Ring the bells */

export const BELL_COUNT = 4;
/** The four bells' colours, in the tower and on the game's screen, low to high. */
export const BELL_COLOURS: readonly string[] = ['#c8502e', '#d8a830', '#4a9a5a', '#3a6aa8'];
/** The first round's tune is this long; each round after, a note longer. */
export const FIRST_TUNE = 2;

/** The tune for a game, from its seed: long enough for any round. */
export function bellTune(seed: number, length = 40): number[] {
  const random = lcg(seed);
  const tune: number[] = [];
  for (let i = 0; i < length; i++) {
    // No bell three times running: it would sound stuck.
    let bell = Math.floor(random() * BELL_COUNT);
    if (i >= 2 && tune[i - 1] === bell && tune[i - 2] === bell) bell = (bell + 1) % BELL_COUNT;
    tune.push(bell);
  }
  return tune;
}

/** How long the tune is at a round (counted from 0). */
export const tuneLength = (round: number) => FIRST_TUNE + round;

/**
 * The bells rung so far this round against the tune: still right (and whether the round is
 * done), or wrong.
 */
export function judgeBells(
  tune: readonly number[],
  round: number,
  rung: readonly number[],
): 'going' | 'done' | 'wrong' {
  const length = tuneLength(round);
  for (let i = 0; i < rung.length; i++) if (rung[i] !== tune[i]) return 'wrong';
  return rung.length >= length ? 'done' : 'going';
}
