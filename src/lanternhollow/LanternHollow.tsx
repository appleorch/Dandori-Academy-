import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../game/audio/audioManager';
import { useGameStore } from '../game/core/gameStore';
import {
  BOONS,
  BOSS_SLAM,
  choices,
  chooseBoon,
  enemyRadius,
  enter,
  REGIONS,
  ROOM_H,
  ROOM_W,
  SLAM_RADIUS,
  startCrusade,
  stepRoom,
  WEAPONS,
  type Crusade,
  type NodeKind,
} from './crusade';
import {
  assign,
  bless,
  BUILD_COSTS,
  buildAt,
  canBuild,
  canRite,
  chooseDoctrine,
  DAY,
  DOCTRINE_TEXT,
  doctrineWaiting,
  gather,
  holdRite,
  HOME_H,
  HOME_W,
  homecoming,
  isNight,
  newWorld,
  parseWorld,
  RITES,
  SHRINE_TIERS,
  shrineTier,
  stepWorld,
  TRAIT_TEXT,
  type Glimmer,
  type Job,
  type Rite,
  type StructureKind,
  type World,
} from './world';

const STORE_KEY = 'dandori-lantern-hollow-2';
const WICK_SPEED = 6;

function load(): World {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return (raw ? parseWorld(JSON.parse(raw)) : null) ?? newWorld(Date.now() % 9973);
  } catch {
    return newWorld(7);
  }
}

function save(world: World): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(world));
  } catch {
    // Nowhere to keep it: the hollow lasts as long as this visit.
  }
}

/** Keys held, shared by the home and the Gloomwood. */
function useKeys() {
  const keys = useRef(new Set<string>());
  const pressed = useRef(new Set<string>());
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (!keys.current.has(key)) pressed.current.add(key);
      keys.current.add(key);
      if (key === ' ' || key.startsWith('arrow')) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);
  return useMemo(
    () => ({
      axis: () => {
        const k = keys.current;
        return {
          x:
            (k.has('d') || k.has('arrowright') ? 1 : 0) -
            (k.has('a') || k.has('arrowleft') ? 1 : 0),
          y: (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0),
        };
      },
      take: (key: string) => pressed.current.delete(key),
    }),
    [],
  );
}

/** Lantern Hollow: the home and its flock, and runs into the Gloomwood. */
export default function LanternHollow({ onLeave }: { onLeave: () => void }) {
  const [world, setWorld] = useState<World>(load);
  const [crusade, setCrusade] = useState<Crusade | null>(null);
  const [picking, setPicking] = useState(false);
  const grant = useGameStore((state) => state.grant);
  const leave = useCallback(() => {
    save(world);
    onLeave();
  }, [world, onLeave]);

  if (crusade) {
    return (
      <Gloomwood
        crusade={crusade}
        onDone={(done) => {
          const next = homecoming(
            structuredClone(world),
            done.haul,
            done.over === 'fell',
            done.region,
          );
          if (done.haul.boss && done.over !== 'fell') grant('gloom-keeper');
          if (next.bosses >= REGIONS.length) grant('gloom-all');
          save(next);
          setWorld(next);
          setCrusade(null);
          audio.play(done.over === 'won' ? 'rankGold' : 'fail');
        }}
      />
    );
  }
  if (picking) {
    return (
      <main className="lh-screen">
        <div className="lh-panel">
          <h1 className="lh-title">Into the Gloomwood</h1>
          <p className="lh-help">
            Each region ends at its keeper; beat it and the next region opens. Wick draws a weapon
            for the run, and keeps whatever the flock’s doctrines give.
          </p>
          <div className="lh-regions">
            {REGIONS.map((region, i) => (
              <button
                key={region.name}
                type="button"
                disabled={i >= world.regions}
                onClick={() => {
                  setPicking(false);
                  setCrusade(
                    startCrusade(world.day * 131 + world.runs * 17 + i, i, world.doctrines),
                  );
                  audio.play('doorOpen');
                }}
              >
                <strong>{region.name}</strong>
                <small>
                  {i < world.bosses
                    ? `${region.boss}: beaten`
                    : i < world.regions
                      ? `Kept by ${region.boss}`
                      : 'Not yet found'}
                </small>
              </button>
            ))}
          </div>
          <button type="button" className="secondary" onClick={() => setPicking(false)}>
            Back to the hollow
          </button>
        </div>
      </main>
    );
  }
  return (
    <Home world={world} setWorld={setWorld} onSetOut={() => setPicking(true)} onLeave={leave} />
  );
}

