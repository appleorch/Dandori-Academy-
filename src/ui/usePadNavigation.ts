import { backScreen } from './MenuNav';
import { useEffect } from 'react';
import { audio } from '../game/audio/audioManager';
import { PAD, RESERVED_KEY } from '../game/commands/bindings';
import { noteDevice, useInputDevice } from '../game/commands/device';
import { connectedPads, PadReader, readStick } from '../game/commands/gamepad';
import { useGameStore } from '../game/core/gameStore';

/**
 * Menus on a gamepad, and Escape as "back" on the keyboard. The D-pad or left stick moves focus
 * to the nearest control in that direction, A presses it, B goes back, and Menu pauses and
 * resumes a day. While a day is running only Menu is read here: everything else belongs to the
 * game's own input (see InputController.pollPads).
 */

/** Set while the Controls page waits for a button to bind, so pressing it does not also navigate. */
export const padCapture = { active: false };

type Direction = 'up' | 'down' | 'left' | 'right';
const DIRECTIONS: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
/** A held direction repeats after this long, then this often. */
const REPEAT_DELAY = 380;
const REPEAT_EVERY = 140;

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

function visible(element: HTMLElement): boolean {
  if (element.getClientRects().length === 0) return false;
  const style = getComputedStyle(element);
  return style.visibility !== 'hidden' && style.pointerEvents !== 'none';
}

/** The layer a pad can act in: an open dialog, the topmost overlay, or the whole page. */
function activeLayer(): ParentNode {
  const dialogs = document.querySelectorAll<HTMLElement>(
    '[role="alertdialog"], .screen.overlay, .whats-new',
  );
  return dialogs.length > 0 ? dialogs[dialogs.length - 1] : document;
}

