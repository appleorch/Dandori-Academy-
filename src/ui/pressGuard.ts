/**
 * Press-and-hold that works on every phone (I5a). The game is played by touching it, often with
 * a long press (the whistle, the kind wheel, steering at home), so a long press must never
 * select text, open the copy menu or the link callout, or start the browser's drag of an image.
 * The stylesheet turns off selection and the callout everywhere (see `html` in ui.css); this
 * stops the events that would still get through, on every screen at once.
 *
 * Text fields stay editable and selectable, and anything marked `.selectable` (a room code to
 * copy, the error log) can still be selected.
 */

/** Where a long press or a drag may do what the browser would normally do. */
const FREE = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], .selectable';

interface Closest {
  closest?: (selector: string) => unknown;
}

/** Whether the browser's own selection, copy menu and drag are wanted where this event began. */
export function browserMayHandle(target: unknown): boolean {
  // Text nodes have no `closest`: judge by the element they sit in.
  const node = target as (Closest & { parentElement?: Closest | null }) | null;
  const element = node && typeof node.closest === 'function' ? node : (node?.parentElement ?? null);
  return Boolean(element?.closest?.(FREE));
}

/** Starts guarding presses on the page. Returns a function that stops it. */
export function installPressGuard(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
): () => void {
  const guard = (event: Event): void => {
    if (!browserMayHandle(event.target)) event.preventDefault();
  };
  // The copy menu or callout on a long press, text selection starting, and dragging an image.
  const events = ['contextmenu', 'selectstart', 'dragstart'] as const;
  for (const name of events) target.addEventListener(name, guard);
  return () => {
    for (const name of events) target.removeEventListener(name, guard);
  };
}
