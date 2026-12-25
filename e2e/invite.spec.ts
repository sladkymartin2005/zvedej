import { expect } from '@playwright/test';
import { emailLink, login, openLogin, test } from './app';
import { EMAIL, FRIEND_ID, PASSWORD } from './backend';

const INVITE = `./join/${FRIEND_ID}`;

test('pozvánka od trenéra počká na přihlášení a jde dokončit', async ({ page, backend }) => {
  await page.goto(INVITE);
  await expect(page.getByText('Trenér tě zve do svého týmu')).toBeVisible();
  await openLogin(page, false);
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByLabel('Heslo', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Přihlásit se', exact: true }).last().click();
  await expect(page.getByText('Eva Zkušební')).toBeVisible();
  // úvodní průvodce pro nové lidi pozvánku nesmí přebít
  await page.waitForTimeout(1500);
  await expect(page.getByText('Vítej v aplikaci!')).toHaveCount(0);
  await page.getByRole('button', { name: 'Připojit se' }).click();
  await page.getByRole('button', { name: 'Souhlasím a připojit' }).click();
  await expect(page.getByText('Jsi v týmu trenéra.')).toBeVisible();
  expect(backend.joined).toBe(FRIEND_ID);
  // průvodce přijde na řadu až na hlavních obrazovkách
  await page.getByRole('button', { name: 'Zpět' }).click();
  await expect(page.getByText('Vítej v aplikaci!')).toBeVisible();
});

test('pozvánka přežije i cestu přes potvrzovací e-mail a podruhé už se neukáže', async ({ page }) => {
  await page.goto(INVITE);
  await expect(page.getByText('Trenér tě zve do svého týmu')).toBeVisible();
  await page.goto(emailLink('signup'));
  await expect(page.getByText('Eva Zkušební')).toBeVisible();
  await page.goto('./');
  await expect(page.getByText('Vítej v aplikaci!')).toBeVisible();
  await expect(page.getByText('Eva Zkušební')).toHaveCount(0);
});

test('přihlášený otevře pozvánku rovnou a výpadek netvrdí, že je odkaz neplatný', async ({ page, backend }) => {
  await login(page);
  backend.failing = 'GET /rest/v1/profiles';
  await page.goto(INVITE);
  await expect(page.getByRole('button', { name: 'Zkusit znovu' })).toBeVisible();
  await expect(page.getByText('Odkaz není platný')).toHaveCount(0);
  backend.failing = undefined;
  await page.getByRole('button', { name: 'Zkusit znovu' }).click();
  await expect(page.getByText('Eva Zkušební')).toBeVisible();
});
