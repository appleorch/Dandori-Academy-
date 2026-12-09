import { devices, expect, test, type Page } from '@playwright/test';
import { RETURNING_SAVE } from './returningPlayer';

// No test posts to the real leaderboard: the relay is cut off unless a test stands in for it.
test.beforeEach(async ({ context }) => {
  await context.route('https://ntfy.sh/**', (route) => route.abort());
});

// On a phone (touch, a phone's screen), as the owner plays.
test.use({ ...devices['Pixel 7'] });

/** Holds a finger down at a point for a while, as a player whistling or steering would. */
async function longPress(page: Page, x: number, y: number, ms = 900): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 1 }],
  });
  await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** Counts browser actions a long press must never start, and which of them got through. */
async function watchPress(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen = { fired: 0, through: 0 };
    (window as unknown as { __press: typeof seen }).__press = seen;
    for (const name of ['contextmenu', 'selectstart', 'dragstart']) {
      window.addEventListener(name, (event) => {
        seen.fired++;
        // Read once every listener has had its say.
        setTimeout(() => {
          if (!event.defaultPrevented) seen.through++;
        });
      });
    }
  });
}

async function pressResult(page: Page): Promise<{ through: number; selected: string }> {
  return page.evaluate(() => ({
    through: (window as unknown as { __press: { through: number } }).__press.through,
    selected: window.getSelection()?.toString() ?? '',
  }));
}

test('a long press never selects text, opens the copy menu or drags, on menus and at home', async ({
  page,
}) => {
  await page.addInitScript((save) => {
    localStorage.setItem(
      'dandori-academy-settings',
      JSON.stringify({ graphics: 'low', graphicsTuned: true, seenIntro: true, commentary: false }),
    );
    localStorage.setItem('dandori-academy-save', save);
  }, RETURNING_SAVE);
  await page.goto('./');
  await expect(page.locator('.title-screen')).toBeVisible();
  await page.keyboard.press('Enter');
  await watchPress(page);

  // On the menu's words (a long press on a card would open it on release, as a tap does).
  const item = page.locator('.front-item').first();
  await expect(item).toBeVisible();
  const logo = await page.locator('.front-logo').boundingBox();
  if (!logo) throw new Error('no menu title');
  await longPress(page, logo.x + logo.width / 2, logo.y + logo.height / 2);
  expect(await pressResult(page)).toEqual({ through: 0, selected: '' });

  // The style that stops the callout and selection where the browser does not send events.
  const select = await item.evaluate((el) => {
    const css = getComputedStyle(el);
    return css.userSelect || css.webkitUserSelect;
  });
  expect(select).toBe('none');

  // At the home base: on its heading and on the ground (the canvas, where a hold steers).
  await item.click();
  await expect(page.getByRole('heading', { name: 'The Home Base' })).toBeVisible();
  const heading = await page.getByRole('heading', { name: 'The Home Base' }).boundingBox();
  if (!heading) throw new Error('no heading');
  await longPress(page, heading.x + 10, heading.y + heading.height / 2);
  const viewport = page.viewportSize() ?? { width: 400, height: 800 };
  await longPress(page, viewport.width / 2, viewport.height * 0.6);
  expect(await pressResult(page)).toEqual({ through: 0, selected: '' });
});
