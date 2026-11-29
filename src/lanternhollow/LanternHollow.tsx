import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../game/audio/audioManager';
import {
  affords,
  build,
  COSTS,
  feed,
  homecoming,
  newHollow,
  parseHollow,
  rest,
  sing,
  TRAIT_NOTES,
  upgrade,
  type Hollow,
} from './hollow';
import {
  DOOR_SPOTS,
  ROOM_H,
  ROOM_W,
  ROOMS,
  shadeRadius,
  startRun,
  stepRun,
  takeDoor,
  type RoomKind,
  type RunState,
} from './run';

const STORE_KEY = 'dandori-lantern-hollow';

function load(): Hollow {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed = raw ? parseHollow(JSON.parse(raw)) : null;
    return parsed ?? newHollow(Date.now() % 997);
  } catch {
    return newHollow(7);
  }
}

function save(hollow: Hollow): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(hollow));
  } catch {
    // Nowhere to keep it: the hollow lasts as long as this visit.
  }
}

const DOOR_ICON: Record<RoomKind, string> = { moss: 'Moss', food: 'Mushrooms', cage: 'A cage' };

/** One bar of a Glimmer's needs. */
function Need({ label, value }: { label: string; value: number }) {
  return (
    <span className="lh-need" title={`${label}: ${Math.round(value)}`}>
      <span className="lh-need-label">{label}</span>
      <span className="lh-need-bar">
        <span style={{ width: `${value}%`, background: value < 30 ? '#e2725b' : '#ffd27a' }} />
      </span>
    </span>
  );
}

/** Lantern Hollow: the hollow and its flock, and runs into the Gloomwood. */
export default function LanternHollow({ onLeave }: { onLeave: () => void }) {
  const [hollow, setHollow] = useState<Hollow>(load);
  const [run, setRun] = useState<RunState | null>(null);
  const update = useCallback((next: Hollow) => {
    setHollow(next);
    save(next);
  }, []);

  const endRun = useCallback(
    (finished: RunState) => {
      const fell = finished.over === 'fell';
      update(homecoming(hollow, finished.haul, fell, finished.seed));
      audio.play(fell ? 'fail' : 'rankGold');
      setRun(null);
    },
    [hollow, update],
  );

  if (run) return <Gloomwood run={run} onDone={endRun} />;

  const can = (what: Parameters<typeof affords>[1]) => affords(hollow, what);
  return (
    <main className="lh-screen">
      <div className="lh-panel">
        <header className="lh-head">
          <h1>Lantern Hollow</h1>
          <span>Night {hollow.day}</span>
          <button type="button" className="secondary small" onClick={onLeave}>
            Climb back up
          </button>
        </header>
        <p className="lh-stock">
          <span>✦ {hollow.glow} glow</span>
          <span>🍄 {hollow.food} mushrooms</span>
          <span>🌿 {hollow.moss} moss</span>
          <span>
            {hollow.built.beds} beds · {hollow.built.gardens} gardens · {hollow.built.lanterns}{' '}
            lanterns
          </span>
        </p>
        {hollow.flock.length === 0 ? (
          <p className="lh-empty">
            The hollow is empty. Go out into the Gloomwood: there are Glimmers caught in cages
            there, waiting for a lantern.
          </p>
        ) : (
          <ul className="lh-flock">
            {hollow.flock.map((g) => (
              <li key={g.id}>
                <span
                  className="lh-glimmer"
                  style={{
                    background: `hsl(${g.hue} 90% 70%)`,
                    boxShadow: `0 0 12px hsl(${g.hue} 90% 60%)`,
                  }}
                  aria-hidden="true"
                />
                <span className="lh-name">
                  <strong>{g.name}</strong>
                  <small title={TRAIT_NOTES[g.trait]}>{g.trait}</small>
                </span>
                <Need label="Fed" value={g.hunger} />
                <Need label="Cheer" value={g.cheer} />
              </li>
            ))}
          </ul>
        )}
        <div className="lh-actions">
          <button type="button" disabled={hollow.food === 0} onClick={() => update(feed(hollow))}>
            Feed the flock
          </button>
          <button type="button" disabled={hollow.sung} onClick={() => update(sing(hollow))}>
            {hollow.sung ? 'Sung tonight' : 'Lantern Song'}
          </button>
          <button
            type="button"
            className="lh-go"
            onClick={() =>
              setRun(startRun(hollow.day * 131 + hollow.runs * 17, hollow.upgrades, hollow.runs))
            }
          >
            Into the Gloomwood
          </button>
          <button type="button" className="secondary" onClick={() => update(rest(hollow))}>
            Rest till morning
          </button>
        </div>
        <div className="lh-build">
          <button type="button" disabled={!can('bed')} onClick={() => update(build(hollow, 'bed'))}>
            Bed ({COSTS.bed.moss} moss)
          </button>
          <button
            type="button"
            disabled={!can('garden')}
            onClick={() => update(build(hollow, 'garden'))}
          >
            Garden ({COSTS.garden.moss} moss)
          </button>
          <button
            type="button"
            disabled={!can('lantern')}
            onClick={() => update(build(hollow, 'lantern'))}
          >
            Lantern ({COSTS.lantern.moss} moss, {COSTS.lantern.glow} glow)
          </button>
          <button
            type="button"
            disabled={!can('reach')}
            onClick={() => update(upgrade(hollow, 'reach'))}
          >
            Wider swing ({COSTS.reach.glow} glow)
          </button>
          <button
            type="button"
            disabled={!can('hearts')}
            onClick={() => update(upgrade(hollow, 'hearts'))}
          >
            Another heart ({COSTS.hearts.glow} glow)
          </button>
        </div>
        <ul className="lh-log">
          {hollow.log.map((line, i) => (
            <li key={`${i}-${line}`}>{line}</li>
          ))}
        </ul>
        <p className="lh-help">
          Feed the flock and sing to them each night, or they drift away. Beds keep them cheerful,
          gardens grow mushrooms, lanterns give off glow. In the Gloomwood: walk with WASD or the
          arrows (or hold on the screen), swing your lantern with Space (or the Swing button), and
          walk through a door to choose the next room.
        </p>
      </div>
    </main>
  );
}

