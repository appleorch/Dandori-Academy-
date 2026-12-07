import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CampaignState } from '../../game/campaign/campaign';
import { audio } from '../../game/audio/audioManager';
import { useGameStore } from '../../game/core/gameStore';
import {
  BED_Y,
  BEDS_X,
  BELL_COLOURS,
  BELL_COUNT,
  bellTune,
  GRAZER_EVENT,
  GRAZER_GAME,
  GrazerField,
  judgeBells,
  meterAt,
  PLACE_MEDALS,
  placeBest,
  placeMedalFor,
  settlePlaceGame,
  skipsAtAll,
  skipsFor,
  SKIP_WINDOW,
  STONES,
  THROWER,
  TOO_HARD,
  touchdowns,
  tuneLength,
  type PlaceGameId,
  type PlaceMedal,
} from '../../game/hub/placeGames';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/en';

const MEDAL_COLOUR: Record<PlaceMedal['id'], string> = {
  bronze: '#c98a4a',
  silver: '#c8ccd4',
  gold: '#f0c040',
};

/** A canvas sized to its box at the screen's pixel ratio: the pen, and its size in CSS pixels. */
function fit(el: HTMLCanvasElement | null) {
  const pen = el?.getContext('2d');
  if (!el || !pen) return null;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const w = el.clientWidth;
  const h = el.clientHeight;
  if (el.width !== Math.round(w * ratio)) {
    el.width = Math.round(w * ratio);
    el.height = Math.round(h * ratio);
  }
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { pen, w, h };
}

interface Played {
  score: number;
  /** For the hill's fight: whether the beds were kept. */
  won: boolean;
}

/**
 * A place's little game (I3), in a panel over the place: the game, its score and best, its
 * medals, and at the end the result. As the hill's fight (`fight`), there are no medals: win it
 * and the garden is safe, lose it and try again.
 */
export function PlaceGame({
  state,
  game,
  fight = false,
  onClose,
  onWon,
}: {
  state: CampaignState;
  game: PlaceGameId;
  fight?: boolean;
  onClose: () => void;
  onWon?: () => void;
}) {
  const change = useGameStore((store) => store.changeCampaign);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<{
    played: Played;
    coins: number;
    medal: PlaceMedal | null;
  } | null>(null);
  const best = placeBest(state, game);
  const medal = placeMedalFor(game, best);
  const stateRef = useRef(state);
  stateRef.current = state;

  const end = (played: Played) => {
    if (fight) {
      setResult({ played, coins: 0, medal: null });
      audio.play(played.won ? 'unlock' : 'fail');
      return;
    }
    const settled = settlePlaceGame(stateRef.current, game, played.score);
    change(() => settled.state);
    setResult({ played, coins: settled.coins, medal: settled.newMedal });
    audio.play(settled.newMedal ? 'unlock' : 'select');
  };

  const title: MessageKey = fight ? 'hub.game.grazers.fight' : `hub.game.${game}.title`;
  const how: MessageKey = fight ? 'hub.game.grazers.fightHow' : `hub.game.${game}.how`;
  const props = { onScore: setScore, onEnd: end, key: round };
  let body: ReactNode;
  if (game === 'stones') body = <StonesGame {...props} />;
  else if (game === 'grazers') body = <GrazersGame {...props} fight={fight} />;
  else body = <BellsGame {...props} />;

  return (
    <aside className="hub-panel range-game place-game" role="dialog" aria-label={t(title)}>
      <h2>{t(title)}</h2>
      <p className="note">{t(how)}</p>
      {!fight && (
        <div className="range-score">
          <strong>{t('hub.range.score', { score })}</strong>
          <span>
            {t('hub.range.best', { best })}
            {medal && (
              <span className="range-medal" style={{ background: MEDAL_COLOUR[medal.id] }} />
            )}
          </span>
        </div>
      )}
      {body}
      {!fight && (
        <p className="note">
          {PLACE_MEDALS[game]
            .map((m) => t(`hub.range.medal.${m.id}`, { score: m.score }))
            .join(' · ')}
        </p>
      )}
      {result && (
        <div className="range-result" role="status">
          {fight ? (
            <strong>{t(result.played.won ? 'hub.game.won' : 'hub.game.lost')}</strong>
          ) : (
            <strong>{t('hub.game.done', { score: result.played.score })}</strong>
          )}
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
        {result && fight && result.played.won ? (
          <button type="button" className="primary" onClick={onWon}>
            {t('hub.game.onward')}
          </button>
        ) : (
          <>
            {result && (
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setResult(null);
                  setScore(0);
                  setRound((n) => n + 1);
                }}
              >
                {t('hub.game.again')}
              </button>
            )}
            <button type="button" className={result ? 'secondary' : 'primary'} onClick={onClose}>
              {t('hub.back')}
            </button>
          </>
        )}
      </div>
    </aside>
  );
}