function focusables(): HTMLElement[] {
  return [...activeLayer().querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
}

function focus(element: HTMLElement): void {
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** The control a pad starts from when nothing is focused: the primary one if marked. */
function startingPoint(candidates: HTMLElement[]): HTMLElement | undefined {
  return (
    candidates.find((element) => element.matches('[data-primary], [autofocus]')) ?? candidates[0]
  );
}

/**
 * The nearest control in a direction from `from`: straight ahead counts for more than off to
 * the side, so moving down a column stays in the column.
 */
export function nearestInDirection(
  from: DOMRect,
  candidates: readonly { rect: DOMRect; index: number }[],
  direction: Direction,
): number | null {
  const d = DIRECTIONS[direction];
  const fx = from.left + from.width / 2;
  const fy = from.top + from.height / 2;
  let best: number | null = null;
  let bestScore = Infinity;
  for (const { rect, index } of candidates) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    // Edge to edge along the direction, so a wide button next to a narrow one is found.
    const along =
      direction === 'down'
        ? rect.top - from.bottom
        : direction === 'up'
          ? from.top - rect.bottom
          : direction === 'right'
            ? rect.left - from.right
            : from.left - rect.right;
    const ahead = (cx - fx) * d.x + (cy - fy) * d.y;
    if (ahead <= 1 || along < -Math.min(from.height, from.width) / 2) continue;
    const across = Math.abs((cx - fx) * d.y + (cy - fy) * d.x);
    const score = Math.max(0, along) + across * 2;
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  }
  return best;
}

function move(direction: Direction): void {
  const candidates = focusables();
  if (candidates.length === 0) return;
  const current = document.activeElement as HTMLElement | null;
  if (!current || !candidates.includes(current)) {
    const start = startingPoint(candidates);
    if (start) focus(start);
    return;
  }
  // A slider takes left and right for itself.
  if (
    current instanceof HTMLInputElement &&
    current.type === 'range' &&
    (direction === 'left' || direction === 'right')
  ) {
    nudgeRange(current, direction === 'right' ? 1 : -1);
    return;
  }
  const from = current.getBoundingClientRect();
  const others = candidates
    .map((element, index) => ({ element, rect: element.getBoundingClientRect(), index }))
    .filter(({ element }) => element !== current);
  const index = nearestInDirection(from, others, direction);
  if (index !== null) {
    focus(candidates[index]);
    audio.play('uiHover');
  }
}

/** Steps a range input as the arrow keys would, telling React about the change. */
function nudgeRange(input: HTMLInputElement, steps: number): void {
  const step = Number(input.step) || 1;
  const min = Number(input.min);
  const max = Number(input.max);
  const value = Math.min(max, Math.max(min, Number(input.value) + steps * step));
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, String(value));
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function press(): void {
  const candidates = focusables();
  const current = document.activeElement as HTMLElement | null;
  if (current && candidates.includes(current)) {
    current.click();
    return;
  }
  const start = startingPoint(candidates);
  if (start) focus(start);
}

/** Back: out of a paused day's menu, or from any screen to the main menu. */
/**
 * The home base's say in menus: while the Warden walks the grounds the stick and buttons are its
 * own; and "back" (Escape, B) first closes whatever it has open, a building, the globe or the map.
 */
export const hubPad: { walking: boolean; back: (() => boolean) | null } = {
  walking: false,
  back: null,
};

/**
 * A screen's own say in "back": the main menu closes its Extras list or returns to the title,
 * the Players screen returns to where it was opened from. True when it handled it.
 */
export const screenPad: { back: (() => boolean) | null } = { back: null };

/** LB and RB on a pad, or Q and E on the keyboard: the screens with tabs move along them. */
export const MENU_TAB_EVENT = 'menu-tab';
function tab(step: -1 | 1): void {
  window.dispatchEvent(new CustomEvent<number>(MENU_TAB_EVENT, { detail: step }));
}

/** The screens that are only menus: arrow keys move between their buttons as a pad does. */
const MENU_ONLY = new Set([
  'menu',
  'players',
  'ledger',
  'secrets',
  'challenges',
  'battles',
  'achievements',
  'settings',
  'wardrobe',
  'journal',
  'guide',
  'leaderboard',
]);
const ARROWS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** Goes back one step, as Escape, a pad's B and a phone's back gesture all do; false if none. */
function back(gesture = false): boolean {
  if (hubPad.back?.()) return true;
  if (screenPad.back?.()) return true;
  const store = useGameStore.getState();
  if (store.pokerOpen) return false;
  if (store.phase === 'playing') {
    // The phone's back gesture pauses a running day; Escape and B resume a paused one.
    if (store.paused) store.resume();
    else if (gesture) store.pause();
    return true;
  }
  if (store.phase === 'results' || store.phase === 'story' || store.phase === 'menu') return false;
  store.showScreen(backScreen(store.phase));
  return true;
}

/**
 * A phone's back gesture (J11): it does what Escape and B do, as long as there is somewhere in
 * the game to go back to; on the main menu, with nothing open, it leaves the page as usual.
 */
function useBackGesture(): void {
  useEffect(() => {
    const keep = () => window.history.pushState({ dandoriBack: true }, '');
    if (!(window.history.state as { dandoriBack?: boolean } | null)?.dandoriBack) keep();
    const onPop = (): void => {
      if (document.querySelector('[role="alertdialog"]')) {
        keep();
        return;
      }
      if (back(true)) keep();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
}

/** Arrow keys and Q / E on the menu-only screens, unless a text box, list or slider has focus. */
function menuKey(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const store = useGameStore.getState();
  if (!MENU_ONLY.has(store.phase) || store.pokerOpen || store.hollowOpen || store.squareOpen)
    return;
  if (store.phase === 'menu' && !store.titleDone) return;
  if (document.querySelector('[role="alertdialog"]') || padCapture.active) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('input:not([type="checkbox"]):not([type="radio"]), textarea, select')) return;
  const direction = ARROWS[event.key];
  if (direction) {
    event.preventDefault();
    move(direction);
  } else if (event.key === 'q' || event.key === 'Q') tab(-1);
  else if (event.key === 'e' || event.key === 'E') tab(1);
}

export function usePadNavigation(): void {
  useBackGesture();
  useEffect(() => {
    const reader = new PadReader();
    let raf = 0;
    let held: Direction | null = null;
    let nextRepeat = 0;
    let wasLive = false;
    let wasTitle = true;

    const tick = (now: number): void => {
      raf = requestAnimationFrame(tick);
      const pads = connectedPads();
      useInputDevice.getState().setPadConnected(pads.length > 0);
      if (pads.length === 0) return;
      const store = useGameStore.getState();
      const frame = reader.read(pads, store.settings.bindings);
      if (frame.active) {
        noteDevice('pad');
        const touched = pads.find((p) => p.buttons.some((value) => value > 0.5));
        if (touched?.index !== undefined) useInputDevice.getState().setLastPad(touched.index);
      }
      // The title reads the pads itself; the press that leaves it must not also choose on the menu.
      // The title is left in the same frame or the one before, so that frame is skipped too.
      const title = store.phase === 'menu' && !store.titleDone;
      if (padCapture.active || title || wasTitle) {
        wasTitle = title;
        held = null;
        return;
      }
      const pressed = new Set(frame.buttonsPressed);
      const pauseButton = store.settings.bindings.pad.pause;
      const pausePressed =
        pressed.has(PAD.menu) || (pauseButton !== null && pressed.has(pauseButton));
      const live =
        store.phase === 'playing' && !store.paused && !store.briefing && !store.pokerOpen;
      if (live) {
        wasLive = true;
        held = null;
        if (pausePressed) store.pause();
        return;
      }
      // Coming out of a running day, the buttons still down were pressed for the game.
      if (wasLive) {
        wasLive = false;
        reader.absorb(pads);
        return;
      }
      if (store.phase === 'playing' && store.briefing && pausePressed) {
        store.beginDay();
        return;
      }
      if (store.phase === 'playing' && store.paused && pausePressed) {
        store.resume();
        return;
      }
      if (hubPad.walking) {
        held = null;
        return;
      }
      if (pressed.has(PAD.a)) press();
      if (pressed.has(PAD.b)) back();
      if (pressed.has(PAD.lb)) tab(-1);
      if (pressed.has(PAD.rb)) tab(1);

      // Direction: the D-pad, or the left stick pushed most of the way.
      const stick = readStick(frame.move.x, frame.move.z, 0.5);
      let direction: Direction | null = null;
      const pad = pads.some((p) => (p.buttons[PAD.up] ?? 0) > 0.5)
        ? 'up'
        : pads.some((p) => (p.buttons[PAD.down] ?? 0) > 0.5)
          ? 'down'
          : pads.some((p) => (p.buttons[PAD.left] ?? 0) > 0.5)
            ? 'left'
            : pads.some((p) => (p.buttons[PAD.right] ?? 0) > 0.5)
              ? 'right'
              : null;
      if (pad) direction = pad;
      else if (Math.abs(stick.x) > Math.abs(stick.z) && stick.x !== 0)
        direction = stick.x > 0 ? 'right' : 'left';
      else if (stick.z !== 0) direction = stick.z > 0 ? 'down' : 'up';
      if (direction === null) {
        held = null;
      } else if (direction !== held) {
        held = direction;
        nextRepeat = now + REPEAT_DELAY;
        move(direction);
      } else if (now >= nextRepeat) {
        nextRepeat = now + REPEAT_EVERY;
        move(direction);
      }
    };
    raf = requestAnimationFrame(tick);

    // Escape backs out of menu screens, as B does on a pad.
    const onKey = (event: KeyboardEvent): void => {
      if (event.code !== RESERVED_KEY) {
        menuKey(event);
        return;
      }
      if (event.defaultPrevented) return;
      if (document.querySelector('[role="alertdialog"]')) return;
      const store = useGameStore.getState();
      if (store.phase === 'playing' || store.pokerOpen) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input[type="text"], textarea')) return;
      back();
    };
    const onConnect = (): void => useInputDevice.getState().setPadConnected(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('gamepadconnected', onConnect);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('gamepadconnected', onConnect);
    };
  }, []);
}
