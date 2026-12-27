import { expect } from '@playwright/test';
import { login, test } from './app';

/** Web sestavený pro starou adresu (EXPO_PUBLIC_MOVED_TO): posílá lidi na novou, ale nikomu nevezme tréninky. */
const NEW = process.env.EXPO_PUBLIC_MOVED_TO ?? '';
test.skip(!NEW, 'jen pro sestavení staré adresy');

test.beforeEach(({ context }) => context.route(`${NEW}**`, (r) => r.fulfill({ contentType: 'text/html', body: 'nová adresa' })));

const COACH = '33333333-3333-4333-8333-333333333333';
for (const path of ['', `join/${COACH}`, 'legal/privacy/'])
  test(`nepřihlášený jde rovnou na stejnou stránku nové adresy: /${path}`, async ({ page }) => {
    await page.goto(`./${path}`);
    await page.waitForURL(`${NEW}${path}`);
  });

test('odkaz z e-mailu se dokončí na staré adrese', async ({ page }) => {
  await page.goto('./#error_code=otp_expired&error_description=x');
  await expect(page.getByText('Odkaz z e-mailu už neplatí')).toBeVisible();
  expect(page.url()).not.toContain(NEW);
});

test('přihlášený vidí, kde Zvedej najde, a může tu dál trénovat', async ({ page, context }) => {
  // přihlášení uložené v zařízení z dřívějška
  await page.goto('./#error_code=otp_expired&error_description=x');
  await page.getByRole('button', { name: 'OK' }).click();
  await login(page, false);
  await expect(page.getByText('Zvedej je teď na zvedej.com')).toBeVisible();
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Otevřít novou adresu' }).click();
  await expect.poll(async () => (await opened).url()).toBe(NEW);
  await page.goto('./training');
  await expect(page.getByText('Zvedej je teď na zvedej.com')).toBeVisible();
});

test('host si nejdřív vytvoří účet, na novou adresu ho aplikace nepošle', async ({ page, backend }) => {
  backend.guest = true;
  await page.goto('./#error_code=otp_expired&error_description=x');
  await page.getByRole('button', { name: 'OK' }).click();
  await login(page, false);
  await expect(page.getByText('Nejdřív si tady vytvoř účet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Otevřít novou adresu' })).toHaveCount(0);
});