type Near = { kind: 'shrine' } | { kind: 'glimmer'; id: number } | null;
type Placing = Exclude<StructureKind, 'shrine'> | null;

/** The home, lived in: Wick walks about, the flock works, and the day turns to night. */
function Home({
  world,
  setWorld,
  onSetOut,
  onLeave,
}: {
  world: World;
  setWorld: (w: World) => void;
  onSetOut: () => void;
  onLeave: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(world);
  const keys = useKeys();
  const target = useRef<{ x: number; y: number } | null>(null);
  const [near, setNear] = useState<Near>(null);
  const [placing, setPlacing] = useState<Placing>(null);
  const placingRef = useRef<Placing>(null);
  placingRef.current = placing;
  const ghost = useRef<{ x: number; y: number } | null>(null);
  const [, setTick] = useState(0);
  live.current = world;

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let saved = last;
    let shown = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = live.current;
      // Wick walks: keys, or towards where the screen was touched.
      let { x: mx, y: my } = keys.axis();
      if (target.current && !placingRef.current) {
        mx = target.current.x - w.wick.x;
        my = target.current.y - w.wick.y;
        if (Math.hypot(mx, my) < 0.3) target.current = null;
      }
      const len = Math.hypot(mx, my);
      if (len > 0.05) {
        w.wick.x = Math.max(1, Math.min(HOME_W - 1, w.wick.x + (mx / len) * WICK_SPEED * dt));
        w.wick.y = Math.max(1, Math.min(HOME_H - 1, w.wick.y + (my / len) * WICK_SPEED * dt));
      }
      stepWorld(w, dt);
      // What Wick stands by: the Shrine, or the nearest Glimmer.
      const shrine = w.structures.find((s) => s.kind === 'shrine');
      let found: Near = null;
      if (shrine && Math.hypot(shrine.x - w.wick.x, shrine.y - w.wick.y) < 2.6)
        found = { kind: 'shrine' };
      else {
        let best = 1.8;
        for (const g of w.flock) {
          const d = Math.hypot(g.x - w.wick.x, g.y - w.wick.y);
          if (d < best) {
            best = d;
            found = { kind: 'glimmer', id: g.id };
          }
        }
      }
      setNear((prev) => (JSON.stringify(prev) === JSON.stringify(found) ? prev : found));
      drawHome(canvas.current, w, placingRef.current, ghost.current);
      if (now - shown > 250) {
        shown = now;
        setTick((n) => n + 1);
      }
      if (now - saved > 5000) {
        saved = now;
        save(w);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [keys]);

  const toHome = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * HOME_W,
      y: ((e.clientY - rect.top) / rect.height) * HOME_H,
    };
  };
  const act = (fn: (w: World) => World) => {
    const w = fn(live.current);
    setWorld({ ...w });
    save(w);
  };

  const w = world;
  const tier = shrineTier(w);
  const waiting = doctrineWaiting(w);
  const glimmer = near?.kind === 'glimmer' ? w.flock.find((g) => g.id === near.id) : undefined;
  const night = isNight(w);
  return (
    <main className="lh-screen">
      <div className="lh-home">
        <header className="lh-head">
          <h1 className="lh-title">Lantern Hollow</h1>
          <span>
            {night ? '☾' : '☀'} Day {w.day}
            <span className="lh-dayline">
              <span style={{ width: `${(w.clock / DAY) * 100}%` }} />
            </span>
          </span>
          <span>✦ {w.glow} glow</span>
          <span>🍄 {w.food}</span>
          <span>🌿 {w.moss}</span>
          <span>{w.flock.length} Glimmers</span>
          <button type="button" className="secondary small" onClick={onLeave}>
            Climb back up
          </button>
        </header>
        <div className="lh-body">
          <canvas
            ref={canvas}
            className="lh-canvas lh-home-canvas"
            width={HOME_W * 30}
            height={HOME_H * 30}
            onPointerDown={(e) => {
              const at = toHome(e);
              if (placing) {
                if (canBuild(live.current, placing, at.x, at.y)) {
                  act((x) => buildAt(x, placing, at.x, at.y));
                  audio.play('logPlaced');
                  setPlacing(null);
                  ghost.current = null;
                }
                return;
              }
              target.current = at;
            }}
            onPointerMove={(e) => {
              if (placing) ghost.current = toHome(e);
            }}
          />
          <aside className="lh-side">
            {placing ? (
              <section>
                <h2>Build a {placing}</h2>
                <p className="lh-help">Tap a clear spot in the hollow to build it there.</p>
                <button type="button" className="secondary" onClick={() => setPlacing(null)}>
                  Cancel
                </button>
              </section>
            ) : near?.kind === 'shrine' ? (
              <section>
                <h2>The Shrine</h2>
                <p className="lh-help">
                  Tier {tier}
                  {tier < SHRINE_TIERS.length - 1 &&
                    ` · ${w.glowEarned} of ${SHRINE_TIERS[tier + 1]} glow for the next`}
                </p>
                <button type="button" disabled={w.shrineGlow < 1} onClick={() => act(gather)}>
                  Gather {Math.floor(w.shrineGlow)} glow
                </button>
                {waiting && (
                  <div className="lh-doctrine">
                    <p>Choose a doctrine for the flock:</p>
                    {waiting.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => act((x) => chooseDoctrine(x, d))}
                      >
                        <strong>{DOCTRINE_TEXT[d].name}</strong>
                        <small>{DOCTRINE_TEXT[d].text}</small>
                      </button>
                    ))}
                  </div>
                )}
                <p className="lh-sub">Rites (once a day each)</p>
                {(Object.keys(RITES) as Rite[]).map((rite) => (
                  <button
                    key={rite}
                    type="button"
                    disabled={!canRite(w, rite)}
                    onClick={() => act((x) => holdRite(x, rite))}
                  >
                    {RITES[rite].name}
                    <small>
                      {RITES[rite].text} {RITES[rite].glow ? `${RITES[rite].glow} glow` : ''}
                      {RITES[rite].food ? `${RITES[rite].food} mushrooms` : ''}
                    </small>
                  </button>
                ))}
                {w.doctrines.length > 0 && (
                  <p className="lh-help">
                    Doctrines: {w.doctrines.map((d) => DOCTRINE_TEXT[d].name).join(', ')}
                  </p>
                )}
                <button type="button" className="lh-go" onClick={onSetOut}>
                  Into the Gloomwood
                </button>
              </section>
            ) : glimmer ? (
              <GlimmerCard g={glimmer} day={w.day} act={act} />
            ) : (
              <section>
                <h2>The hollow</h2>
                <p className="lh-help">
                  Walk to the Shrine to gather glow, choose doctrines, hold rites and set out. Walk
                  up to a Glimmer to give it a job or a blessing. Glimmers eat at the pot when
                  hungry and sleep in beds at night.
                </p>
                <p className="lh-sub">Build</p>
                {(Object.keys(BUILD_COSTS) as Exclude<StructureKind, 'shrine'>[]).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    disabled={w.moss < BUILD_COSTS[kind].moss}
                    onClick={() => setPlacing(kind)}
                  >
                    {BUILD_NAMES[kind]} <small>{BUILD_COSTS[kind].moss} moss</small>
                  </button>
                ))}
              </section>
            )}
            <ul className="lh-log">
              {w.log.slice(0, 5).map((line, i) => (
                <li key={`${i}-${line}`}>{line}</li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </main>
  );
}

const BUILD_NAMES: Record<Exclude<StructureKind, 'shrine'>, string> = {
  bed: 'Bed',
  garden: 'Mushroom garden',
  pot: 'Cooking pot',
  mossbed: 'Moss bed',
  lantern: 'Lantern',
};
const JOB_NAMES: Record<Job, string> = {
  idle: 'Idle',
  forage: 'Forage moss',
  tend: 'Tend gardens',
  light: 'Keep lanterns',
};

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <span className="lh-need">
      <span className="lh-need-label">{label}</span>
      <span className="lh-need-bar">
        <span style={{ width: `${value}%`, background: value < 30 ? '#e2725b' : '#ffd27a' }} />
      </span>
    </span>
  );
}

