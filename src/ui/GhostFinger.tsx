import { useEffect, useRef, useState } from 'react';
import type { GhostMove } from '../game/story/guide';
import { ghostTarget } from '../game/story/ghostTarget';

/** How long the ghost finger takes to show a move, in milliseconds. */
const SHOW_MS = 2400;

/** Where on the page the finger presses, in pixels, or null while there is nothing there yet. */
function placeFor(move: GhostMove): { x: number; y: number } | null {
  if (move.at === 'stick' || move.at === 'action') {
    const el = document.querySelector(move.at === 'stick' ? '.stick' : '.action-button');
    if (!el) return null;
    const box = el.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }
  if (!ghostTarget.on) return null;
  const canvas = document.querySelector('.game canvas');
  const box = canvas?.getBoundingClientRect() ?? {
    left: 0,
    top: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  };
  const x = box.left + ((ghostTarget.x + 1) / 2) * box.width;
  const y = box.top + ((1 - ghostTarget.y) / 2) * box.height;
  // Off the edge of the view is no place to point.
  if (x < box.left || x > box.left + box.width || y < box.top || y > box.top + box.height) {
    return null;
  }
  return { x, y };
}

/**
 * Showing by doing (I6): a ghost finger does the guided morning's move once, where it is done,
 * as soon as there is somewhere to do it (the action button only shows by the Kiln). Phones
 * only; decorative, as the guide's line says the same in words.
 */
export function GhostFinger({ move, step }: { move: GhostMove; step: number }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const shown = useRef<number | null>(null);
  useEffect(() => {
    if (shown.current === step) return;
    let frame = 0;
    let hide = 0;
    const look = () => {
      const place = placeFor(move);
      if (!place) {
        frame = requestAnimationFrame(look);
        return;
      }
      shown.current = step;
      setAt(place);
      hide = window.setTimeout(() => setAt(null), SHOW_MS);
    };
    frame = requestAnimationFrame(look);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(hide);
    };
  }, [move, step]);
  if (!at) return null;
  return (
    <div
      className={`ghost-finger ${move.gesture}`}
      style={{ left: at.x, top: at.y }}
      aria-hidden="true"
    >
      <span className="ghost-ring" />
      <span className="ghost-tip" />
      <span className="ghost-hand">👆</span>
    </div>
  );
}
