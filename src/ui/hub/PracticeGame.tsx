import { useEffect, useRef, useState } from 'react';
import { audio } from '../../game/audio/audioManager';
import { ENEMY_SPECS, type EnemyKind } from '../../game/enemies/enemyKinds';
import type { Point } from '../../game/navigation/NavGrid';
import {
  caught,
  PRACTICE_ARENA,
  PRACTICE_STRIKES,
  stepToward,
  strikeAt,
  type Strike,
} from '../../game/hub/practice';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/en';

type Phase = 'approach' | 'windup' | 'strike' | 'rest' | 'done';

interface Round {
  phase: Phase;
  timer: number;
  beast: Point;
  warden: Point;
  aim: Point | null;
  keys: Set<string>;
  strike: Strike | null;
  count: number;
  dodged: number;
  last: boolean | null;
}

const APPROACH = 0.6;
const FLASH = 0.35;
const REST = 0.7;

const fresh = (): Round => ({
  phase: 'rest',
  timer: 0.8,
  beast: { x: 0, z: -5 },
  warden: { x: 0, z: 4 },
  aim: null,
  keys: new Set(),
  strike: null,
  count: 0,
  dodged: 0,
  last: null,
});

/**
 * Telegraph practice, played: a top-down ring with a beast already beaten and the Warden. The
 * beast winds up its own attack at the Warden (its real tell and timing); tap or hold where the Warden
 * should walk (or use the arrow keys) and step out of the marked ground
 * before it lands. Slow motion halves the pace while the tells are learnt.
 */
