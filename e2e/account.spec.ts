import { expect, type Page } from '@playwright/test';
import { login, openLogin, test } from './app';
import { EMAIL, PASSWORD } from './backend';

/** Účet: změna hesla a e-mailu, potvrzovací e-mail znovu, hlášky na přihlašovací obrazovce. */
const settings = async (page: Page) => {
  await login(page);
  await page.goto('./settings');
  await expect(page.getByText('Smazat účet')).toBeVisible();
};

test('heslo jde změnit v Nastavení, ale jen se současným heslem', async ({ page, backend }) => {
  await settings(page);
  await page.getByRole('button', { name: 'Změnit heslo' }).click();
  const save = page.getByRole('button', { name: 'Uložit' });
  await page.getByLabel('Současné heslo').fill('spatne-heslo-1');
  await page.getByLabel('Nové heslo', { exact: true }).fill('nove-vymyslene-heslo-3');
  await page.getByLabel('Heslo znovu').fill('neco-jineho-1');
  await save.click();
  await expect(page.getByText('Hesla se neshodují')).toBeVisible();
  await page.getByLabel('Heslo znovu').fill('nove-vymyslene-heslo-3');
  await save.click();
  await expect(page.getByText('Současné heslo nesedí')).toBeVisible();
  expect(backend.newPassword).toBeUndefined();
  expect(backend.passwordChecks).toEqual([]);
  await page.getByLabel('Současné heslo').fill(PASSWORD);
  backend.exposedPassword = 'vymyšlené-uniklé-heslo';
  await page.getByLabel('Nové heslo', { exact: true }).fill(backend.exposedPassword);
  await page.getByLabel('Heslo znovu').fill(backend.exposedPassword);
  await save.click();
  await expect(page.getByText(/už objevilo v úniku dat/)).toBeVisible();
  expect(backend.newPassword).toBeUndefined();
  await page.getByLabel('Nové heslo', { exact: true }).fill('nove-vymyslene-heslo-3');
  await page.getByLabel('Heslo znovu').fill('nove-vymyslene-heslo-3');
  await save.click();
  await expect(page.getByText('Heslo je změněné')).toBeVisible();
  expect(backend.newPassword).toBe('nove-vymyslene-heslo-3');
});

test('e-mail jde změnit a aplikace řekne, co potvrdit', async ({ page, backend }) => {
  await settings(page);
  await page.getByRole('button', { name: 'Změnit e-mail' }).click();
  await page.getByLabel('Nový e-mail').fill('jana.nova@example.com');
  await page.getByLabel('Současné heslo').fill(PASSWORD);
  await page.getByRole('button', { name: 'Poslat odkaz' }).click();
  await expect(page.getByText(/jana\.nova@example\.com/)).toBeVisible();
  expect(backend.newEmail).toBe('jana.nova@example.com');
});

test('potvrzovací e-mail jde poslat znovu', async ({ page, backend }) => {
  backend.unconfirmed = true;
  await openLogin(page);
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByLabel('Heslo', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Přihlásit se', exact: true }).last().click();
  await expect(page.getByText('Nejdřív potvrď e-mail')).toBeVisible();
  await page.getByRole('button', { name: 'Poslat potvrzovací e-mail znovu' }).click();
  await expect(page.getByText('Poslali jsme ho znovu')).toBeVisible();
  expect(backend.requests).toContain('POST /auth/v1/resend');
});

test('zapomenuté heslo bez e-mailu řekne, co chybí', async ({ page }) => {
  await openLogin(page);
  await page.getByRole('button', { name: 'Zapomenuté heslo' }).click();
  await expect(page.getByText('Nejdřív napiš svůj e-mail')).toBeVisible();
  // hláška z přihlášení nesmí zůstat viset u registrace
  await page.getByRole('button', { name: 'Zaregistruj se' }).click();
  await expect(page.getByText('Nejdřív napiš svůj e-mail')).toHaveCount(0);
});

test('odkaz na změnu e-mailu se potvrzuje z obou schránek', async ({ page }) => {
  await page.goto('./#message=Confirmation+link+accepted.+Please+proceed+to+confirm+link+sent+to+the+other+email');
  await expect(page.getByText('který přišel do druhé schránky')).toBeVisible();
});