/** A run, drawn on a canvas: darkness, and Wick's lantern light. */
function Gloomwood({ run, onDone }: { run: RunState; onDone: (run: RunState) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef(run);
  const keys = useRef(new Set<string>());
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swing = useRef(false);
  const [hud, setHud] = useState({ hearts: run.hearts, room: 1, haul: run.haul, over: run.over });

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current.add(e.key.toLowerCase());
      if (e.key === ' ') {
        swing.current = true;
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = state.current;
      const k = keys.current;
      let mx =
        (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
      let my =
        (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
      if (touch.current) {
        mx = touch.current.x - s.x;
        my = touch.current.y - s.y;
        const len = Math.hypot(mx, my);
        if (len < 0.3) mx = my = 0;
      }
      const before = s.hearts;
      stepRun(s, { mx, my, swing: swing.current }, dt);
      if (swing.current) audio.play('throw');
      swing.current = false;
      if (s.hearts < before) audio.play('burned');
      if (takeDoor(s)) audio.play('doorOpen');
      draw(canvas.current, s);
      setHud({ hearts: s.hearts, room: s.room + 1, haul: { ...s.haul }, over: s.over });
      if (!s.over) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  /** A touch or click on the room, in room units. */
  const toRoom = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * ROOM_W,
      y: ((e.clientY - rect.top) / rect.height) * ROOM_H,
    };
  };

  return (
    <main className="lh-screen lh-run">
      <div className="lh-run-head">
        <span>
          {'♥'.repeat(hud.hearts)}
          {'♡'.repeat(Math.max(0, run.maxHearts - hud.hearts))}
        </span>
        <span>
          Room {hud.room} of {ROOMS}
        </span>
        <span>
          🍄 {hud.haul.food} · 🌿 {hud.haul.moss} · ✦ {hud.haul.freed} freed
        </span>
      </div>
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
        <button type="button" className="lh-swing" onPointerDown={() => (swing.current = true)}>
          Swing
        </button>
        {hud.over && (
          <div className="lh-over" role="status">
            <p>
              {hud.over === 'won'
                ? 'Every room cleared. The Glimmers follow your light home.'
                : 'The Gloom closes in. Wick limps home with half the haul.'}
            </p>
            <button type="button" onClick={() => onDone(state.current)}>
              Back to the hollow
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

/** Draws a room: mossy floor, shades, goods, the cage and doors, all in Wick's light. */
function draw(canvas: HTMLCanvasElement | null, s: RunState): void {
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return;
  const u = canvas.width / ROOM_W;
  pen.fillStyle = '#1d2a1f';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  // Moss tufts on the floor, the same in every room of a run.
  pen.fillStyle = '#26382a';
  for (let i = 0; i < 40; i++) {
    const x = ((i * 97 + s.seed) % ROOM_W) * u;
    const y = ((i * 53 + s.room * 7) % ROOM_H) * u;
    pen.beginPath();
    pen.arc(x, y, u * 0.6, 0, Math.PI * 2);
    pen.fill();
  }
  // Doors on the far wall, once the room is clear.
  if (s.doors) {
    DOOR_SPOTS.forEach((d, i) => {
      pen.fillStyle = '#3d2a1a';
      pen.fillRect((d.x - 0.6) * u, (d.y - 1.2) * u, 1.2 * u, 2.4 * u);
      pen.fillStyle = '#ffd27a';
      pen.font = `${Math.round(u * 0.55)}px system-ui, sans-serif`;
      pen.textAlign = 'right';
      pen.fillText(DOOR_ICON[s.doors?.[i] ?? 'moss'], (d.x - 0.9) * u, (d.y + 0.2) * u);
    });
  }
  for (const p of s.pickups) {
    pen.fillStyle = p.kind === 'food' ? '#e2725b' : '#7ccf6a';
    pen.beginPath();
    pen.arc(p.x * u, p.y * u, u * 0.3, 0, Math.PI * 2);
    pen.fill();
  }
  if (s.cage) {
    pen.fillStyle = '#bde7ff';
    pen.beginPath();
    pen.arc(s.cage.x * u, s.cage.y * u, u * 0.35, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = '#555';
    pen.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      pen.beginPath();
      pen.moveTo((s.cage.x + i * 0.25) * u, (s.cage.y - 0.7) * u);
      pen.lineTo((s.cage.x + i * 0.25) * u, (s.cage.y + 0.7) * u);
      pen.stroke();
    }
  }
  for (const shade of s.shades) {
    const r = shadeRadius(shade.kind) * u;
    pen.fillStyle =
      shade.kind === 'wisp' ? '#5b3f7a' : shade.kind === 'warden' ? '#120d16' : '#0f1410';
    pen.beginPath();
    pen.arc(shade.x * u, shade.y * u, r, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#ff6a5b';
    pen.fillRect(shade.x * u - r * 0.4, shade.y * u - r * 0.2, r * 0.25, r * 0.25);
    pen.fillRect(shade.x * u + r * 0.15, shade.y * u - r * 0.2, r * 0.25, r * 0.25);
  }
  // Wick, and the lantern's swing.
  const blink = s.invuln > 0 && Math.floor(s.invuln * 10) % 2 === 0;
  if (!blink) {
    pen.fillStyle = '#c9a77a';
    pen.beginPath();
    pen.arc(s.x * u, s.y * u, u * 0.45, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#ffd27a';
    pen.beginPath();
    pen.arc((s.x + 0.4) * u, (s.y - 0.3) * u, u * 0.18, 0, Math.PI * 2);
    pen.fill();
  }
  if (s.swing < 0.25) {
    pen.strokeStyle = `rgba(255, 210, 122, ${1 - s.swing * 4})`;
    pen.lineWidth = 4;
    pen.beginPath();
    pen.arc(s.x * u, s.y * u, s.reach * u * (0.6 + s.swing * 1.6), 0, Math.PI * 2);
    pen.stroke();
  }
  // The dark, cut away round Wick's lantern.
  const glow = pen.createRadialGradient(s.x * u, s.y * u, u * 1.5, s.x * u, s.y * u, u * 7);
  glow.addColorStop(0, 'rgba(8, 10, 8, 0)');
  glow.addColorStop(1, 'rgba(8, 10, 8, 0.85)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, canvas.width, canvas.height);
}
