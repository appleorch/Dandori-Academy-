import type { Doctrine, Haul } from './world';

/**
 * A run into the Gloomwood. Wick picks a region, then a path across its map: rooms of shades to
 * clear, elite rooms, shrines with a boon to choose, resting stumps, foraging glades and
 * Gloom-cages with a Glimmer to free, and at the end the region's keeper. Wick carries a weapon
 * drawn at random for the run (a staff, a hook or a bell), can roll out of harm's way, and
 * throws glow bolts charged by landing blows. Every enemy shows its attack before it strikes.
 *
 * Pure state and steps: tested without a screen.
 */

export const ROOM_W = 22;
export const ROOM_H = 13;

export type NodeKind = 'fight' | 'elite' | 'boon' | 'rest' | 'forage' | 'cage' | 'boss';
export interface MapNode {
  kind: NodeKind;
  /** Nodes in the next layer it leads to. */
  links: number[];
}

export type WeaponKind = 'staff' | 'hook' | 'bell';
export const WEAPONS: Record<
  WeaponKind,
  { name: string; damage: number; range: number; arc: number; cooldown: number; combo: number }
> = {
  staff: { name: 'Lantern Staff', damage: 1, range: 2.0, arc: 2.1, cooldown: 0.36, combo: 3 },
  hook: { name: 'Thorn Hook', damage: 0.7, range: 1.5, arc: 1.6, cooldown: 0.2, combo: 3 },
  bell: { name: 'Great Bell', damage: 2.4, range: 2.6, arc: Math.PI * 2, cooldown: 0.8, combo: 1 },
};

export type Boon =
  | 'sharpLight'
  | 'quickHands'
  | 'extraHeart'
  | 'secondWind'
  | 'piercingBolt'
  | 'emberRoll'
  | 'glowThirst'
  | 'longReach';
export const BOONS: Record<Boon, { name: string; text: string }> = {
  sharpLight: { name: 'Sharp Light', text: 'Strike a quarter harder.' },
  quickHands: { name: 'Quick Hands', text: 'Swing a fifth faster.' },
  extraHeart: { name: 'Stout Heart', text: 'A heart more, and one healed.' },
  secondWind: { name: 'Second Wind', text: 'Heal a heart whenever a room is cleared.' },
  piercingBolt: { name: 'Piercing Bolt', text: 'Glow bolts pass through every shade.' },
  emberRoll: { name: 'Ember Roll', text: 'Rolling leaves a burst of light behind.' },
  glowThirst: { name: 'Glow Thirst', text: 'Blows charge the glow bolt half again.' },
  longReach: { name: 'Long Reach', text: 'Weapons reach a quarter further.' },
};
const BOON_LIST = Object.keys(BOONS) as Boon[];

export type EnemyKind = 'shade' | 'wisp' | 'spitter' | 'hulk' | 'boss';
export interface Enemy {
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  state: 'move' | 'windup' | 'strike' | 'recover';
  timer: number;
  /** Direction of the coming strike. */
  dx: number;
  dy: number;
  /** Knocked back: velocity that fades. */
  kx: number;
  ky: number;
  /** A boss's next pattern. */
  pattern: number;
}

export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  friendly: boolean;
  ttl: number;
  hit: Set<Enemy>;
}

export const REGIONS = [
  {
    name: 'The Mossy Hollows',
    boss: 'The Thornmother',
    palette: ['shade', 'wisp'] as EnemyKind[],
    floor: '#1d2a1f',
  },
  {
    name: 'The Drowned Roots',
    boss: 'The Silt Warden',
    palette: ['shade', 'spitter', 'wisp'] as EnemyKind[],
    floor: '#172530',
  },
  {
    name: 'The Ember Warrens',
    boss: 'The Cinder Hulk',
    palette: ['shade', 'hulk', 'spitter'] as EnemyKind[],
    floor: '#2a1c16',
  },
  {
    name: 'The Gloomheart',
    boss: 'The Hollow Crown',
    palette: ['wisp', 'spitter', 'hulk', 'shade'] as EnemyKind[],
    floor: '#1a1424',
  },
];

