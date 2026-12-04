import { useEffect, useRef, useState } from 'react';
import type { CampaignState } from '../../game/campaign/campaign';
import { audio } from '../../game/audio/audioManager';
import { useGameStore } from '../../game/core/gameStore';
import {
  BULL,
  flightTime,
  medalFor,
  RANGE_LENGTH,
  RANGE_MEDALS,
  RANGE_TARGETS,
  RANGE_THROWS,
  RING,
  scoreLanding,
  settleRange,
  targetAt,
  type RangeMedal,
} from '../../game/hub/range';
import { t } from '../../i18n/i18n';

const MEDAL_COLOUR: Record<RangeMedal['id'], string> = {
  bronze: '#c98a4a',
  silver: '#c8ccd4',
  gold: '#f0c040',
};

interface Flight {
  x: number;
  from: number;
  lands: number;
  throwIndex: number;
}

interface Pop {
  x: number;
  text: string;
  at: number;
  good: boolean;
}

/**
 * The throwing range, played: a side view of the range with the Warden at the left and three
 * targets swinging along it. A tap (or click) on the range throws a Sproutling to land there.
 */
export function RangeGame({ state, onClose }: { state: CampaignState; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const change = useGameStore((store) => store.changeCampaign);
  const [throws, setThrows] = useState(0);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const [result, setResult] = useState<{ coins: number; medal: RangeMedal | null } | null>(null);
  const game = useRef({ start: performance.now(), flights: [] as Flight[], pops: [] as Pop[] });
  const best = state.rangeBest;

  const reset = () => {
    game.current = { start: performance.now(), flights: [], pops: [] };
    scoreRef.current = 0;
    setThrows(0);
    setScore(0);
    setResult(null);
  };

  // Drawing and landing, every frame.
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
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
      const g = game.current;
      const now = (performance.now() - g.start) / 1000;
      const px = (x: number) => 36 + (x / RANGE_LENGTH) * (w - 52);
      const ground = h - 34;
      // Sky and grass.
      const sky = pen.createLinearGradient(0, 0, 0, ground);
      sky.addColorStop(0, '#9fd0ee');
      sky.addColorStop(1, '#dff0e6');
      pen.fillStyle = sky;
      pen.fillRect(0, 0, w, ground);
      pen.fillStyle = '#6f9a52';
      pen.fillRect(0, ground, w, h - ground);
      // Distance marks.
      pen.fillStyle = 'rgba(40, 60, 30, 0.5)';
      for (let x = 20; x < RANGE_LENGTH; x += 20) pen.fillRect(px(x) - 1, ground + 4, 2, 8);
      // The targets, where they are now (as the next throw would see them).
      const index = Math.min(throws, RANGE_THROWS - 1);
      RANGE_TARGETS.forEach((target, i) => {
        const x = px(targetAt(target, now, index));
        const ring = (RING / RANGE_LENGTH) * (w - 52);
        const bull = (BULL / RANGE_LENGTH) * (w - 52);
        const top = ground - 30 - i * 8;
        pen.fillStyle = '#6a4a2a';
        pen.fillRect(x - 2, top, 4, ground - top);
        pen.fillStyle = '#f4e8c8';
        pen.fillRect(x - ring, ground - 6, ring * 2, 6);
        pen.fillStyle = '#d8402a';
        pen.fillRect(x - bull, ground - 6, bull * 2, 6);
        pen.fillStyle = '#fff6dc';
        pen.font = '700 12px system-ui, sans-serif';
        pen.textAlign = 'center';
        pen.fillText(`×${target.worth}`, x, top - 6);
      });
      // The Warden at the throwing line.
      pen.fillStyle = '#2e5f8a';
      pen.fillRect(14, ground - 26, 14, 26);
      pen.fillStyle = '#e8c87a';
      pen.beginPath();
      pen.ellipse(21, ground - 30, 13, 4, 0, 0, Math.PI * 2);
      pen.fill();
      // Sproutlings in the air, and their landings.
      g.flights = g.flights.filter((f) => {
        const k = Math.min(1, (now - f.from) / (f.lands - f.from));
        const x = px(f.x * k);
        const y = ground - 22 + (22 - 6) * k - Math.sin(k * Math.PI) * (60 + f.x * 0.9);
        pen.fillStyle = '#e8522f';
        pen.beginPath();
        pen.ellipse(x, y, 6, 7, k * 6, 0, Math.PI * 2);
        pen.fill();
        if (k < 1) return true;
        const hit = scoreLanding(f.x, f.lands, f.throwIndex);
        g.pops.push({
          x: f.x,
          text: hit.points > 0 ? `+${hit.points}${hit.bull ? '!' : ''}` : t('hub.range.miss'),
          at: now,
          good: hit.points > 0,
        });
        audio.play(hit.points > 0 ? 'select' : 'land');
        scoreRef.current += hit.points;
        setScore(scoreRef.current);
        return false;
      });
      g.pops = g.pops.filter((p) => now - p.at < 1.2);
      for (const p of g.pops) {
        pen.fillStyle = p.good ? '#fff6dc' : 'rgba(40, 30, 20, 0.7)';
        pen.font = '800 16px system-ui, sans-serif';
        pen.textAlign = 'center';
        pen.fillText(p.text, px(p.x), ground - 50 - (now - p.at) * 30);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [throws]);

  // The round ends once the last Sproutling has landed.
  useEffect(() => {
    if (throws < RANGE_THROWS || result) return;
    const wait = setInterval(() => {
      if (game.current.flights.length > 0) return;
      clearInterval(wait);
      const settled = settleRange(state, scoreRef.current);
      change(() => settled.state);
      setResult({ coins: settled.coins, medal: settled.newMedal });
      audio.play(settled.newMedal ? 'unlock' : 'select');
    }, 100);
    return () => clearInterval(wait);
  }, [throws, result, state, change]);

  const throwAt = (clientX: number) => {
    const el = canvas.current;
    if (!el || throws >= RANGE_THROWS) return;
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left - 36) / (rect.width - 52)) * RANGE_LENGTH;
    if (x < 8) return;
    const now = (performance.now() - game.current.start) / 1000;
    const landX = Math.min(RANGE_LENGTH, x);
    game.current.flights.push({
      x: landX,
      from: now,
      lands: now + flightTime(landX),
      throwIndex: throws,
    });
    audio.play('throw');
    setThrows((n) => n + 1);
  };

  const medal = medalFor(best);
  return (
    <aside className="hub-panel range-game" role="dialog" aria-label={t('hub.range.title')}>
      <h2>{t('hub.range.title')}</h2>
      <p className="note">{t('hub.range.how')}</p>
      <div className="range-score">
        <span>{t('hub.range.throws', { left: RANGE_THROWS - throws })}</span>
        <strong>{t('hub.range.score', { score })}</strong>
        <span>
          {t('hub.range.best', { best })}
          {medal && <span className="range-medal" style={{ background: MEDAL_COLOUR[medal.id] }} />}
        </span>
      </div>
      <canvas
        ref={canvas}
        className="range-canvas"
        onPointerDown={(event) => throwAt(event.clientX)}
      />
      <p className="note">
        {RANGE_MEDALS.map((m) => t(`hub.range.medal.${m.id}`, { score: m.score })).join(' · ')}
      </p>
      {result && (
        <div className="range-result" role="status">
          <strong>{t('hub.range.done', { score })}</strong>
          {result.medal && (
            <p>
              <span className="range-medal" style={{ background: MEDAL_COLOUR[result.medal.id] }} />{' '}
              {t(`hub.range.won.${result.medal.id}`)}
              {result.coins > 0 && ` +${result.coins} 🪙`}
            </p>
          )}
        </div>
      )}
      <div className="menu-actions">
        {result && (
          <button type="button" className="primary" onClick={reset}>
            {t('hub.range.again')}
          </button>
        )}
        <button type="button" className={result ? 'secondary' : 'primary'} onClick={onClose}>
          {t('hub.back')}
        </button>
      </div>
    </aside>
  );
}
