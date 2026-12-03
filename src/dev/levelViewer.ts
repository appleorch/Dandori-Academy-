/**
 * Dev-only level viewer (open /level-viewer.html under `npm run dev`). Draws a field from above
 * as the rules see it: the ground's height (shaded, with contours), water by depth, walls,
 * ledges, gates and bridges, every hazard coloured by whether it passes the hazard rule, the
 * treasures' ways home, and, on request, the test player's walk through a whole day. For
 * authoring and reviewing fields (ROADMAP A4). Not part of the game build.
 */
import { CAMPAIGN_SECTIONS } from '../game/campaign/sections';
import { ENEMY_SPECS } from '../game/enemies/enemyKinds';
import { MODES } from '../game/modes/modes';
import { initPhysics } from '../game/simulation/physics';
import { Simulation } from '../game/simulation/Simulation';
import { checkHazards, routesHome, type HazardCheck } from '../game/world/hazardLint';
import { heightAt } from '../game/world/heightMap';
import {
  BATTLE_LEVELS,
  CHALLENGE_LEVELS,
  defineLevel,
  LEVELS,
  type LevelDefinition,
} from '../game/world/level';
import { DEEP, heightFieldOf, SHALLOW, waterCells } from '../game/world/terrain';
import { greedyPlayer } from '../game/world/testBot';

interface Entry {
  group: string;
  level: LevelDefinition;
  story: boolean;
}

const ENTRIES: Entry[] = [
  ...CAMPAIGN_SECTIONS.flatMap((section) => [
    { group: 'Story', level: defineLevel(section.level), story: true },
    ...(section.caves ?? []).map((cave) => ({ group: 'Story caves', level: cave, story: true })),
  ]),
  ...LEVELS.map((level) => ({ group: 'Lessons', level, story: false })),
  ...CHALLENGE_LEVELS.map((level) => ({ group: 'Challenges', level, story: false })),
  ...BATTLE_LEVELS.map((level) => ({ group: 'Battles', level, story: false })),
];

const LAYERS = {
  height: 'Height and contours',
  water: 'Water depth',
  walls: 'Walls, gates, bridges',
  hazards: 'Hazards (red: no purpose)',
  routes: 'Ways home',
  things: 'Treasure, pods, beasts',
  bot: 'Test player’s walk',
} as const;
type Layer = keyof typeof LAYERS;

const element = <T extends HTMLElement>(id: string): T => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
};

const select = element<HTMLSelectElement>('level');
const canvas = element<HTMLCanvasElement>('canvas');
const hover = element<HTMLDivElement>('hover');
const hazardList = element<HTMLUListElement>('hazards');
const botInfo = element<HTMLDivElement>('botInfo');
const botButton = element<HTMLButtonElement>('bot');
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

const shown = new Set<Layer>(Object.keys(LAYERS) as Layer[]);
const layers = element<HTMLDivElement>('layers');
for (const [key, label] of Object.entries(LAYERS) as [Layer, string][]) {
  const row = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = true;
  box.onchange = () => {
    if (box.checked) shown.add(key);
    else shown.delete(key);
    draw();
  };
  row.append(box, ` ${label}`);
  layers.append(row);
}

let groupEl: HTMLOptGroupElement | null = null;
ENTRIES.forEach((entry, index) => {
  if (groupEl?.label !== entry.group) {
    groupEl = document.createElement('optgroup');
    groupEl.label = entry.group;
    select.append(groupEl);
  }
  const option = document.createElement('option');
  option.value = String(index);
  option.textContent = `${entry.level.name} (${entry.level.id})`;
  groupEl.append(option);
});
const fromUrl = new URLSearchParams(location.search).get('level');
const startAt = ENTRIES.findIndex((entry) => entry.level.id === fromUrl);
select.value = String(Math.max(0, startAt));

/** What is worked out once per level. */
interface Prepared {
  entry: Entry;
  heights: Float32Array;
  low: number;
  high: number;
  water: Uint8Array | null;
  blocked: Uint8Array;
  routes: number[][];
  hazards: HazardCheck[];
  cols: number;
  rows: number;
  minX: number;
  minZ: number;
  bot: { x: number; z: number }[];
}

let current: Prepared | null = null;

function prepare(entry: Entry): Prepared {
  const { level } = entry;
  const { nav, routes } = routesHome(level);
  const heights = new Float32Array(nav.cols * nav.rows);
  let low = Infinity;
  let high = -Infinity;
  const blocked = new Uint8Array(nav.cols * nav.rows);
  for (let i = 0; i < heights.length; i++) {
    const h = heightAt(level, nav.centerX(i), nav.centerZ(i));
    heights[i] = h;
    low = Math.min(low, h);
    high = Math.max(high, h);
    blocked[i] = nav.isBlockedCell(i % nav.cols, Math.floor(i / nav.cols)) ? 1 : 0;
  }
  const field = heightFieldOf(level);
  const water =
    field && level.lakes?.length
      ? waterCells(
          field,
          level.lakes,
          level.lakes.map((lake) => lake.surface),
        ).depth
      : null;
  return {
    entry,
    heights,
    low,
    high,
    water,
    blocked,
    routes,
    hazards: checkHazards(level),
    cols: nav.cols,
    rows: nav.rows,
    minX: nav.minX,
    minZ: nav.minZ,
    bot: [],
  };
}

