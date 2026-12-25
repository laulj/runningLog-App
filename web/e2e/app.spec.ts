import { addRun, expect, layoutFaults, outline, PASSWORD, picture, place, register, test } from './helpers.ts';

// 6:30 AM on 24 December in Malaysia, when it is still the 23rd in UTC
const NOW = new Date('2026-12-23T22:30:00Z');
test.beforeEach(({ page }) => page.clock.setFixedTime(NOW));

test('a run with laps lands on its own day, is changed, and is deleted', async ({ page }) => {
  await register(page);
  await page.getByRole('link', { name: 'Add run' }).first().click();
  await expect(page.getByLabel('Day', { exact: true })).toHaveValue('2026-12-24');
  await page.getByLabel('Distance in km').fill('5');
  await page.getByLabel('Time').fill('25:30');
  await expect(page.getByText('5:06 a kilometre')).toBeVisible();
  for (const [i, lap] of ['5:12', '5:08'].entries()) {
    await page.getByRole('button', { name: 'Add lap' }).click();
    await expect(page.getByLabel(`Lap ${i + 1}`, { exact: true })).toBeFocused();
    await page.keyboard.type(lap);
  }
  await page.getByRole('button', { name: 'Save run' }).click();
  await expect(page.getByRole('cell', { name: 'Thu 24 Dec' })).toBeVisible();

  await place(page, 'Home').click();
  await expect(page.getByRole('heading', { name: '5 km in 1 run, at 5:06 a kilometre.' })).toBeVisible();
  await page.getByRole('link', { name: 'Thursday 24 December, 5 km in 25:30' }).click();
  await expect(page.getByLabel('Lap 2', { exact: true })).toHaveValue('5:08');
  await page.getByLabel('Distance in km').fill('6,5');
  await page.getByRole('button', { name: 'Save run' }).click();
  await expect(page.getByRole('cell', { name: '6.5 km' })).toBeVisible();

  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('cell', { name: '6.5 km' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete run' }).click();
  await expect(page.getByRole('heading', { name: 'No runs here yet' })).toBeVisible();
});

test('what is typed wrongly is said beside it', async ({ page }) => {
  await register(page);
  await page.goto('/runs/new');
  await page.getByLabel('Time').fill('25');
  await page.getByRole('button', { name: 'Save run' }).click();
  await expect(page.getByLabel('Distance in km')).toHaveAccessibleDescription(/above 0/);
  await expect(page.getByLabel('Time')).toHaveAccessibleDescription(/25:30/);
});

test.describe('rules of the server', () => {
  test.use({ expected: /^400 \/api\/(runs|strategies|login|register)$/ });

  test('reach the screen', async ({ page }) => {
    await register(page);
    await page.goto('/runs/new');
    await page.getByLabel('Distance in km').fill('5');
    await page.getByLabel('Time').fill('25:30');
    await page.getByRole('button', { name: 'Add lap' }).click();
    await page.getByLabel('Lap 1', { exact: true }).fill('26:00');
    await page.getByRole('button', { name: 'Save run' }).click();
    await expect(page.getByText('The laps come to 26:00, more than the 25:30 of the run.')).toBeVisible();
  });

  test('a wrong password is refused, and signing in leads back', async ({ page }) => {
    const username = await register(page);
    await page.getByRole('button', { name: 'Your account' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { name: 'Log every run.' })).toBeVisible();
    await page.goto('/charts');
    await expect(page).toHaveURL('/login');
    await page.getByLabel('Username').fill(username.toUpperCase());
    await page.getByLabel('Password').fill('wrong');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText("That username and password don't match.");
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL('/charts');
  });

  test('strategies are named, used, renamed and deleted without their runs', async ({ page }) => {
    await register(page);
    await place(page, 'Strategies').click();
    await page.getByRole('button', { name: 'Add strategy' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name').fill('Half marathon');
    await dialog.getByLabel('Description').fill('Long and slow');
    await dialog.getByRole('button', { name: 'Add strategy' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('Long and slow')).toBeVisible();

    await page.getByRole('button', { name: 'Add strategy' }).click();
    await dialog.getByLabel('Name').fill('half MARATHON');
    await dialog.getByRole('button', { name: 'Add strategy' }).click();
    await expect(dialog.getByText('You already have a strategy with that name.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    // The chosen strategy goes along to the form
    await page.getByRole('link', { name: 'Half marathon' }).click();
    await page.getByRole('link', { name: 'Add run' }).first().click();
    await expect(page.getByLabel('Strategy', { exact: true })).toHaveValue(/\d/);
    await page.getByLabel('Distance in km').fill('15');
    await page.getByLabel('Time').fill('1:24:00');
    await page.getByRole('button', { name: 'Save run' }).click();
    await expect(page.getByRole('cell', { name: 'Half marathon' })).toBeVisible();

    await place(page, 'Strategies').click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(dialog).toContainText('Its 1 run stays in your log');
    await dialog.getByRole('button', { name: 'Delete strategy' }).click();
    await expect(page.getByRole('heading', { name: 'No strategies yet' })).toBeVisible();
    await page.goto('/runs');
    await expect(page.getByRole('cell', { name: 'No strategy' })).toBeVisible();
  });
});

test('back, refresh and the export work', async ({ page }) => {
  await register(page);
  await addRun(page, { date: '2026-11-30', distance_m: 5000, duration_s: 1530 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Month before' }).click();
  await expect(page.getByRole('heading', { name: 'November 2026' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: '5 km in 1 run, at 5:06 a kilometre.' })).toBeVisible();
  await place(page, 'Runs').click();
  await expect(page).toHaveURL('/runs');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'November 2026' })).toBeVisible();

  await page.getByRole('button', { name: 'Your account' }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export my runs' }).click()]);
  expect(file.suggestedFilename()).toBe('runs.csv');
});

test('every screen fits, in light and dark', async ({ page }) => {
  test.setTimeout(120_000);
  const fits = async (name: string) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await picture(page, `${name}-${colorScheme}`);
    }
    console.log(`OUT ${test.info().project.name} ${name}\n` + (await outline(page)).map((l) => `OUT ${l}`).join('\n'));
    expect.soft(await layoutFaults(page), name).toEqual([]);
  };
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Log every run.' })).toBeVisible();
  await page.getByRole('radio', { name: '3 Dec' }).check();
  await expect(page.getByRole('img', { name: '3 Dec: 5 km in 25:30.' })).toBeVisible();
  await fits('landing');
  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await fits('register');

  await register(page);
  await fits('home-empty');
  const token = (await page.context().cookies()).find((cookie) => cookie.name === 'csrftoken')!.value;
  const ids: number[] = [];
  for (const name of ['Half marathon', '5k speed', 'Easy miles']) {
    const answer = await page.request.post('/api/strategies', { headers: { 'X-CSRFToken': token }, data: { name } });
    ids.push((await answer.json()).id);
  }
  const [half, speed, easy] = ids;
  for (const [date, strategy, distance_m, duration_s, laps, note] of [
    ['2026-11-28', half, 11000, 3762, [], ''],
    ['2026-12-03', speed, 5000, 1530, [312, 308, 306, 304, 300], ''],
    ['2026-12-05', half, 12000, 4080, [], ''],
    ['2026-12-10', speed, 5000, 1515, [308, 306, 303, 301, 297], ''],
    ['2026-12-12', half, 14000, 4732, [], ''],
    ['2026-12-15', easy, 6500, 2100, [], ''],
    ['2026-12-17', speed, 5000, 1498, [304, 302, 300, 298, 294], ''],
    ['2026-12-19', half, 21097, 7200, [], 'Second half faster than the first'],
    ['2026-12-24', speed, 5000, 1483, [301, 299, 297, 295, 291], ''],
    ['2026-12-24', easy, 3000, 1020, [], 'Evening jog'],
  ] as const) {
    await addRun(page, { date, strategy, distance_m, duration_s, laps, note });
  }
  for (const [name, address, heading] of [
    ['home', '/', '76.597 km in 9 runs, at 5:28 a kilometre.'],
    ['runs', '/runs', 'Runs'],
    ['charts', '/charts', 'Your laps are 47 seconds faster in all than on 3 Dec.'],
    ['strategies', '/strategies', 'Strategies'],
  ] as const) {
    await page.goto(address);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await fits(name);
  }
  await page.goto('/runs');
  await page.getByRole('link', { name: 'Thu 24 Dec' }).last().click();
  await expect(page.getByLabel('Lap 5', { exact: true })).toHaveValue('4:51');
  await fits('run');
  await page.getByRole('button', { name: 'Your account' }).click();
  await expect(page.getByRole('link', { name: 'Export my runs' })).toBeVisible();
  await picture(page, 'account');
});