const ENEMIES: Record<
  EnemyKind,
  { hp: number; speed: number; radius: number; windup: number; damage: number }
> = {
  shade: { hp: 3, speed: 2.4, radius: 0.55, windup: 0.55, damage: 1 },
  wisp: { hp: 1.5, speed: 3.8, radius: 0.4, windup: 0, damage: 1 },
  spitter: { hp: 3, speed: 1.8, radius: 0.55, windup: 0.75, damage: 1 },
  hulk: { hp: 9, speed: 1.3, radius: 0.95, windup: 1.0, damage: 2 },
  boss: { hp: 60, speed: 1.6, radius: 1.5, windup: 1.0, damage: 2 },
};
export const enemyRadius = (kind: EnemyKind) => ENEMIES[kind].radius;
export const SLAM_RADIUS = 2.4;
export const BOSS_SLAM = 3.2;

export interface Crusade {
  region: number;
  map: MapNode[][];
  layer: number;
  node: number;
  phase: 'map' | 'room' | 'boon' | 'over';
  over: 'won' | 'fell' | null;
  weapon: WeaponKind;
  boons: Boon[];
  /** Boons offered at a shrine, while choosing. */
  offer: Boon[];
  hearts: number;
  maxHearts: number;
  damage: number;
  haul: Haul;
  // The room.
  x: number;
  y: number;
  fx: number;
  fy: number;
  roll: number;
  rollCooldown: number;
  invuln: number;
  cooldown: number;
  combo: number;
  comboTimer: number;
  swing: number;
  bolt: number;
  enemies: Enemy[];
  shots: Shot[];
  bursts: { x: number; y: number; t: number }[];
  cleared: boolean;
  rng: number;
}

