import { useEffect } from 'react';
import { useGameStore } from '../game/core/gameStore';

/**
 * Backing out to a screen puts focus back on the control that was chosen there: open a
 * challenge from the list, play it, and the list comes back with that challenge in focus,
 * not its first entry. Controls are told apart by their text, and by place among controls
 * with the same text.
 */
const remembered = new Map<string, { text: string; nth: number }>();

const label = (element: Element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim();

function controls(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('main button, main a[href], main summary')];
}

export function useFocusMemory(): void {
  const phase = useGameStore((state) => state.phase);
  useEffect(() => {
    const note = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.matches('button, a[href], summary') || !target.closest('main')) return;
      const text = label(target);
      if (!text) return;
      const nth = controls()
        .filter((element) => label(element) === text)
        .indexOf(target);
      remembered.set(useGameStore.getState().phase, { text, nth: Math.max(0, nth) });
    };
    document.addEventListener('focusin', note);
    return () => document.removeEventListener('focusin', note);
  }, []);
  useEffect(() => {
    const memory = remembered.get(phase);
    // The menu keeps its own place (see MainMenu); a day has no controls to land on.
    if (!memory || phase === 'menu' || phase === 'playing') return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const match = controls().filter((element) => label(element) === memory.text)[memory.nth];
        if (match && !match.hasAttribute('disabled')) {
          match.focus({ preventScroll: true });
          match.scrollIntoView({ block: 'nearest' });
        }
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [phase]);
}