function GlimmerCard({
  g,
  day,
  act,
}: {
  g: Glimmer;
  day: number;
  act: (fn: (w: World) => World) => void;
}) {
  return (
    <section>
      <h2>
        <span className="lh-glimmer" style={{ background: `hsl(${g.hue} 90% 70%)` }} /> {g.name}
      </h2>
      <p className="lh-help">
        Level {g.level} · {g.trait}: {TRAIT_TEXT[g.trait]}
      </p>
      <Bar label="Fed" value={g.hunger} />
      <Bar label="Cheer" value={g.cheer} />
      <p className="lh-sub">Job</p>
      <div className="lh-jobs">
        {(Object.keys(JOB_NAMES) as Job[]).map((job) => (
          <button
            key={job}
            type="button"
            className={g.job === job ? 'active' : ''}
            onClick={() => act((w) => assign(w, g.id, job))}
          >
            {JOB_NAMES[job]}
          </button>
        ))}
      </div>
      <button type="button" disabled={g.blessed === day} onClick={() => act((w) => bless(w, g.id))}>
        {g.blessed === day ? 'Blessed today' : 'Bless'}
      </button>
    </section>
  );
}

const JOB_MARK: Record<Exclude<Job, 'idle'>, string> = { forage: '🌿', tend: '🍄', light: '✦' };