function rand(c: { rng: number }): number {
  c.rng = (c.rng + 0x6d2b79f5) >>> 0;
  let t = c.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A region's map: four layers of two or three nodes, each joined to the next, then the keeper. */
export function makeMap(seed: number): MapNode[][] {
  const c = { rng: seed >>> 0 };
  const kinds: NodeKind[] = ['fight', 'fight', 'elite', 'boon', 'rest', 'forage', 'cage'];
  const layers: MapNode[][] = [];
  let boons = 0;
  for (let l = 0; l < 4; l++) {
    const count = l === 0 ? 2 : 2 + Math.floor(rand(c) * 2);
    const layer: MapNode[] = [];
    for (let i = 0; i < count; i++) {
      // The first layer is always a fight; the third always offers a boon somewhere. No layer
      // repeats a kind (but fights), and a map has at most two wayside shrines.
      let kind: NodeKind = 'fight';
      if (l === 2 && i === 0) kind = 'boon';
      else if (l > 0) {
        const open = kinds.filter(
          (k) =>
            k === 'fight' || (!layer.some((n) => n.kind === k) && !(k === 'boon' && boons >= 2)),
        );
        kind = open[Math.floor(rand(c) * open.length)];
      }
      if (kind === 'boon') boons++;
      layer.push({ kind, links: [] });
    }
    layers.push(layer);
  }
  layers.push([{ kind: 'boss', links: [] }]);
  for (let l = 0; l < layers.length - 1; l++) {
    const here = layers[l];
    const next = layers[l + 1];
    here.forEach((node, i) => {
      const at = Math.round((i / Math.max(1, here.length - 1)) * (next.length - 1));
      node.links = [at];
      if (rand(c) < 0.5 && at + 1 < next.length) node.links.push(at + 1);
    });
    // Every node of the next layer can be reached from somewhere.
    next.forEach((_, j) => {
      if (!here.some((n) => n.links.includes(j))) here[Math.min(here.length - 1, j)].links.push(j);
    });
  }
  return layers;
}

export function startCrusade(
  seed: number,
  region: number,
  doctrines: readonly Doctrine[],
  hearts = 0,
): Crusade {
  const c = { rng: seed >>> 0 };
  const weapons: WeaponKind[] = ['staff', 'hook', 'bell'];
  const maxHearts = 4 + hearts + (doctrines.includes('pilgrim') ? 1 : 0);
  const crusade: Crusade = {
    region,
    map: makeMap(seed * 7 + region),
    layer: -1,
    node: 0,
    phase: 'map',
    over: null,
    weapon: weapons[Math.floor(rand(c) * weapons.length)],
    boons: [],
    offer: [],
    hearts: maxHearts,
    maxHearts,
    damage: doctrines.includes('keenLantern') ? 1.25 : 1,
    haul: { food: 0, moss: 0, glow: 0, freed: 0, boss: false },
    x: 2,
    y: ROOM_H / 2,
    fx: 1,
    fy: 0,
    roll: 0,
    rollCooldown: 0,
    invuln: 0,
    cooldown: 0,
    combo: 0,
    comboTimer: 0,
    swing: 9,
    bolt: 0,
    enemies: [],
    shots: [],
    bursts: [],
    cleared: false,
    rng: c.rng,
  };
  if (doctrines.includes('lightBearers'))
    takeBoon(crusade, BOON_LIST[Math.floor(rand(crusade) * BOON_LIST.length)]);
  return crusade;
}

/** The nodes Wick can go to next. */
export function choices(c: Crusade): number[] {
  if (c.layer < 0) return c.map[0].map((_, i) => i);
  return c.map[c.layer][c.node].links;
}

/** Goes to a node of the next layer, and plays what is there. */
export function enter(c: Crusade, index: number): void {
  if (c.phase !== 'map' || !choices(c).includes(index)) return;
  c.layer++;
  c.node = index;
  const kind = c.map[c.layer][index].kind;
  if (kind === 'rest') {
    c.hearts = Math.min(c.maxHearts, c.hearts + 2);
    return;
  }
  if (kind === 'forage') {
    c.haul.moss += 3 + Math.floor(rand(c) * 3);
    c.haul.food += 2 + Math.floor(rand(c) * 3);
    return;
  }
  if (kind === 'boon') {
    offerBoons(c);
    return;
  }
  fillRoom(c, kind);
}

function offerBoons(c: Crusade): void {
  const left = BOON_LIST.filter((b) => !c.boons.includes(b) || b === 'extraHeart');
  c.offer = [];
  while (c.offer.length < 3 && left.length > 0) {
    c.offer.push(left.splice(Math.floor(rand(c) * left.length), 1)[0]);
  }
  c.phase = 'boon';
}

function takeBoon(c: Crusade, boon: Boon): void {
  c.boons.push(boon);
  if (boon === 'extraHeart') {
    c.maxHearts++;
    c.hearts = Math.min(c.maxHearts, c.hearts + 1);
  }
}

export function chooseBoon(c: Crusade, boon: Boon): void {
  if (c.phase !== 'boon' || !c.offer.includes(boon)) return;
  takeBoon(c, boon);
  c.offer = [];
  c.phase = 'map';
}

function spawn(c: Crusade, kind: EnemyKind, x: number, y: number, hp?: number): void {
  const spec = ENEMIES[kind];
  const life = hp ?? spec.hp * (1 + c.region * 0.25);
  c.enemies.push({
    kind,
    x,
    y,
    hp: life,
    maxHp: life,
    state: 'move',
    timer: rand(c),
    dx: 0,
    dy: 0,
    kx: 0,
    ky: 0,
    pattern: 0,
  });
}

function fillRoom(c: Crusade, kind: NodeKind): void {
  c.phase = 'room';
  c.cleared = false;
  c.x = 2;
  c.y = ROOM_H / 2;
  c.enemies = [];
  c.shots = [];
  c.bursts = [];
  const region = REGIONS[c.region];
  if (kind === 'boss') {
    spawn(c, 'boss', ROOM_W - 5, ROOM_H / 2, 60 + c.region * 25);
    return;
  }
  const count = 3 + c.layer + c.region + (kind === 'elite' ? 2 : 0);
  for (let i = 0; i < count; i++) {
    const pick = region.palette[Math.floor(rand(c) * region.palette.length)];
    spawn(c, pick, ROOM_W * (0.45 + rand(c) * 0.5), 1.5 + rand(c) * (ROOM_H - 3));
  }
  if (kind === 'elite') spawn(c, 'hulk', ROOM_W - 4, ROOM_H / 2);
}

export interface Controls {
  mx: number;
  my: number;
  attack: boolean;
  roll: boolean;
  bolt: boolean;
}

const SPEED = 6.2;
const ROLL_TIME = 0.28;
const ROLL_SPEED = 15;
const ROLL_COOLDOWN = 0.7;
const HURT_INVULN = 0.9;
const BOLT_COST = 1;

function hurtWick(c: Crusade, damage: number): void {
  if (c.invuln > 0 || c.roll > 0) return;
  c.hearts -= damage;
  c.invuln = HURT_INVULN;
  if (c.hearts <= 0) {
    c.hearts = 0;
    c.over = 'fell';
    c.phase = 'over';
  }
}

function hitEnemy(e: Enemy, damage: number, fromX: number, fromY: number, push: number): void {
  e.hp -= damage;
  const dx = e.x - fromX;
  const dy = e.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  const weight = e.kind === 'boss' ? 0.15 : e.kind === 'hulk' ? 0.4 : 1;
  e.kx += (dx / d) * push * weight;
  e.ky += (dy / d) * push * weight;
}

/** Advances a room by `dt` seconds. */
export function stepRoom(c: Crusade, input: Controls, dt: number): void {
  if (c.phase !== 'room') return;
  c.invuln = Math.max(0, c.invuln - dt);
  c.cooldown = Math.max(0, c.cooldown - dt);
  c.rollCooldown = Math.max(0, c.rollCooldown - dt);
  c.comboTimer = Math.max(0, c.comboTimer - dt);
  if (c.comboTimer === 0) c.combo = 0;
  c.swing += dt;
  for (const b of c.bursts) b.t += dt;
  c.bursts = c.bursts.filter((b) => b.t < 0.4);
  const len = Math.hypot(input.mx, input.my);
  if (len > 0.05) {
    c.fx = input.mx / len;
    c.fy = input.my / len;
  }
  // Rolling: fast and untouchable for a moment.
  if (input.roll && c.rollCooldown === 0 && c.roll === 0) {
    c.roll = ROLL_TIME;
    c.rollCooldown = ROLL_COOLDOWN;
    if (c.boons.includes('emberRoll')) {
      c.bursts.push({ x: c.x, y: c.y, t: 0 });
      for (const e of c.enemies) {
        if (Math.hypot(e.x - c.x, e.y - c.y) < 2.2) hitEnemy(e, 1 * c.damage, c.x, c.y, 8);
      }
    }
  }
  const speed = c.roll > 0 ? ROLL_SPEED : len > 0.05 ? SPEED * Math.min(1, len) : 0;
  if (c.roll > 0) c.roll = Math.max(0, c.roll - dt);
  c.x = Math.max(0.6, Math.min(ROOM_W - 0.6, c.x + c.fx * speed * dt));
  c.y = Math.max(0.6, Math.min(ROOM_H - 0.6, c.y + c.fy * speed * dt));
  // A swing of the weapon: an arc in front of Wick (all round for the bell), a combo of up to three.
  const weapon = WEAPONS[c.weapon];
  const quick = c.boons.includes('quickHands') ? 0.8 : 1;
  const reach = weapon.range * (c.boons.includes('longReach') ? 1.25 : 1);
  if (input.attack && c.cooldown === 0 && c.roll === 0) {
    c.combo = (c.combo % weapon.combo) + 1;
    c.comboTimer = 0.7;
    c.cooldown = weapon.cooldown * quick * (c.combo === weapon.combo && weapon.combo > 1 ? 1.6 : 1);
    c.swing = 0;
    const finisher = c.combo === weapon.combo && weapon.combo > 1 ? 2 : 1;
    const damage =
      weapon.damage * c.damage * (c.boons.includes('sharpLight') ? 1.25 : 1) * finisher;
    for (const e of c.enemies) {
      const dx = e.x - c.x;
      const dy = e.y - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach + ENEMIES[e.kind].radius) continue;
      const angle = Math.acos(Math.max(-1, Math.min(1, (dx * c.fx + dy * c.fy) / (dist || 1))));
      if (angle > weapon.arc / 2 && dist > ENEMIES[e.kind].radius) continue;
      hitEnemy(e, damage, c.x, c.y, 7 * finisher);
      c.bolt = Math.min(3, c.bolt + (c.boons.includes('glowThirst') ? 0.5 : 0.34));
    }
  }
  // A glow bolt, charged by blows landed.
  if (input.bolt && c.bolt >= BOLT_COST) {
    c.bolt -= BOLT_COST;
    c.shots.push({
      x: c.x,
      y: c.y,
      vx: c.fx * 14,
      vy: c.fy * 14,
      friendly: true,
      ttl: 1.2,
      hit: new Set(),
    });
  }
  for (const s of c.shots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.ttl -= dt;
    if (s.friendly) {
      for (const e of c.enemies) {
        if (s.hit.has(e) || Math.hypot(e.x - s.x, e.y - s.y) > ENEMIES[e.kind].radius + 0.3)
          continue;
        hitEnemy(e, 2.5 * c.damage, s.x - s.vx, s.y - s.vy, 6);
        s.hit.add(e);
        if (!c.boons.includes('piercingBolt')) s.ttl = 0;
      }
    } else if (Math.hypot(c.x - s.x, c.y - s.y) < 0.6) {
      hurtWick(c, 1);
      s.ttl = 0;
    }
  }
  c.shots = c.shots.filter(
    (s) => s.ttl > 0 && s.x > -1 && s.y > -1 && s.x < ROOM_W + 1 && s.y < ROOM_H + 1,
  );
  // The shades: each shows its strike (a windup) before it lands.
  for (const e of c.enemies) {
    stepEnemy(c, e, dt);
    if (c.over) return;
  }
  for (let i = c.enemies.length - 1; i >= 0; i--) {
    const e = c.enemies[i];
    if (e.hp > 0) continue;
    c.enemies.splice(i, 1);
    c.haul.glow += e.kind === 'boss' ? 12 : e.kind === 'hulk' ? 3 : 1;
    if (rand(c) < 0.35) c.haul.moss++;
    if (e.kind === 'boss') c.haul.boss = true;
  }
  if (c.enemies.length === 0 && !c.cleared) {
    c.cleared = true;
    if (c.boons.includes('secondWind')) c.hearts = Math.min(c.maxHearts, c.hearts + 1);
    const kind = c.map[c.layer][c.node].kind;
    if (kind === 'cage') c.haul.freed++;
    if (kind === 'elite') {
      c.haul.food += 3;
      c.haul.moss += 3;
    }
    if (kind === 'boss') {
      c.haul.freed++;
      c.over = 'won';
      c.phase = 'over';
      return;
    }
    c.phase = 'map';
  }
}