/** World to canvas: the level fitted to the map with a margin, north up. */
function view(p: Prepared) {
  const width = canvas.width;
  const height = canvas.height;
  const scale = Math.min((width - 20) / p.cols, (height - 20) / p.rows);
  const ox = (width - p.cols * scale) / 2;
  const oz = (height - p.rows * scale) / 2;
  return {
    scale,
    x: (x: number) => ox + (x - p.minX) * scale,
    z: (z: number) => oz + (z - p.minZ) * scale,
    toWorld: (px: number, pz: number) => ({
      x: (px - ox) / scale + p.minX,
      z: (pz - oz) / scale + p.minZ,
    }),
  };
}

function heightColour(t: number, shade: number): string {
  // Low ground green, high ground warm tan, lit from the north-west.
  const r = (90 + 120 * t) * shade;
  const g = (130 + 70 * t) * shade;
  const b = (70 + 40 * t) * shade;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function draw(): void {
  const p = current;
  if (!p) return;
  const { level } = p.entry;
  ctx.fillStyle = '#1d2228';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const v = view(p);
  const cell = Math.ceil(v.scale);
  const span = Math.max(0.5, p.high - p.low);

  for (let cz = 0; cz < p.rows; cz++) {
    for (let cx = 0; cx < p.cols; cx++) {
      const i = cz * p.cols + cx;
      const px = v.x(p.minX + cx);
      const pz = v.z(p.minZ + cz);
      let colour: string;
      if (shown.has('height')) {
        const h = p.heights[i];
        const west = cx > 0 ? p.heights[i - 1] : h;
        const north = cz > 0 ? p.heights[i - p.cols] : h;
        const shade = Math.max(0.45, Math.min(1.25, 1 + 0.9 * (h - west + (h - north))));
        colour = heightColour((h - p.low) / span, shade);
      } else {
        colour = '#6f8a5a';
      }
      if (shown.has('water') && p.water && p.water[i] > 0) {
        colour = p.water[i] === DEEP ? '#1f4f8a' : p.water[i] === SHALLOW ? '#5c9bd1' : colour;
      }
      if (shown.has('walls') && p.blocked[i] && !(p.water && p.water[i] === DEEP)) {
        colour = '#2d2a28';
      }
      ctx.fillStyle = colour;
      ctx.fillRect(px, pz, cell, cell);
      // A contour every metre.
      if (shown.has('height') && cx > 0 && cz > 0) {
        const h = Math.floor(p.heights[i]);
        if (h !== Math.floor(p.heights[i - 1]) || h !== Math.floor(p.heights[i - p.cols])) {
          ctx.fillStyle = '#0005';
          ctx.fillRect(px, pz, cell, cell);
        }
      }
    }
  }

  const rect = (b: { x: number; z: number; w: number; d: number }, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(v.x(b.x - b.w / 2), v.z(b.z - b.d / 2), b.w * v.scale, b.d * v.scale);
  };
  const dot = (x: number, z: number, r: number, fill: string, stroke?: string) => {
    ctx.beginPath();
    ctx.arc(v.x(x), v.z(z), Math.max(2, r * v.scale), 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  };

  if (shown.has('water')) for (const box of level.water ?? []) rect(box, '#3b78b8cc');
  if (shown.has('walls')) {
    for (const ledge of level.ledges ?? []) rect(ledge, '#d9a44a88');
    for (const gate of level.gates ?? []) {
      rect(gate, gate.style === 'sluice' ? '#8b5a2b' : gate.style === 'hidden' ? '#777' : '#b14');
    }
    for (const bridge of level.bridges ?? []) {
      rect(bridge, bridge.built ? '#a6834f' : '#a6834f66');
      dot(bridge.bank.x, bridge.bank.z, 0.8, '#a6834f', '#fff');
    }
  }

  if (shown.has('routes')) {
    ctx.strokeStyle = '#ffe06688';
    ctx.lineWidth = Math.max(1, v.scale * 0.35);
    for (const route of p.routes) {
      ctx.beginPath();
      route.forEach((c, k) => {
        const x = v.x(p.minX + (c % p.cols) + 0.5);
        const z = v.z(p.minZ + Math.floor(c / p.cols) + 0.5);
        if (k === 0) ctx.moveTo(x, z);
        else ctx.lineTo(x, z);
      });
      ctx.stroke();
    }
  }

  if (shown.has('hazards')) {
    const verdict = (kind: HazardCheck['kind'], index: number) =>
      p.hazards.find((h) => h.kind === kind && h.index === index)?.purposes.length ?? 0;
    (level.vents ?? []).forEach((vent, i) =>
      dot(vent.x, vent.z, 2, '#ff7a1a99', verdict('vent', i) ? '#7f7' : '#f44'),
    );
    (level.coils ?? []).forEach((coil, i) => {
      ctx.strokeStyle = verdict('coil', i) ? '#ffeb3b' : '#f44';
      ctx.lineWidth = Math.max(2, v.scale * 0.6);
      ctx.beginPath();
      ctx.moveTo(v.x(coil.a.x), v.z(coil.a.z));
      ctx.lineTo(v.x(coil.b.x), v.z(coil.b.z));
      ctx.stroke();
    });
    (level.drips ?? []).forEach((drip, i) =>
      dot(drip.x, drip.z, 1.6, '#7fd3ff88', verdict('drip', i) ? '#7f7' : '#f44'),
    );
  }

  if (shown.has('things')) {
    for (const pod of level.pods) dot(pod.x, pod.z, 0.6, '#c6f');
    for (const t of level.treasures) dot(t.x, t.z, 0.5 + t.weight * 0.08, '#ffd54f', '#000');
    for (const enemy of level.enemies) {
      if (enemy.kind === 'mound') {
        dot(enemy.x, enemy.z, 0.7, '#8d6e63');
        continue;
      }
      const boss = ENEMY_SPECS[enemy.kind].boss;
      dot(enemy.x, enemy.z, boss ? 2.4 : 0.8, boss ? '#e53935' : '#ef9a9a', boss ? '#fff' : '');
      if (boss) {
        ctx.fillStyle = '#fff';
        ctx.font = '12px system-ui';
        ctx.fillText(
          `${ENEMY_SPECS[enemy.kind].name}${enemy.gear ? ` (${enemy.gear})` : ''}`,
          v.x(enemy.x) + 8,
          v.z(enemy.z) - 8,
        );
      }
    }
    dot(level.kiln.x, level.kiln.z, 2.5, '#ff5722', '#fff');
    dot(level.captain.x, level.captain.z, 1, '#4fc3f7', '#fff');
  }

  if (shown.has('bot') && p.bot.length > 1) {
    ctx.strokeStyle = '#4fc3f7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    p.bot.forEach((at, k) => {
      if (k === 0) ctx.moveTo(v.x(at.x), v.z(at.z));
      else ctx.lineTo(v.x(at.x), v.z(at.z));
    });
    ctx.stroke();
  }
}

