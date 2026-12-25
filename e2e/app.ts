import { expect, test as base, type Page } from '@playwright/test';
import { LEGAL_UPDATED } from '../src/data/legal';
import { EMAIL, PASSWORD, fakeBackend, type Backend } from './backend';

/** Každá zkouška zároveň hlídá, že aplikace nehlásí žádnou chybu. */
export const test = base.extend<{ backend: Backend }>({
  backend: [
    async ({ context, page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        // odpovědi 4xx patří ke zkouškám (špatné heslo, stránka se stavem 404), hlídají se chyby aplikace a zákazy CSP
        if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
      });
      const backend = await fakeBackend(context, LEGAL_UPDATED);
      await use(backend);
      if (!backend.broken) expect(errors, 'chyby v konzoli prohlížeče').toEqual([]);
    },
    { auto: true },
  ],
});

export const openLogin = async (page: Page) => {
  await page.goto('./');
  const mail = page.getByRole('button', { name: 'Přihlásit se e-mailem' });
  const field = page.getByLabel('E-mail');
  await expect(mail.or(field).first()).toBeVisible();
  if (await mail.isVisible()) await mail.click();
  await expect(field).toBeVisible();
};

export const login = async (page: Page) => {
  await openLogin(page);
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByLabel('Heslo', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Přihlásit se', exact: true }).last().click();
  await expect(page.getByText('Vzpěrač měsíce').or(page.getByText('Výzva')).first()).toBeVisible();
};