function stepEnemy(c: Crusade, e: Enemy, dt: number): void {
  const spec = ENEMIES[e.kind];
  e.x += e.kx * dt;
  e.y += e.ky * dt;
  e.kx *= Math.max(0, 1 - dt * 7);
  e.ky *= Math.max(0, 1 - dt * 7);
  const dx = c.x - e.x;
  const dy = c.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  e.timer -= dt;
  const toward = (speed: number) => {
    e.x += (dx / dist) * speed * dt;
    e.y += (dy / dist) * speed * dt;
  };
  if (e.kind === 'boss') return stepBoss(c, e, dt, dx, dy, dist);
  switch (e.state) {
    case 'move':
      if (e.kind === 'spitter') {
        // Keeps its distance, then spits.
        if (dist < 5) toward(-spec.speed);
        else if (dist > 8) toward(spec.speed);
        if (e.timer <= 0) startWindup(e, dx, dy, dist, spec.windup);
      } else if (e.kind === 'wisp') {
        toward(spec.speed);
      } else {
        toward(spec.speed);
        const near = e.kind === 'hulk' ? SLAM_RADIUS - 0.4 : 2.6;
        if (dist < near && e.timer <= 0) startWindup(e, dx, dy, dist, spec.windup);
      }
      break;
    case 'windup':
      if (e.timer <= 0) {
        e.state = 'strike';
        e.timer = e.kind === 'shade' ? 0.25 : 0.1;
        if (e.kind === 'spitter') {
          c.shots.push({
            x: e.x,
            y: e.y,
            vx: e.dx * 7,
            vy: e.dy * 7,
            friendly: false,
            ttl: 2.5,
            hit: new Set(),
          });
        }
        if (e.kind === 'hulk' && Math.hypot(c.x - e.x, c.y - e.y) < SLAM_RADIUS)
          hurtWick(c, spec.damage);
      }
      break;
    case 'strike':
      if (e.kind === 'shade') {
        e.x += e.dx * 10 * dt;
        e.y += e.dy * 10 * dt;
      }
      if (e.timer <= 0) {
        e.state = 'recover';
        e.timer = 0.6 + rand(c) * 0.6;
      }
      break;
    case 'recover':
      if (e.timer <= 0) {
        e.state = 'move';
        e.timer = 0.4 + rand(c) * 1.2;
      }
      break;
  }
  // Touching a wisp, or a lunging shade, hurts.
  if (Math.hypot(c.x - e.x, c.y - e.y) < spec.radius + 0.4) {
    if (e.kind === 'wisp' || (e.kind === 'shade' && e.state === 'strike')) hurtWick(c, spec.damage);
  }
  e.x = Math.max(0.5, Math.min(ROOM_W - 0.5, e.x));
  e.y = Math.max(0.5, Math.min(ROOM_H - 0.5, e.y));
}

