import { expect } from '@playwright/test';
import { login, loginFormerGuest, openLogin, test } from './app';

/** Web zamčený do veřejného spuštění (EXPO_PUBLIC_CLOSED): dovnitř jen hotové účty, zvenku žádná registrace ani právní stránky. */
test.skip(process.env.EXPO_PUBLIC_CLOSED !== '1', 'jen pro zamčený web');

const NOTE = 'Zvedej zatím zkoušíme. Zaregistrovat se půjde po spuštění.';

test('zvenku je vidět jen přihlášení', async ({ page }) => {
  for (const path of ['', 'legal/privacy/', 'legal/contact/', 'report-content/', 'account']) {
    await page.goto('./' + path);
    await expect(page.getByText(NOTE)).toBeVisible();
    await expect(page.getByText(/zaregistruj|zaregistrovat se$|podmínky použití|provozovatel/i)).toHaveCount(0);
  }
  await openLogin(page);
  await expect(page.getByText(NOTE)).toBeVisible();
  await expect(page.getByRole('button', { name: /zaregistr/i })).toHaveCount(0);
});

test('kdo má účet, přihlásí se a právní stránky najde', async ({ page }) => {
  await login(page);
  await page.goto('./legal/privacy/');
  await expect(page.getByText('Ochrana osobních údajů').first()).toBeVisible();
});

test('dřívější host si účet zatím nezaloží, ale může tréninky smazat', async ({ page, backend }) => {
  await loginFormerGuest(page, backend, true, 'účet si založíš po spuštění');
  await expect(page.getByRole('button', { name: 'Vytvořit účet' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nechci účet, smazat moje tréninky' })).toBeVisible();
});

test('vyhledávače web neukážou', async ({ request }) => {
  for (const path of ['', 'legal/privacy/']) expect(await (await request.get('./' + path)).text()).toContain('content="noindex"');
});