const STRUCTURE_COLOURS: Record<StructureKind, string> = {
  shrine: '#ffd27a',
  bed: '#8a6a4a',
  garden: '#6a4a2a',
  pot: '#4a4a52',
  mossbed: '#4f8a46',
  lantern: '#ffcf7a',
};

function drawHome(
  canvas: HTMLCanvasElement | null,
  w: World,
  placing: Placing,
  ghost: { x: number; y: number } | null,
) {
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return;
  const u = canvas.width / HOME_W;
  pen.fillStyle = '#22301f';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = '#2b3b27';
  for (let i = 0; i < 60; i++) {
    pen.beginPath();
    pen.arc(
      ((i * 97) % HOME_W) * u,
      ((i * 53) % HOME_H) * u,
      u * (0.4 + (i % 3) * 0.2),
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  // Roots round the edge of the hollow.
  pen.strokeStyle = '#3a2a1c';
  pen.lineWidth = u * 0.8;
  pen.strokeRect(u * 0.4, u * 0.4, canvas.width - u * 0.8, canvas.height - u * 0.8);
  for (const s of w.structures) {
    const x = s.x * u;
    const y = s.y * u;
    pen.fillStyle = STRUCTURE_COLOURS[s.kind];
    if (s.kind === 'shrine') {
      // Stepped stone, a carved arch and a flame that grows with the glow waiting there.
      const tier = shrineTier(w);
      pen.fillStyle = '#6a6458';
      pen.fillRect(x - u * 1.6, y + u * 0.5, u * 3.2, u * 0.5);
      pen.fillStyle = '#7d776a';
      pen.fillRect(x - u * 1.2, y, u * 2.4, u * 0.55);
      pen.fillStyle = '#8f8878';
      pen.beginPath();
      pen.moveTo(x - u * 0.8, y);
      pen.lineTo(x - u * 0.8, y - u * 1.2);
      pen.arc(x, y - u * 1.2, u * 0.8, Math.PI, 0);
      pen.lineTo(x + u * 0.8, y);
      pen.closePath();
      pen.fill();
      for (let i = 0; i < tier; i++) {
        pen.fillStyle = '#ffd27a';
        pen.beginPath();
        pen.arc(x - u * 0.6 + i * u * 0.4, y + u * 0.27, u * 0.09, 0, Math.PI * 2);
        pen.fill();
      }
      const glow = Math.min(1, w.shrineGlow / 20);
      const flicker = 1 + Math.sin(performance.now() / 140) * 0.08;
      const halo = pen.createRadialGradient(
        x,
        y - u * 1.1,
        0,
        x,
        y - u * 1.1,
        u * (1.5 + glow * 2.5),
      );
      halo.addColorStop(0, `rgba(255, 220, 140, ${0.35 + glow * 0.4})`);
      halo.addColorStop(1, 'rgba(255, 220, 140, 0)');
      pen.fillStyle = halo;
      pen.beginPath();
      pen.arc(x, y - u * 1.1, u * (1.5 + glow * 2.5), 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#ffe9a8';
      pen.beginPath();
      pen.ellipse(
        x,
        y - u * 1.1,
        u * (0.2 + glow * 0.2) * flicker,
        u * (0.35 + glow * 0.35) * flicker,
        0,
        0,
        Math.PI * 2,
      );
      pen.fill();
    } else if (s.kind === 'lantern') {
      pen.fillStyle = '#5a4a3a';
      pen.fillRect(x - u * 0.08, y - u * 1, u * 0.16, u * 1.2);
      pen.fillStyle = '#ffcf7a';
      pen.beginPath();
      pen.arc(x, y - u * 1, u * 0.3, 0, Math.PI * 2);
      pen.fill();
    } else if (s.kind === 'garden') {
      pen.fillRect(x - u * 0.9, y - u * 0.6, u * 1.8, u * 1.2);
      pen.fillStyle = '#e2725b';
      for (let i = 0; i < 3; i++) {
        pen.beginPath();
        pen.arc(x - u * 0.5 + i * u * 0.5, y, u * 0.2, 0, Math.PI * 2);
        pen.fill();
      }
    } else if (s.kind === 'mossbed') {
      pen.beginPath();
      pen.ellipse(x, y, u * 1, u * 0.6, 0, 0, Math.PI * 2);
      pen.fill();
    } else if (s.kind === 'pot') {
      pen.beginPath();
      pen.arc(x, y, u * 0.6, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#c96a3a';
      pen.beginPath();
      pen.arc(x, y - u * 0.1, u * 0.4, 0, Math.PI * 2);
      pen.fill();
    } else {
      pen.fillRect(x - u * 0.5, y - u * 0.35, u * 1, u * 0.7);
    }
  }
  for (const g of w.flock) {
    const x = g.x * u;
    const y = g.y * u;
    const glow = pen.createRadialGradient(x, y, 0, x, y, u * 1.2);
    glow.addColorStop(0, `hsla(${g.hue}, 90%, 70%, 0.55)`);
    glow.addColorStop(1, `hsla(${g.hue}, 90%, 70%, 0)`);
    pen.fillStyle = glow;
    pen.beginPath();
    pen.arc(x, y, u * 1.2, 0, Math.PI * 2);
    pen.fill();
    const bob =
      g.doing === 'work'
        ? Math.abs(Math.sin(performance.now() / 120 + g.id)) * u * 0.15
        : Math.sin(performance.now() / 500 + g.id) * u * 0.05;
    const r = u * (0.3 + g.level * 0.03);
    pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
    pen.beginPath();
    pen.ellipse(x, y + r * 0.9, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = `hsl(${g.hue}, 90%, ${g.doing === 'sleep' ? 50 : 75}%)`;
    pen.beginPath();
    pen.arc(x, y - bob, r, 0, Math.PI * 2);
    pen.fill();
    // A face: closed eyes when asleep, a frown when glum.
    pen.strokeStyle = pen.fillStyle = '#2a1a10';
    pen.lineWidth = Math.max(1, u * 0.06);
    if (g.doing === 'sleep') {
      pen.beginPath();
      pen.moveTo(x - r * 0.5, y - bob - r * 0.1);
      pen.lineTo(x - r * 0.2, y - bob - r * 0.1);
      pen.moveTo(x + r * 0.2, y - bob - r * 0.1);
      pen.lineTo(x + r * 0.5, y - bob - r * 0.1);
      pen.stroke();
    } else {
      pen.fillRect(x - r * 0.45, y - bob - r * 0.25, r * 0.2, r * 0.3);
      pen.fillRect(x + r * 0.25, y - bob - r * 0.25, r * 0.2, r * 0.3);
      pen.beginPath();
      if (g.cheer < 30) pen.arc(x, y - bob + r * 0.45, r * 0.25, Math.PI * 1.15, Math.PI * 1.85);
      else pen.arc(x, y - bob + r * 0.15, r * 0.25, Math.PI * 0.15, Math.PI * 0.85);
      pen.stroke();
    }
    if (g.job !== 'idle' && g.doing === 'work') {
      pen.font = `${Math.round(u * 0.5)}px system-ui`;
      pen.textAlign = 'center';
      pen.fillText(JOB_MARK[g.job], x + r, y - bob - r);
    }
    if (g.hunger < 25 || g.cheer < 25) {
      pen.fillStyle = '#ff6a5b';
      pen.font = `bold ${Math.round(u * 0.7)}px system-ui`;
      pen.textAlign = 'center';
      pen.fillText('!', x, y - u * 0.6);
    }
    if (g.doing === 'sleep') {
      pen.fillStyle = '#bde7ff';
      pen.font = `${Math.round(u * 0.5)}px system-ui`;
      pen.fillText('z', x + u * 0.4, y - u * 0.4);
    }
  }
  // Wick, with a lantern, and a faint ring showing how near it must stand to talk.
  const wx = w.wick.x * u;
  const wy = w.wick.y * u;
  pen.strokeStyle = 'rgba(255, 210, 122, 0.18)';
  pen.lineWidth = 1;
  pen.beginPath();
  pen.arc(wx, wy, u * 1.8, 0, Math.PI * 2);
  pen.stroke();
  pen.fillStyle = '#c9a77a';
  pen.beginPath();
  pen.arc(wx, wy, u * 0.45, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#ffd27a';
  pen.beginPath();
  pen.arc(wx + u * 0.45, wy - u * 0.3, u * 0.18, 0, Math.PI * 2);
  pen.fill();
  if (placing && ghost) {
    pen.strokeStyle = canBuild(w, placing, ghost.x, ghost.y) ? '#9fe08a' : '#e2725b';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(ghost.x * u, ghost.y * u, u * 0.9, 0, Math.PI * 2);
    pen.stroke();
  }
  // Dusk and night darken the hollow, but for the lanterns and the Shrine.
  const night = isNight(w) ? 0.55 : w.clock > 95 ? ((w.clock - 95) / 17) * 0.55 : 0;
  if (night > 0) {
    pen.fillStyle = `rgba(10, 12, 30, ${night})`;
    pen.fillRect(0, 0, canvas.width, canvas.height);
  }
}

const NODE_ICON: Record<NodeKind, string> = {
  fight: '⚔',
  elite: '☠',
  boon: '✦',
  rest: '♥',
  forage: '🌿',
  cage: '⌂',
  boss: '♛',
};
const NODE_NAME: Record<NodeKind, string> = {
  fight: 'Shades',
  elite: 'A hulking shade',
  boon: 'A wayside shrine',
  rest: 'A resting stump',
  forage: 'A foraging glade',
  cage: 'A Gloom-cage',
  boss: 'The keeper',
};

/** A run: the region's map between rooms, and the rooms themselves. */
function Gloomwood({ crusade, onDone }: { crusade: Crusade; onDone: (c: Crusade) => void }) {
  const run = useRef(crusade);
  const keys = useKeys();
  const canvas = useRef<HTMLCanvasElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const buttons = useRef({ attack: false, roll: false, bolt: false });
  const [, setTick] = useState(0);
  const c = run.current;
  const region = REGIONS[c.region];

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const r = run.current;
      if (r.phase === 'room') {
        let { x: mx, y: my } = keys.axis();
        if (touch.current) {
          mx = touch.current.x - r.x;
          my = touch.current.y - r.y;
          if (Math.hypot(mx, my) < 0.4) mx = my = 0;
        }
        const attack = keys.take(' ') || keys.take('j') || buttons.current.attack;
        const roll = keys.take('shift') || keys.take('k') || buttons.current.roll;
        const bolt = keys.take('e') || keys.take('l') || buttons.current.bolt;
        buttons.current = { attack: false, roll: false, bolt: false };
        const hearts = r.hearts;
        stepRoom(r, { mx, my, attack, roll, bolt }, dt);
        if (attack) audio.play('throw');
        if (r.hearts < hearts) audio.play('burned');
        drawRoom(canvas.current, r);
      }
      setTick((n) => (n + 1) % 1000000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [keys]);

  const toRoom = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * ROOM_W,
      y: ((e.clientY - rect.top) / rect.height) * ROOM_H,
    };
  };
  const hearts = `${'♥'.repeat(Math.ceil(c.hearts))}${'♡'.repeat(Math.max(0, c.maxHearts - Math.ceil(c.hearts)))}`;
  return (
    <main className="lh-screen lh-run">
      <div className="lh-run-head">
        <span>{hearts}</span>
        <span>{region.name}</span>
        <span>{WEAPONS[c.weapon].name}</span>
        <span>
          Bolt {'◆'.repeat(Math.floor(c.bolt))}
          {'◇'.repeat(3 - Math.floor(c.bolt))}
        </span>
        <span>
          🍄 {c.haul.food} · 🌿 {c.haul.moss} · ✦ {c.haul.glow} · {c.haul.freed} freed
        </span>
      </div>
      {c.phase === 'map' && (
        <div className="lh-map">
          {c.map.map((layer, l) => (
            <div key={l} className="lh-layer">
              {layer.map((node, i) => {
                const open = l === c.layer + 1 && choices(c).includes(i);
                const here = l === c.layer && i === c.node;
                return (
                  <button
                    key={i}
                    type="button"
                    className={`lh-node ${here ? 'here' : ''} ${l <= c.layer ? 'past' : ''}`}
                    disabled={!open}
                    onClick={() => {
                      enter(run.current, i);
                      audio.play('doorOpen');
                      setTick((n) => n + 1);
                    }}
                  >
                    <span className="lh-node-icon">{NODE_ICON[node.kind]}</span>
                    <small>{node.kind === 'boss' ? region.boss : NODE_NAME[node.kind]}</small>
                  </button>
                );
              })}
            </div>
          ))}
          {c.boons.length > 0 && (
            <p className="lh-help">Boons: {c.boons.map((b) => BOONS[b].name).join(', ')}</p>
          )}
        </div>
      )}
      {c.phase === 'boon' && (
        <div className="lh-boons">
          <h2>A wayside shrine offers a boon</h2>
          {c.offer.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => {
                chooseBoon(run.current, b);
                audio.play('select');
                setTick((n) => n + 1);
              }}
            >
              <strong>{BOONS[b].name}</strong>
              <small>{BOONS[b].text}</small>
            </button>
          ))}
        </div>
      )}
      {(c.phase === 'room' || c.phase === 'over') && (
        <>
          <canvas
            ref={canvas}
            className="lh-canvas"
            width={ROOM_W * 40}
            height={ROOM_H * 40}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              touch.current = toRoom(e);
            }}
            onPointerMove={(e) => {
              if (touch.current) touch.current = toRoom(e);
            }}
            onPointerUp={() => (touch.current = null)}
            onPointerCancel={() => (touch.current = null)}
          />
          <div className="lh-run-actions">
            <button
              type="button"
              className="lh-swing"
              onPointerDown={() => (buttons.current.attack = true)}
            >
              Swing
            </button>
            <button
              type="button"
              className="lh-swing"
              onPointerDown={() => (buttons.current.roll = true)}
            >
              Roll
            </button>
            <button
              type="button"
              className="lh-swing"
              onPointerDown={() => (buttons.current.bolt = true)}
            >
              Bolt
            </button>
          </div>
          <p className="lh-help">
            WASD or arrows to move (or hold on the room), Space to swing, Shift to roll, E for a
            glow bolt. Watch for the red: every shade shows its strike before it lands.
          </p>
        </>
      )}
      {c.phase === 'over' && (
        <div className="lh-over" role="status">
          <p>
            {c.over === 'won'
              ? `${region.boss} is beaten. The Glimmers it kept follow your light home.`
              : 'The Gloom closes in. Wick limps home with half the haul.'}
          </p>
          <button type="button" onClick={() => onDone(run.current)}>
            Back to the hollow
          </button>
        </div>
      )}
      {c.phase === 'map' && (
        <button
          type="button"
          className="secondary lh-back"
          onClick={() => onDone({ ...run.current, over: null })}
        >
          Turn back home with the haul
        </button>
      )}
    </main>
  );
}

