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
