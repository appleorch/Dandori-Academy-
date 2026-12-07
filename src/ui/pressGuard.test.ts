import { describe, expect, it } from 'vitest';
import { browserMayHandle, installPressGuard } from './pressGuard';

/** A stand-in element: `closest` finds a match if any of its own selectors is in the query. */
function element(...matches: string[]) {
  return {
    closest: (query: string) =>
      query
        .split(',')
        .map((part) => part.trim())
        .some((part) => matches.includes(part))
        ? {}
        : null,
  };
}

function fire(target: EventTarget, name: string, on: unknown): boolean {
  const event = new Event(name, { cancelable: true });
  Object.defineProperty(event, 'target', { value: on });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('the press guard', () => {
  it('leaves text fields and marked text to the browser', () => {
    expect(browserMayHandle(element('input'))).toBe(true);
    expect(browserMayHandle(element('textarea'))).toBe(true);
    expect(browserMayHandle(element('.selectable'))).toBe(true);
    // A text node inside a selectable code.
    expect(browserMayHandle({ parentElement: element('.selectable') })).toBe(true);
  });

  it('keeps everything else from the browser: buttons, the canvas, plain text', () => {
    expect(browserMayHandle(element('button'))).toBe(false);
    expect(browserMayHandle(element('canvas'))).toBe(false);
    expect(browserMayHandle({ parentElement: element('p') })).toBe(false);
    expect(browserMayHandle(null)).toBe(false);
  });

  it('stops the copy menu, selection and drag a long press would start, until removed', () => {
    const page = new EventTarget();
    const stop = installPressGuard(page);
    const button = element('button');
    for (const name of ['contextmenu', 'selectstart', 'dragstart']) {
      expect(fire(page, name, button)).toBe(true);
    }
    expect(fire(page, 'contextmenu', element('input'))).toBe(false);
    expect(fire(page, 'selectstart', element('.selectable'))).toBe(false);
    stop();
    expect(fire(page, 'contextmenu', button)).toBe(false);
  });
});