interface GameProps {
  onScore: (score: number) => void;
  onEnd: (played: Played) => void;
}

/** Keeps the latest callbacks for a frame loop that is set up once. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

/* ------------------------------------------------------------------ Skip stones */

interface Stone {
  /** Seconds since the game began when the meter started, or the stone was thrown. */
  since: number;
  power: number | null;
  taps: number[];
  /** When this stone's run ended, and how many skips it made. */
  doneAt: number | null;
  skips: number;
}

/**
 * The pond from the side: the Warden on the shore at the left, the water out to the right.
 * While aiming, a meter swings beside the Warden; a tap throws. Then a ring closes on the
 * spot where the stone will next touch: tap as it closes.
 */
function StonesGame({ onScore, onEnd }: GameProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const callbacks = useLatest({ onScore, onEnd });
  const game = useRef({
    start: performance.now(),
    stones: [{ since: 0, power: null, taps: [], doneAt: null, skips: 0 }] as Stone[],
    total: 0,
    ended: false,
  });
  const [left, setLeft] = useState(STONES);
  const [say, setSay] = useState<string | null>(null);

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const fitted = fit(canvas.current);
      if (!fitted) return;
      const { pen, w, h } = fitted;
      const g = game.current;
      const now = (performance.now() - g.start) / 1000;
      const water = h * 0.62;
      const shore = 46;
      const span = w - shore - 16;
      const xAt = (secs: number) => shore + (secs / 4) * span;
      // Sky, far bank and water.
      const sky = pen.createLinearGradient(0, 0, 0, water);
      sky.addColorStop(0, '#a8d4ee');
      sky.addColorStop(1, '#e8f2e8');
      pen.fillStyle = sky;
      pen.fillRect(0, 0, w, water);
      pen.fillStyle = '#7aa25a';
      pen.fillRect(0, water - 10, w, 10);
      pen.fillStyle = '#4f86a8';
      pen.fillRect(0, water, w, h - water);
      pen.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 9; i++)
        pen.fillRect(((i * 97 + now * 12) % w) - 20, water + 14 + (i % 3) * 22, 40, 2);
      // The shore and the Warden.
      pen.fillStyle = '#b89a6a';
      pen.fillRect(0, water - 14, shore - 6, h - water + 14);
      pen.fillStyle = '#2e5f8a';
      pen.fillRect(14, water - 44, 14, 30);
      pen.fillStyle = '#e8c87a';
      pen.beginPath();
      pen.ellipse(21, water - 48, 12, 4, 0, 0, Math.PI * 2);
      pen.fill();

      const stone = g.stones[g.stones.length - 1];
      if (stone.power === null) {
        // The meter: green short of too hard, red past it.
        const level = meterAt(now - stone.since);
        const top = 16;
        const bottom = water - 60;
        const meterH = bottom - top;
        pen.fillStyle = 'rgba(30,30,30,0.35)';
        pen.fillRect(32, top, 12, meterH);
        pen.fillStyle = 'rgba(216,64,42,0.6)';
        pen.fillRect(32, top, 12, meterH * (1 - TOO_HARD));
        pen.fillStyle = level > TOO_HARD ? '#d8402a' : '#7ad06a';
        pen.fillRect(32, bottom - meterH * level, 12, meterH * level);
        pen.fillStyle = '#fff';
        pen.fillRect(30, bottom - meterH * level - 1, 16, 3);
        return;
      }

      const since = now - stone.since;
      const times = touchdowns(stone.power);
      const good = skipsAtAll(stone.power);
      const skips = skipsFor(stone.power, stone.taps);
      // Where the stone sinks: the touch after the last caught (or the first, for a bad throw).
      const sinkIndex = good ? Math.min(skips, times.length - 1) : 0;
      const sinkAt = times[sinkIndex];
      const finished = good && skips >= times.length;
      const runEnd = finished ? times[times.length - 1] : sinkAt;
      // The ripples left where it touched.
      for (let i = 0; i <= Math.min(sinkIndex, times.length - 1); i++) {
        const age = since - times[i];
        if (age < 0 || age > 1.4) continue;
        pen.strokeStyle = `rgba(255,255,255,${0.8 * (1 - age / 1.4)})`;
        pen.lineWidth = 2;
        pen.beginPath();
        pen.ellipse(xAt(times[i]), water + 3, 6 + age * 26, 2 + age * 6, 0, 0, Math.PI * 2);
        pen.stroke();
      }
      // The stone, in its hop, until it sinks.
      if (since < runEnd + 0.05) {
        const hopIndex = times.findIndex((time) => time >= since);
        const to = times[Math.max(0, hopIndex)];
        const from = hopIndex <= 0 ? 0 : times[hopIndex - 1];
        const k = to > from ? (since - from) / (to - from) : 1;
        const x = xAt(since);
        const startY = hopIndex <= 0 ? water - 40 : water;
        const y = startY + (water - startY) * k - Math.sin(k * Math.PI) * (to - from) * 70;
        pen.fillStyle = '#8a8478';
        pen.beginPath();
        pen.ellipse(x, y - 3, 6, 3, 0, 0, Math.PI * 2);
        pen.fill();
        // The ring closing on the next touch that wants a tap.
        const next = times[skips];
        if (good && skips > 0 && skips < times.length) {
          const until = next - since;
          if (until > -SKIP_WINDOW && until < 0.7) {
            const r = 6 + Math.max(0, until) * 50;
            pen.strokeStyle = Math.abs(until) <= SKIP_WINDOW ? '#fff6a0' : 'rgba(255,246,200,0.7)';
            pen.lineWidth = 3;
            pen.beginPath();
            pen.ellipse(xAt(next), water + 3, r, r * 0.35, 0, 0, Math.PI * 2);
            pen.stroke();
          }
        }
      } else if (stone.doneAt === null) {
        // In it goes: count this stone, and the next one up after a moment.
        stone.doneAt = now;
        stone.skips = good ? skips : 0;
        g.total += stone.skips;
        callbacks.current.onScore(g.total);
        audio.play(stone.skips > 0 ? 'splash' : 'land');
        setSay(
          !good
            ? t(stone.power > TOO_HARD ? 'hub.game.stones.hard' : 'hub.game.stones.soft')
            : t('hub.game.stones.skips', { count: stone.skips }),
        );
      }
      if (stone.doneAt !== null && now - stone.doneAt > 1.1 && !g.ended) {
        if (g.stones.length >= STONES) {
          g.ended = true;
          callbacks.current.onEnd({ score: g.total, won: true });
        } else {
          g.stones.push({ since: now, power: null, taps: [], doneAt: null, skips: 0 });
          setLeft(STONES - g.stones.length + 1);
          setSay(null);
        }
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [callbacks]);

  const tap = () => {
    const g = game.current;
    if (g.ended) return;
    const now = (performance.now() - g.start) / 1000;
    const stone = g.stones[g.stones.length - 1];
    if (stone.power === null) {
      stone.power = meterAt(now - stone.since);
      stone.since = now;
      audio.play('throw');
    } else if (stone.doneAt === null) {
      const before = skipsFor(stone.power, stone.taps);
      stone.taps.push(now - stone.since);
      if (skipsFor(stone.power, stone.taps) > before) audio.play('splash');
    }
  };

  return (
    <>
      <div className="range-score">
        <span>{t('hub.game.stones.left', { left })}</span>
        <span>{say ?? ''}</span>
      </div>
      <canvas
        ref={canvas}
        className="range-canvas place-canvas"
        onPointerDown={(event) => {
          event.preventDefault();
          tap();
        }}
      />
    </>
  );
}