function startWindup(e: Enemy, dx: number, dy: number, dist: number, windup: number): void {
  e.state = 'windup';
  e.timer = windup;
  e.dx = dx / dist;
  e.dy = dy / dist;
}

/** A keeper cycles its patterns: a ring slam, a charge, a volley of shots, and calling shades. */
function stepBoss(c: Crusade, e: Enemy, dt: number, dx: number, dy: number, dist: number): void {
  switch (e.state) {
    case 'move':
      e.x += (dx / dist) * ENEMIES.boss.speed * dt;
      e.y += (dy / dist) * ENEMIES.boss.speed * dt;
      if (e.timer <= 0) {
        e.state = 'windup';
        e.timer = e.pattern % 4 === 1 ? 0.9 : 1.1;
        e.dx = dx / dist;
        e.dy = dy / dist;
      }
      break;
    case 'windup':
      if (e.timer <= 0) {
        const pattern = e.pattern % 4;
        e.state = 'strike';
        e.timer = pattern === 1 ? 0.6 : 0.2;
        if (pattern === 0 && Math.hypot(c.x - e.x, c.y - e.y) < BOSS_SLAM) hurtWick(c, 2);
        if (pattern === 2) {
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            c.shots.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * 6,
              vy: Math.sin(a) * 6,
              friendly: false,
              ttl: 3,
              hit: new Set(),
            });
          }
        }
        if (pattern === 3) {
          spawn(c, 'shade', e.x - 2, e.y - 2);
          spawn(c, 'shade', e.x - 2, e.y + 2);
        }
      }
      break;
    case 'strike':
      if (e.pattern % 4 === 1) {
        e.x += e.dx * 11 * dt;
        e.y += e.dy * 11 * dt;
        if (Math.hypot(c.x - e.x, c.y - e.y) < ENEMIES.boss.radius + 0.4) hurtWick(c, 2);
      }
      if (e.timer <= 0) {
        e.state = 'recover';
        e.timer = 1.4;
        e.pattern++;
      }
      break;
    case 'recover':
      if (e.timer <= 0) {
        e.state = 'move';
        e.timer = 1.2 + rand(c);
      }
      break;
  }
  e.x = Math.max(1.5, Math.min(ROOM_W - 1.5, e.x));
  e.y = Math.max(1.5, Math.min(ROOM_H - 1.5, e.y));
}