function listHazards(p: Prepared): void {
  hazardList.replaceChildren(
    ...p.hazards.map((h) => {
      const li = document.createElement('li');
      li.textContent = `${h.kind} ${h.index} at (${h.at.x}, ${h.at.z}): ${h.purposes.join(', ') || 'no purpose'}`;
      if (h.purposes.length === 0) li.className = 'bad';
      return li;
    }),
  );
  if (p.hazards.length === 0) hazardList.textContent = 'None.';
}

function load(): void {
  const entry = ENTRIES[Number(select.value)];
  current = prepare(entry);
  botInfo.textContent = '';
  listHazards(current);
  history.replaceState(null, '', `?level=${entry.level.id}`);
  draw();
}

/** Plays the test player through the day in slices, so the page stays responsive. */
async function playBot(): Promise<void> {
  const p = current;
  if (!p) return;
  botButton.disabled = true;
  await initPhysics();
  const { level, story } = p.entry;
  const rules = MODES[story ? 'campaign' : (level.challenge?.mode ?? 'lessons')];
  const sim = new Simulation(level, { endsWhen: rules.endsWhen, growth: rules.growth, story });
  const player = greedyPlayer(sim);
  p.bot = [];
  let tick = 0;
  const slice = () => {
    for (let n = 0; n < 1200 && !sim.ended && tick < 60 * 1500; n++, tick++) {
      sim.step(player.input(tick));
      if (tick % 20 === 0) p.bot.push({ x: sim.captainTransform.x, z: sim.captainTransform.z });
    }
    botInfo.textContent = `${(tick / 60).toFixed(0)} s: ${sim.stats.treasuresCollected.length} of ${sim.stats.treasuresTotal} home, ${sim.stats.workersLost} lost`;
    draw();
    if (!sim.ended && tick < 60 * 1500 && current === p) {
      setTimeout(slice, 0);
    } else {
      botInfo.textContent += sim.ended ? ` (ended: ${sim.ended})` : '';
      sim.dispose();
      botButton.disabled = false;
    }
  };
  slice();
}

function resize(): void {
  const box = canvas.getBoundingClientRect();
  canvas.width = box.width;
  canvas.height = box.height;
  draw();
}

canvas.addEventListener('mousemove', (event) => {
  const p = current;
  if (!p) return;
  const at = view(p).toWorld(event.offsetX, event.offsetY);
  const cx = Math.floor(at.x - p.minX);
  const cz = Math.floor(at.z - p.minZ);
  if (cx < 0 || cz < 0 || cx >= p.cols || cz >= p.rows) {
    hover.textContent = '';
    return;
  }
  const i = cz * p.cols + cx;
  const water =
    p.water?.[i] === DEEP ? ', deep water' : p.water?.[i] === SHALLOW ? ', shallows' : '';
  hover.textContent = `x ${at.x.toFixed(1)}, z ${at.z.toFixed(1)}: height ${p.heights[i].toFixed(2)}${water}${p.blocked[i] ? ', blocked' : ''}`;
});

select.onchange = load;
botButton.onclick = () => void playBot();
window.addEventListener('resize', resize);
load();
resize();
