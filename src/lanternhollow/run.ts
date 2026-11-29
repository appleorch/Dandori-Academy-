import type { Haul } from './hollow';

/**
 * A run into the Gloomwood: five rooms one after another. Each room fills with shades as Wick
 * comes in; a swing of the lantern (a pulse round Wick) knocks back and hurts every shade in
 * reach. When a room is clear, two doors open on the far side, each marked with what lies beyond
 * (moss, mushrooms, or a caged Glimmer), and Wick picks one. The last room holds a Gloom-cage;
 * on every third run, a Gloom Warden guards it.
 */

/** The room's size, in units; the screen scales it to fit. */
export const ROOM_W = 22;
export const ROOM_H = 13;
export const ROOMS = 5;

export type RoomKind = 'moss' | 'food' | 'cage';
export type ShadeKind = 'shade' | 'wisp' | 'warden';

export interface Shade {
  kind: ShadeKind;
  x: number;
  y: number;
  hp: number;
  /** Knocked back: velocity that fades. */
  vx: number;
  vy: number;
}

export interface Pickup {
  kind: 'moss' | 'food';
  x: number;
  y: number;
}

export interface RunState {
  seed: number;
  /** Which run this is (0 first): every third has a Gloom Warden at the end. */
  runNo: number;
  room: number;
  kind: RoomKind;
  x: number;
  y: number;
  hearts: number;
  maxHearts: number;
  reach: number;
  invuln: number;
  cooldown: number;
  /** How long ago the last swing was, for drawing its ring. */
  swing: number;
  shades: Shade[];
  pickups: Pickup[];
  /** The two doors' rooms once this room is clear; null while shades remain. */
  doors: [RoomKind, RoomKind] | null;
  /** A caged Glimmer in this room, freed by walking to it once the room is clear. */
  cage: { x: number; y: number } | null;
  haul: Haul;
  over: 'won' | 'fell' | null;
  rng: number;
}

const SPEED = 6;
const SWING_COOLDOWN = 0.45;
const BASE_REACH = 2.6;
const HURT_INVULN = 1;
const SHADES: Record<ShadeKind, { hp: number; speed: number; radius: number }> = {
  shade: { hp: 2, speed: 2.2, radius: 0.55 },
  wisp: { hp: 1, speed: 3.6, radius: 0.4 },
  warden: { hp: 14, speed: 1.6, radius: 1.2 },
};

export const shadeRadius = (kind: ShadeKind) => SHADES[kind].radius;

