import { useEffect, useState } from 'react';
import { audio } from '../game/audio/audioManager';
import { useGameStore } from '../game/core/gameStore';

/** The pages the moth hides on: one catch on each, and it leads down to Lantern Hollow. */
export const MOTH_PAGES = ['menu', 'challenges', 'battles'] as const;
export type MothPage = (typeof MOTH_PAGES)[number];

/** Where it rests on each page, as a share of the window: tucked by edges and corners. */
const PERCHES: Record<MothPage, readonly { x: number; y: number }[]> = {
  menu: [
    { x: 0.03, y: 0.9 },
    { x: 0.95, y: 0.06 },
    { x: 0.5, y: 0.97 },
    { x: 0.02, y: 0.35 },
  ],
  challenges: [
    { x: 0.97, y: 0.92 },
    { x: 0.04, y: 0.08 },
    { x: 0.97, y: 0.45 },
    { x: 0.3, y: 0.98 },
  ],
  battles: [
    { x: 0.02, y: 0.6 },
    { x: 0.6, y: 0.02 },
    { x: 0.97, y: 0.97 },
    { x: 0.98, y: 0.25 },
  ],
};

/** Seconds it rests before flitting to another perch. */
const REST = 7;

/**
 * A secret: a very small pale moth that rests at the edges of three menu pages and flits
 * between its perches. Tap it on each of the three pages and the third time it leads down to
 * Lantern Hollow. Once the hollow is found the moths are gone; the Secrets menu leads back.
 */
export function MenuMoth({ page }: { page: MothPage }) {
  const secrets = useGameStore((state) => state.save.secrets);
  const discover = useGameStore((state) => state.discover);
  const openHollow = useGameStore((state) => state.openHollow);
  const [perch, setPerch] = useState(0);
  const [fleeing, setFleeing] = useState(false);
  const caught = secrets.includes(`moth:${page}`);
  const found = secrets.includes('lanternhollow');
  useEffect(() => {
    if (caught || found) return;
    const timer = window.setInterval(
      () => setPerch((n) => (n + 1) % PERCHES[page].length),
      REST * 1000,
    );
    return () => window.clearInterval(timer);
  }, [caught, found, page]);
  if ((caught && !fleeing) || found) return null;
  const at = PERCHES[page][perch];
  return (
    <button
      type="button"
      className={`menu-moth${fleeing ? ' fleeing' : ''}`}
      style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%` }}
      aria-label="A small pale moth"
      onClick={(event) => {
        event.stopPropagation();
        if (fleeing) return;
        setFleeing(true);
        audio.play('select');
        discover(`moth:${page}`);
        const after = [...secrets, `moth:${page}`];
        const all = MOTH_PAGES.every((p) => after.includes(`moth:${p}`));
        window.setTimeout(() => {
          setFleeing(false);
          if (all) openHollow();
        }, 700);
      }}
    >
      <svg viewBox="0 0 20 14" width="14" height="10" aria-hidden="true">
        <g className="menu-moth-wing left">
          <path d="M10 7 C6 0 0 1 1 6 C2 10 7 10 10 7 Z" />
        </g>
        <g className="menu-moth-wing right">
          <path d="M10 7 C14 0 20 1 19 6 C18 10 13 10 10 7 Z" />
        </g>
        <ellipse cx="10" cy="7.5" rx="1.1" ry="3.4" className="menu-moth-body" />
      </svg>
    </button>
  );
}