export function PracticeGame({ kind, onClose }: { kind: EnemyKind; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const round = useRef<Round>(fresh());
  const [slow, setSlow] = useState(false);
  const slowRef = useRef(false);
  slowRef.current = slow;
  const [score, setScore] = useState({ count: 0, dodged: 0, done: false });
  const spec = ENEMY_SPECS[kind];

  useEffect(() => {
    const down = (e: KeyboardEvent) => round.current.keys.add(e.key);
    const up = (e: KeyboardEvent) => round.current.keys.delete(e.key);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    let frame = 0;
    let before = performance.now();
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(0.05, (now - before) / 1000) * (slowRef.current ? 0.5 : 1);
      before = now;
      const g = round.current;
      // The Warden walks toward the finger, or by the keys.
      const k = g.keys;
      const kx =
        (k.has('ArrowRight') || k.has('d') ? 1 : 0) - (k.has('ArrowLeft') || k.has('a') ? 1 : 0);
      const kz =
        (k.has('ArrowDown') || k.has('s') ? 1 : 0) - (k.has('ArrowUp') || k.has('w') ? 1 : 0);
      const aim = kx || kz ? { x: g.warden.x + kx * 5, z: g.warden.z + kz * 5 } : g.aim;
      if (aim && g.phase !== 'done') g.warden = stepToward(g.warden, aim, dt);
      g.timer -= dt;
      if (g.phase === 'rest' && g.timer <= 0) {
        if (g.count >= PRACTICE_STRIKES) {
          g.phase = 'done';
          setScore({ count: g.count, dodged: g.dodged, done: true });
          audio.play(g.dodged === g.count ? 'unlock' : 'select');
        } else {
          g.strike = strikeAt(kind, g.beast, g.warden);
          g.phase = 'approach';
          g.timer = APPROACH;
        }
      } else if (g.phase === 'approach' && g.strike) {
        const s = g.strike;
        const k2 = Math.min(1, dt / Math.max(0.01, g.timer + dt));
        g.beast = {
          x: g.beast.x + (s.from.x - g.beast.x) * k2,
          z: g.beast.z + (s.from.z - g.beast.z) * k2,
        };
        if (g.timer <= 0) {
          // Re-aimed at the moment the tell starts: from here the Warden must move.
          g.strike = strikeAt(kind, g.beast, g.warden);
          g.phase = 'windup';
          g.timer = g.strike.windup;
        }
      } else if (g.phase === 'windup' && g.timer <= 0 && g.strike) {
        const hit = caught(g.strike.shape, g.warden);
        g.count += 1;
        if (!hit) g.dodged += 1;
        g.last = !hit;
        g.phase = 'strike';
        g.timer = FLASH;
        if (g.strike.shape.kind === 'lane') {
          const l = g.strike.shape;
          const end = { x: l.x + l.dx * l.length, z: l.z + l.dz * l.length };
          const r = Math.hypot(end.x, end.z);
          const keep = Math.min(1, (PRACTICE_ARENA - 1.5) / Math.max(r, 0.01));
          g.beast = { x: end.x * keep, z: end.z * keep };
        }
        audio.play(hit ? 'land' : 'select');
        setScore({ count: g.count, dodged: g.dodged, done: false });
      } else if (g.phase === 'strike' && g.timer <= 0) {
        g.phase = 'rest';
        g.timer = REST;
      }
      draw(g);
    };
    const draw = (g: Round) => {
      const el = canvas.current;
      const pen = el?.getContext('2d');
      if (!el || !pen) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (el.width !== Math.round(w * ratio)) {
        el.width = Math.round(w * ratio);
        el.height = Math.round(h * ratio);
      }
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      const scale = (Math.min(w, h) / 2 - 6) / PRACTICE_ARENA;
      const px = (x: number) => w / 2 + x * scale;
      const pz = (z: number) => h / 2 + z * scale;
      pen.clearRect(0, 0, w, h);
      pen.fillStyle = '#5f8a46';
      pen.beginPath();
      pen.arc(w / 2, h / 2, PRACTICE_ARENA * scale, 0, Math.PI * 2);
      pen.fill();
      pen.strokeStyle = '#c9b48a';
      pen.lineWidth = 4;
      pen.stroke();
      // The tell: the marked ground, filling as the strike comes.
      const s = g.strike;
      if (s && (g.phase === 'windup' || g.phase === 'strike')) {
        const fill = g.phase === 'strike' ? 1 : 1 - Math.max(0, g.timer) / s.windup;
        pen.fillStyle =
          g.phase === 'strike'
            ? 'rgba(255, 70, 40, 0.75)'
            : `rgba(255, 90, 50, ${0.18 + fill * 0.35})`;
        pen.strokeStyle = 'rgba(255, 220, 160, 0.9)';
        pen.lineWidth = 2;
        if (s.shape.kind === 'circle') {
          pen.beginPath();
          pen.arc(px(s.shape.x), pz(s.shape.z), s.shape.r * scale, 0, Math.PI * 2);
          pen.fill();
          pen.stroke();
          pen.beginPath();
          pen.arc(px(s.shape.x), pz(s.shape.z), s.shape.r * scale * fill, 0, Math.PI * 2);
          pen.stroke();
        } else {
          const l = s.shape;
          pen.save();
          pen.translate(px(l.x), pz(l.z));
          pen.rotate(Math.atan2(l.dz, l.dx));
          pen.fillRect(0, (-l.width / 2) * scale, l.length * scale, l.width * scale);
          pen.strokeRect(0, (-l.width / 2) * scale, l.length * scale * fill, l.width * scale);
          pen.restore();
        }
      }
      // The beast.
      const r = Math.max(0.7, (spec.radius || 1) * 0.9) * scale;
      pen.fillStyle = g.phase === 'windup' ? '#c8432f' : '#7a3a2a';
      pen.beginPath();
      pen.arc(px(g.beast.x), pz(g.beast.z), r, 0, Math.PI * 2);
      pen.fill();
      // The Warden.
      pen.fillStyle = '#2e5f8a';
      pen.beginPath();
      pen.arc(px(g.warden.x), pz(g.warden.z), 0.5 * scale, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#e8c87a';
      pen.beginPath();
      pen.ellipse(
        px(g.warden.x),
        pz(g.warden.z) - 0.35 * scale,
        0.6 * scale,
        0.22 * scale,
        0,
        0,
        Math.PI * 2,
      );
      pen.fill();
      if (g.phase === 'strike' && g.last !== null) {
        pen.fillStyle = g.last ? '#fff6dc' : '#ffd0c0';
        pen.font = '800 18px system-ui, sans-serif';
        pen.textAlign = 'center';
        pen.fillText(
          g.last ? t('hub.practice.dodged') : t('hub.practice.hit'),
          px(g.warden.x),
          pz(g.warden.z) - 1.4 * scale,
        );
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [kind, spec]);

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const el = canvas.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const scale = (Math.min(rect.width, rect.height) / 2 - 6) / PRACTICE_ARENA;
    round.current.aim = {
      x: (event.clientX - rect.left - rect.width / 2) / scale,
      z: (event.clientY - rect.top - rect.height / 2) / scale,
    };
  };

  const again = () => {
    round.current = fresh();
    setScore({ count: 0, dodged: 0, done: false });
  };

  return (
    <aside
      className="hub-panel range-game"
      role="dialog"
      aria-label={t('hub.practice.title', { name: spec.name })}
    >
      <h2>{t('hub.practice.title', { name: spec.name })}</h2>
      <p className="note">
        {t(`hub.practice.how.${spec.attack === 'none' ? 'spit' : spec.attack}` as MessageKey)}
      </p>
      <div className="range-score">
        <span>{t('hub.practice.left', { left: PRACTICE_STRIKES - score.count })}</span>
        <strong>{t('hub.practice.score', { dodged: score.dodged, count: score.count })}</strong>
        <label className="practice-slow">
          <input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} />{' '}
          {t('hub.practice.slow')}
        </label>
      </div>
      <canvas
        ref={canvas}
        className="range-canvas practice-canvas"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          point(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') point(e);
        }}
      />
      {score.done && (
        <div className="range-result" role="status">
          <strong>
            {score.dodged === score.count
              ? t('hub.practice.perfect')
              : t('hub.practice.done', { dodged: score.dodged, count: score.count })}
          </strong>
        </div>
      )}
      <div className="menu-actions">
        {score.done && (
          <button type="button" className="primary" onClick={again}>
            {t('hub.range.again')}
          </button>
        )}
        <button type="button" className={score.done ? 'secondary' : 'primary'} onClick={onClose}>
          {t('hub.back')}
        </button>
      </div>
    </aside>
  );
}
