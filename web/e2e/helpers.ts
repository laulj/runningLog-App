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

/** What a person would see go wrong: a page wider than the screen, words cut off or too faint, or controls over each other. */
export const layoutFaults = (page: Page) =>
  page.evaluate(() => {
    const faults: string[] = [];
    const name = (el: Element) =>
      `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`;
    const seen = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.closest('.ui-sr-only, .ak-skip, [popover]');
    // The browser itself turns every way of writing a colour into red, green, blue and alpha
    const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const read = (colors: string[]) => {
      paint.clearRect(0, 0, 1, 1);
      for (const color of colors) {
        paint.fillStyle = color;
        paint.fillRect(0, 0, 1, 1);
      }
      return [...paint.getImageData(0, 0, 1, 1).data];
    };
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    /** From 1 to 21. The accessibility rules ask for 4.5, or 3 for large words. */
    const contrast = (el: Element) => {
      const behind: string[] = [];
      for (let up: Element | null = el; up; up = up.parentElement) behind.unshift(getComputedStyle(up).backgroundColor);
      behind.unshift('Canvas');
      const [a, b] = [light(read([...behind, getComputedStyle(el).color])), light(read(behind))];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    if (document.documentElement.scrollWidth > innerWidth) faults.push(`the page is ${document.documentElement.scrollWidth} wide`);
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const words = [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
      if (!words || !seen(el)) continue;
      const box = el.getBoundingClientRect();
      if (box.width <= 1) continue; // kept for screen readers only
      if ( (box.left < -1 || box.right > innerWidth + 1)) faults.push(`off the screen: ${name(el)}`);
      if (getComputedStyle(el).overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) faults.push(`cut off: ${name(el)}`);
      // Drawn words lie on shapes, and a chosen option on a highlight that slides: neither is a background to read
      if (el.closest('svg, .ui-segmented, .ui-bottom-nav, [disabled]')) continue;
      const { fontSize, fontWeight } = getComputedStyle(el);
      const large = parseFloat(fontSize) >= 24 || (parseFloat(fontSize) >= 18.66 && Number(fontWeight) >= 700);
      if (contrast(el) < (large ? 3 : 4.5)) faults.push(`too faint, ${contrast(el).toFixed(1)}: ${name(el)}`);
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