/** A small seeded generator, kept in the run state so a run is the same every time. */
function next(state: RunState): number {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A new run, Wick at the door of the first room. */
export function startRun(
  seed: number,
  upgrades: { reach: number; hearts: number },
  runNo: number,
): RunState {
  const hearts = 3 + upgrades.hearts;
  const state: RunState = {
    seed,
    runNo,
    room: 0,
    kind: 'moss',
    x: 2,
    y: ROOM_H / 2,
    hearts,
    maxHearts: hearts,
    reach: BASE_REACH + upgrades.reach * 0.7,
    invuln: 0,
    cooldown: 0,
    swing: 9,
    shades: [],
    pickups: [],
    doors: null,
    cage: null,
    haul: { food: 0, moss: 0, freed: 0, cleared: false },
    over: null,
    rng: seed >>> 0,
  };
  fill(state);
  return state;
}

/** Fills the current room with its shades and its goods. */
function fill(state: RunState): void {
  const last = state.room === ROOMS - 1;
  const count = 2 + state.room + Math.floor(next(state) * 2);
  state.shades = [];
  for (let i = 0; i < count; i++) {
    const kind: ShadeKind = next(state) < 0.35 + state.room * 0.05 ? 'wisp' : 'shade';
    state.shades.push({
      kind,
      x: ROOM_W * (0.45 + next(state) * 0.5),
      y: 1.5 + next(state) * (ROOM_H - 3),
      hp: SHADES[kind].hp,
      vx: 0,
      vy: 0,
    });
  }
  if (last && state.runNo % 3 === 2) {
    state.shades.push({
      kind: 'warden',
      x: ROOM_W - 4,
      y: ROOM_H / 2,
      hp: SHADES.warden.hp,
      vx: 0,
      vy: 0,
    });
  }
  state.pickups = [];
  const goods = state.kind === 'cage' ? 1 : 3;
  for (let i = 0; i < goods; i++) {
    state.pickups.push({
      kind:
        state.kind === 'food'
          ? 'food'
          : state.kind === 'moss'
            ? 'moss'
            : next(state) < 0.5
              ? 'food'
              : 'moss',
      x: ROOM_W * (0.3 + next(state) * 0.6),
      y: 1.5 + next(state) * (ROOM_H - 3),
    });
  }
  state.cage = state.kind === 'cage' || last ? { x: ROOM_W - 2.5, y: ROOM_H / 2 } : null;
  state.doors = null;
}

export interface RunInput {
  /** Direction to walk, each -1 to 1. */
  mx: number;
  my: number;
  swing: boolean;
}

/** Advances the run by `dt` seconds. */
export function stepRun(state: RunState, input: RunInput, dt: number): void {
  if (state.over) return;
  state.invuln = Math.max(0, state.invuln - dt);
  state.cooldown = Math.max(0, state.cooldown - dt);
  state.swing += dt;
  const len = Math.hypot(input.mx, input.my);
  if (len > 0.05) {
    const k = Math.min(1, len) / len;
    state.x = Math.max(0.6, Math.min(ROOM_W - 0.6, state.x + input.mx * k * SPEED * dt));
    state.y = Math.max(0.6, Math.min(ROOM_H - 0.6, state.y + input.my * k * SPEED * dt));
  }
  if (input.swing && state.cooldown === 0) {
    state.cooldown = SWING_COOLDOWN;
    state.swing = 0;
    for (const shade of state.shades) {
      const dx = shade.x - state.x;
      const dy = shade.y - state.y;
      const dist = Math.hypot(dx, dy);
      if (dist > state.reach + SHADES[shade.kind].radius) continue;
      shade.hp -= 1;
      const push = shade.kind === 'warden' ? 3 : 9;
      shade.vx = (dx / (dist || 1)) * push;
      shade.vy = (dy / (dist || 1)) * push;
    }
    for (let i = state.shades.length - 1; i >= 0; i--) {
      const shade = state.shades[i];
      if (shade.hp > 0) continue;
      state.shades.splice(i, 1);
      // A shade sometimes leaves a sprig of moss behind.
      if (next(state) < 0.3) state.pickups.push({ kind: 'moss', x: shade.x, y: shade.y });
    }
  }
  for (const shade of state.shades) {
    const spec = SHADES[shade.kind];
    const dx = state.x - shade.x;
    const dy = state.y - shade.y;
    const dist = Math.hypot(dx, dy) || 1;
    shade.x += ((dx / dist) * spec.speed + shade.vx) * dt;
    shade.y += ((dy / dist) * spec.speed + shade.vy) * dt;
    shade.vx *= Math.max(0, 1 - dt * 6);
    shade.vy *= Math.max(0, 1 - dt * 6);
    shade.x = Math.max(0.5, Math.min(ROOM_W - 0.5, shade.x));
    shade.y = Math.max(0.5, Math.min(ROOM_H - 0.5, shade.y));
    if (dist < spec.radius + 0.45 && state.invuln === 0) {
      state.hearts -= shade.kind === 'warden' ? 2 : 1;
      state.invuln = HURT_INVULN;
      if (state.hearts <= 0) {
        state.hearts = 0;
        state.over = 'fell';
        return;
      }
    }
  }
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const p = state.pickups[i];
    if (Math.hypot(p.x - state.x, p.y - state.y) > 0.9) continue;
    state.haul[p.kind]++;
    state.pickups.splice(i, 1);
  }
  if (state.shades.length > 0) return;
  // A clear room: free the cage by walking up to it, and the doors open.
  if (state.cage && Math.hypot(state.cage.x - state.x, state.cage.y - state.y) < 1.4) {
    state.haul.freed++;
    state.cage = null;
  }
  if (state.room === ROOMS - 1) {
    if (!state.cage) {
      state.haul.cleared = true;
      state.over = 'won';
    }
    return;
  }
  if (!state.doors) {
    const kinds: RoomKind[] = ['moss', 'food', 'cage'];
    const a = kinds[Math.floor(next(state) * 3)];
    let b = kinds[Math.floor(next(state) * 3)];
    if (b === a) b = kinds[(kinds.indexOf(a) + 1) % 3];
    state.doors = [a, b];
  }
}

/** Where the two doors stand on the far wall. */
export const DOOR_SPOTS: readonly [{ x: number; y: number }, { x: number; y: number }] = [
  { x: ROOM_W - 0.8, y: ROOM_H * 0.25 },
  { x: ROOM_W - 0.8, y: ROOM_H * 0.75 },
];

/** Walks through a door, if Wick stands at one: into the next room. Returns whether it did. */
export function takeDoor(state: RunState): boolean {
  if (!state.doors) return false;
  const which = DOOR_SPOTS.findIndex((d) => Math.hypot(d.x - state.x, d.y - state.y) < 1.6);
  if (which < 0) return false;
  state.kind = state.doors[which];
  state.room++;
  state.x = 2;
  state.y = ROOM_H / 2;
  fill(state);
  return true;
}