function drawRoom(canvas: HTMLCanvasElement | null, c: Crusade): void {
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return;
  const u = canvas.width / ROOM_W;
  pen.fillStyle = REGIONS[c.region].floor;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 40; i++) {
    pen.beginPath();
    pen.arc(
      ((i * 97 + c.layer * 13) % ROOM_W) * u,
      ((i * 53 + c.node * 7) % ROOM_H) * u,
      u * 0.6,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  // Telegraphs: where each strike will land.
  for (const e of c.enemies) {
    if (e.state !== 'windup') continue;
    pen.fillStyle = 'rgba(255, 70, 50, 0.28)';
    pen.strokeStyle = 'rgba(255, 90, 70, 0.8)';
    pen.lineWidth = 2;
    if (e.kind === 'hulk' || (e.kind === 'boss' && e.pattern % 4 === 0)) {
      pen.beginPath();
      pen.arc(e.x * u, e.y * u, (e.kind === 'boss' ? BOSS_SLAM : SLAM_RADIUS) * u, 0, Math.PI * 2);
      pen.fill();
      pen.stroke();
    } else if (
      e.kind === 'shade' ||
      e.kind === 'spitter' ||
      (e.kind === 'boss' && e.pattern % 4 === 1)
    ) {
      pen.beginPath();
      pen.moveTo(e.x * u, e.y * u);
      pen.lineTo((e.x + e.dx * 4) * u, (e.y + e.dy * 4) * u);
      pen.lineWidth = u * 0.5;
      pen.strokeStyle = 'rgba(255, 70, 50, 0.45)';
      pen.stroke();
    } else if (e.kind === 'boss') {
      pen.beginPath();
      pen.arc(e.x * u, e.y * u, enemyRadius('boss') * u * 1.4, 0, Math.PI * 2);
      pen.stroke();
    }
  }
  for (const e of c.enemies) {
    const r = enemyRadius(e.kind) * u;
    pen.fillStyle =
      e.kind === 'wisp'
        ? '#5b3f7a'
        : e.kind === 'spitter'
          ? '#2f4a3a'
          : e.kind === 'boss'
            ? '#0c0810'
            : '#0f1410';
    pen.beginPath();
    pen.arc(e.x * u, e.y * u, r, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = e.state === 'windup' ? '#ffffff' : '#ff6a5b';
    pen.fillRect(e.x * u - r * 0.4, e.y * u - r * 0.25, r * 0.25, r * 0.25);
    pen.fillRect(e.x * u + r * 0.15, e.y * u - r * 0.25, r * 0.25, r * 0.25);
    if (e.kind === 'boss' || e.kind === 'hulk') {
      pen.fillStyle = '#3a1a1a';
      pen.fillRect(e.x * u - r, e.y * u - r - 10, r * 2, 5);
      pen.fillStyle = '#e2725b';
      pen.fillRect(e.x * u - r, e.y * u - r - 10, r * 2 * Math.max(0, e.hp / e.maxHp), 5);
    }
  }
  for (const s of c.shots) {
    pen.fillStyle = s.friendly ? '#ffe8a0' : '#9a4ad0';
    pen.beginPath();
    pen.arc(s.x * u, s.y * u, u * (s.friendly ? 0.25 : 0.22), 0, Math.PI * 2);
    pen.fill();
  }
  for (const b of c.bursts) {
    pen.strokeStyle = `rgba(255, 200, 120, ${1 - b.t * 2.5})`;
    pen.lineWidth = 4;
    pen.beginPath();
    pen.arc(b.x * u, b.y * u, u * 2.2 * (0.4 + b.t * 1.5), 0, Math.PI * 2);
    pen.stroke();
  }
  // Wick: blinking while hurt, a streak while rolling, the weapon's arc while swinging.
  if (!(c.invuln > 0 && Math.floor(c.invuln * 12) % 2 === 0)) {
    pen.fillStyle = c.roll > 0 ? '#e8d0a8' : '#c9a77a';
    pen.beginPath();
    pen.arc(c.x * u, c.y * u, u * 0.45, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#ffd27a';
    pen.beginPath();
    pen.arc((c.x + c.fx * 0.5) * u, (c.y + c.fy * 0.5) * u, u * 0.18, 0, Math.PI * 2);
    pen.fill();
  }
  if (c.swing < 0.18) {
    const weapon = WEAPONS[c.weapon];
    const reach = weapon.range * (c.boons.includes('longReach') ? 1.25 : 1) * u;
    const facing = Math.atan2(c.fy, c.fx);
    pen.fillStyle = `rgba(255, 220, 140, ${0.45 - c.swing * 2})`;
    pen.beginPath();
    pen.moveTo(c.x * u, c.y * u);
    pen.arc(c.x * u, c.y * u, reach, facing - weapon.arc / 2, facing + weapon.arc / 2);
    pen.closePath();
    pen.fill();
  }
  const glow = pen.createRadialGradient(c.x * u, c.y * u, u * 4, c.x * u, c.y * u, u * 16);
  glow.addColorStop(0, 'rgba(6, 8, 6, 0)');
  glow.addColorStop(1, 'rgba(6, 8, 6, 0.45)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, canvas.width, canvas.height);
}
