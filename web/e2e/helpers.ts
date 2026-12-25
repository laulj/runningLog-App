import { expect, test as base, type Page } from '@playwright/test';

export const PASSWORD = 'swift-hill-9';
let count = 0;

/** Every test also fails on a browser error or an unexpected answer. */
export const test = base.extend<{ expected: RegExp | null; watch: void }>({
  expected: [null, { option: true }],
  watch: [
    async ({ page, expected }, use) => {
      const problems: string[] = [];
      const add = (text: string) => {
        if (!expected?.test(text)) problems.push(text);
      };
      page.on('pageerror', (error) => add(`error: ${error.message}`));
      page.on('console', (message) => {
        // A refused request is reported below, with its address
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
          add(`console: ${message.text()}`);
        }
      });
      page.on('response', (response) => {
        if (response.status() >= 400) add(`${response.status()} ${new URL(response.url()).pathname}`);
      });
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function register(page: Page) {
  count += 1;
  const username = `e2e${Date.now().toString(36)}${count}`;
  await page.goto('/register');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Repeat password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');
  return username;
}

/** The places, wherever this screen size shows them. */
export const place = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name }).filter({ visible: true });

/** A run saved through the server, which is quicker than typing it. */
export async function addRun(page: Page, run: object) {
  const token = (await page.context().cookies()).find((cookie) => cookie.name === 'csrftoken')!.value;
  const answer = await page.request.post('/api/runs', { headers: { 'X-CSRFToken': token }, data: run });
  expect(answer.status()).toBe(201);
}

/** A picture of the whole page, kept with the results of the checks. */
export async function picture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `screens/${test.info().project.name}-${name}.png`, fullPage: true, animations: 'disabled' });
}

/** What a person would see go wrong: a page wider than the screen, words cut off, or controls over each other. */
export const layoutFaults = (page: Page) =>
  page.evaluate(() => {
    const faults: string[] = [];
    const name = (el: Element) =>
      `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`;
    const seen = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.closest('.ui-sr-only, .ak-skip, [popover]');
    if (document.documentElement.scrollWidth > innerWidth) faults.push(`the page is ${document.documentElement.scrollWidth} wide`);
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const words = [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
      if (!words || !seen(el)) continue;
      const box = el.getBoundingClientRect();
      if (box.width && (box.left < -1 || box.right > innerWidth + 1)) faults.push(`off the screen: ${name(el)}`);
      if (getComputedStyle(el).overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) faults.push(`cut off: ${name(el)}`);
    }
    // What stays in place while the page scrolls may lie over it
    const controls = [...document.querySelectorAll('a, button, input:not([type=radio]), select')].filter(
      (el) => seen(el) && !el.closest('.s-top, .ui-bottom-nav, .site-head'),
    );
    controls.forEach((a, i) => {
      for (const b of controls.slice(i + 1)) {
        const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        const over = Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1;
        if (over && !a.contains(b)) faults.push(`over each other: ${name(a)} and ${name(b)}`);
      }
    });
    return faults;
  });

/** For looking at a layout without a screen: where each piece of text stands, and how it is set. */
export const outline = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => el.checkVisibility() && ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) || el.matches('main, .ui-card, .month > div, .s-plot, .s-field, i, input, select, .ui-table-wrap, .s-top, .ui-bottom-nav, svg, .s-door, .sec, .bend')))
      .map((el) => {
        const [b, c] = [el.getBoundingClientRect(), getComputedStyle(el)];
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).join(' ').slice(0, 24);
        return `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').split(' ')[0]} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)} ${c.fontSize}/${c.fontWeight} ${c.color} on ${c.backgroundColor} "${own}"`;
      }),
  );