/* ------------------------------------------------------------- Guard the beds */

/**
 * The garden from above: the fog along the top, three beds along the bottom and the Warden
 * between them. A tap throws a Sproutling to that spot; a grazer there takes the hit.
 */
function GrazersGame({ onScore, onEnd, fight }: GameProps & { fight: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const callbacks = useLatest({ onScore, onEnd });
  const field = useRef(new GrazerField(fight ? GRAZER_EVENT : GRAZER_GAME, Date.now() % 100000));
  const [beds, setBeds] = useState(BEDS_X.length);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let ended = false;
    const pops: { x: number; y: number; text: string; at: number }[] = [];
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const f = field.current;
      f.step(dt);
      for (const hit of f.hits) {
        pops.push({ x: hit.x, y: hit.y, text: hit.off ? '+10' : '!', at: f.time });
        audio.play(hit.off ? 'stomp' : 'bite');
      }
      if (f.misses.length > 0) audio.play('land');
      if (f.eaten.length > 0) {
        audio.play('wilt');
        setBeds(f.bedsLeft);
      }
      if (f.hits.some((h) => h.off)) callbacks.current.onScore(f.score);
      if (f.over && !ended) {
        ended = true;
        callbacks.current.onScore(f.score);
        callbacks.current.onEnd({ score: f.score, won: f.won });
      }

      const fitted = fit(canvas.current);
      if (!fitted) return;
      const { pen, w, h } = fitted;
      const px = (x: number) => 10 + x * (w - 20);
      const py = (y: number) => 10 + y * (h - 30);
      pen.fillStyle = '#6f9a52';
      pen.fillRect(0, 0, w, h);
      // The fog at the top.
      const fog = pen.createLinearGradient(0, 0, 0, h * 0.22);
      fog.addColorStop(0, 'rgba(240,240,236,1)');
      fog.addColorStop(1, 'rgba(240,240,236,0)');
      pen.fillStyle = fog;
      pen.fillRect(0, 0, w, h * 0.22);
      // The beds.
      BEDS_X.forEach((bx, i) => {
        const x = px(bx);
        const y = py(BED_Y);
        pen.fillStyle = '#6a4a2a';
        pen.fillRect(x - 30, y - 8, 60, 18);
        if (f.beds[i]) {
          pen.fillStyle = '#9ad36a';
          for (let k = 0; k < 5; k++) {
            pen.beginPath();
            pen.ellipse(x - 22 + k * 11, y - 4, 4, 7, 0, 0, Math.PI * 2);
            pen.fill();
          }
        }
      });
      // The Warden.
      pen.fillStyle = '#2e5f8a';
      pen.beginPath();
      pen.arc(px(THROWER.x), py(THROWER.y) - 6, 9, 0, Math.PI * 2);
      pen.fill();
      // The grazers: woolly, with a darker head towards where they are going.
      for (const g of f.grazers) {
        if (g.state === 'gone') continue;
        const x = px(g.x);
        const y = py(g.y);
        pen.globalAlpha = g.state === 'come' ? 1 : 0.55;
        pen.fillStyle = g.hits > 0 ? '#e4cfa8' : '#ece4cc';
        pen.beginPath();
        pen.ellipse(x, y, 15, 12, 0, 0, Math.PI * 2);
        pen.fill();
        pen.fillStyle = '#5a4a3a';
        pen.beginPath();
        pen.arc(x, y + (g.state === 'come' ? 11 : -11), 6, 0, Math.PI * 2);
        pen.fill();
        if (g.hits > 0 && g.state === 'come') {
          pen.fillStyle = '#d8402a';
          pen.fillRect(x - 3, y - 18, 6, 6);
        }
        pen.globalAlpha = 1;
      }
      // Sproutlings in the air.
      for (const s of f.sprouts) {
        const k = Math.min(1, (f.time - s.from) / (s.lands - s.from));
        const x = px(THROWER.x + (s.x - THROWER.x) * k);
        const y = py(THROWER.y + (s.y - THROWER.y) * k) - Math.sin(k * Math.PI) * 40;
        pen.fillStyle = 'rgba(0,0,0,0.2)';
        pen.beginPath();
        pen.ellipse(px(s.x), py(s.y), 6, 3, 0, 0, Math.PI * 2);
        pen.fill();
        pen.fillStyle = '#e8522f';
        pen.beginPath();
        pen.ellipse(x, y, 5, 6, k * 6, 0, Math.PI * 2);
        pen.fill();
      }
      // Pops.
      pen.font = '800 15px system-ui, sans-serif';
      pen.textAlign = 'center';
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        const age = f.time - p.at;
        if (age > 1) {
          pops.splice(i, 1);
          continue;
        }
        pen.fillStyle = '#fff6dc';
        pen.fillText(p.text, px(p.x), py(p.y) - 20 - age * 24);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [callbacks]);

  return (
    <>
      <div className="range-score">
        <span>{t('hub.game.grazers.beds', { left: beds })}</span>
      </div>
      <canvas
        ref={canvas}
        className="range-canvas place-canvas place-field"
        onPointerDown={(event) => {
          event.preventDefault();
          const rect = event.currentTarget.getBoundingClientRect();
          const x = (event.clientX - rect.left - 10) / (rect.width - 20);
          const y = (event.clientY - rect.top - 10) / (rect.height - 30);
          if (field.current.over) return;
          field.current.throwAt(x, y);
          audio.play('throw');
        }}
      />
    </>
  );
}

