import { expect, test, type Page } from '@playwright/test';
import { RETURNING_SAVE } from './returningPlayer';

// No test posts to the real leaderboard: the relay is cut off unless a test stands in for it.
test.beforeEach(async ({ context }) => {
  await context.route('https://ntfy.sh/**', (route) => route.abort());
});

/**
 * Phone checks on every build (L19): the main screens at a phone's size, each screenshot kept
 * with the test results, and checked for what a phone shows up first: buttons off the side of
 * the screen, text that does not fit its box, and buttons lying on top of one another.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/** What is wrong with the layout on screen now, in words, or nothing. */
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const width = window.innerWidth;
    const name = (el: Element) =>
      `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent ?? '').trim().slice(0, 30)}"`;
    const shown = (el: Element) => {
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return (
        box.width > 0 &&
        box.height > 0 &&
        style.visibility !== 'hidden' &&
        style.opacity !== '0' &&
        !el.closest('[aria-hidden="true"], .sr-only')
      );
    };
    // With a dialog up, what lies under it is out of reach: only the dialog's own buttons count.
    const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter(shown);
    const scope = dialogs[dialogs.length - 1] ?? document;
    const buttons = [...scope.querySelectorAll('button, a[href], [role="button"]')].filter(shown);
    for (const el of buttons) {
      const box = el.getBoundingClientRect();
      if (box.right > width + 1 || box.left < -1) problems.push(`off the side: ${name(el)}`);
      // Text wider than its button: cut off or spilling out.
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'auto')
        problems.push(`text does not fit: ${name(el)}`);
    }
    // Two buttons on top of one another (neither inside the other), by more than a sliver.
    for (let i = 0; i < buttons.length; i++) {
      for (let j = i + 1; j < buttons.length; j++) {
        const a = buttons[i];
        const b = buttons[j];
        if (a.contains(b) || b.contains(a)) continue;
        const p = a.getBoundingClientRect();
        const q = b.getBoundingClientRect();
        const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
        const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
        if (w <= 0 || h <= 0) continue;
        const smaller = Math.min(p.width * p.height, q.width * q.height);
        if (w * h > smaller * 0.25) problems.push(`overlapping: ${name(a)} and ${name(b)}`);
      }
    }
    return problems;
  });
}

/** Looks at the screen as it is: a screenshot for the owner, and the layout checked. */
async function check(page: Page, screen: string): Promise<void> {
  await page.waitForTimeout(600);
  await page.screenshot({ path: test.info().outputPath(`${screen}.png`) });
  expect(await layoutProblems(page), screen).toEqual([]);
}

async function seeded(page: Page, save: string | null): Promise<void> {
  await page.addInitScript((data) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem(
      'dandori-academy-settings',
      JSON.stringify({ graphics: 'low', graphicsTuned: true, seenIntro: true, commentary: false }),
    );
    if (data) localStorage.setItem('dandori-academy-save', data);
  }, save);
  await page.goto('./');
  await page.locator('.title-screen').click();
  await expect(page.locator('.title-screen')).toHaveCount(0);
}

test('the menus fit a phone', async ({ page }) => {
  await seeded(page, null);
  await check(page, 'menu');
  await page.locator('.front-item', { hasText: 'Challenges' }).click();
  await check(page, 'challenges');
  await page.getByRole('button', { name: 'Treasure Hunt' }).click();
  await check(page, 'challenge-fields');
  await page.goto('./');
  await page.locator('.title-screen').click();
  await page.locator('.front-item', { hasText: 'Settings' }).click();
  await check(page, 'settings');
});

test('the home base and the field fit a phone', async ({ page }) => {
  await seeded(page, RETURNING_SAVE);
  await page.locator('.front-item').first().click();
  await expect(page.getByRole('heading', { name: 'The Home Base' })).toBeVisible({
    timeout: 45_000,
  });
  await check(page, 'home');
  await page.getByRole('button', { name: 'To the ship' }).click();
  await check(page, 'globe');
  await page.getByRole('button', { name: /Sail for/ }).click();
  // The day may open with a scene; skip it, as a player may.
  const pause = page.getByRole('button', { name: /^Pause/ });
  const skip = page.getByRole('button', { name: 'Skip', exact: true });
  await expect(pause.or(skip).first()).toBeVisible({ timeout: 45_000 });
  if (await skip.isVisible()) await skip.click();
  await expect(pause).toBeVisible();
  await check(page, 'field');
});