/* ------------------------------------------------------------------ Ring the bells */

/** The four bells as big buttons: they light and ring for the tune, then it is your turn. */
function BellsGame({ onScore, onEnd }: GameProps) {
  const tune = useRef(bellTune(Date.now() % 100000));
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<'listen' | 'ring' | 'over'>('listen');
  const [lit, setLit] = useState<number | null>(null);
  const rung = useRef<number[]>([]);
  const callbacks = useLatest({ onScore, onEnd });

  // Play the round's tune, a bell at a time, then hand over.
  useEffect(() => {
    if (phase !== 'listen') return;
    const length = tuneLength(round);
    const gap = Math.max(380, 620 - round * 25);
    const timers: number[] = [];
    for (let i = 0; i < length; i++) {
      timers.push(
        window.setTimeout(
          () => {
            const bell = tune.current[i];
            setLit(bell);
            audio.ringBell(bell);
          },
          700 + i * gap,
        ),
        window.setTimeout(() => setLit(null), 700 + i * gap + gap * 0.6),
      );
    }
    timers.push(
      window.setTimeout(
        () => {
          rung.current = [];
          setPhase('ring');
        },
        700 + length * gap,
      ),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [phase, round]);

  const ring = (bell: number) => {
    if (phase !== 'ring') return;
    audio.ringBell(bell);
    setLit(bell);
    window.setTimeout(() => setLit((now) => (now === bell ? null : now)), 220);
    rung.current = [...rung.current, bell];
    const verdict = judgeBells(tune.current, round, rung.current);
    if (verdict === 'wrong') {
      setPhase('over');
      audio.play('fail');
      callbacks.current.onEnd({ score: round, won: round > 0 });
    } else if (verdict === 'done') {
      callbacks.current.onScore(round + 1);
      setPhase('listen');
      setRound((n) => n + 1);
    }
  };

  return (
    <>
      <div className="range-score">
        <span>{t('hub.game.bells.round', { round: round + 1 })}</span>
        <strong>
          {phase === 'listen'
            ? t('hub.game.bells.listen')
            : phase === 'ring'
              ? t('hub.game.bells.yours')
              : t('hub.game.bells.wrong')}
        </strong>
      </div>
      <div className="bell-row">
        {Array.from({ length: BELL_COUNT }, (_, bell) => (
          <button
            key={bell}
            type="button"
            className={`bell-button${lit === bell ? ' lit' : ''}`}
            style={{ background: BELL_COLOURS[bell] }}
            disabled={phase !== 'ring'}
            aria-label={t('hub.game.bells.bell', { n: bell + 1 })}
            onPointerDown={(event) => {
              event.preventDefault();
              ring(bell);
            }}
          >
            🔔
          </button>
        ))}
      </div>
    </>
  );
}
