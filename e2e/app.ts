import { expect, test as base, type Page, type Request } from '@playwright/test';
import { LEGAL_UPDATED } from '../src/data/legal';
import { EMAIL, PASSWORD, fakeBackend, session, type Backend } from './backend';

/**
 * Než zkouška skočí na jinou adresu, počká, až se stránka donačte. Safari totiž každý požadavek přerušený odchodem
 * ze stránky hlásí jako chybu („due to access control checks“) a hlídání chyb by nepoznalo, která je skutečná.
 */
function waitBeforeLeaving(page: Page) {
  const QUIET_MS = 300;
  const MAX_MS = 5000;
  const busy = new Set<Request>();
  let last = 0;
  const changed = () => (last = Date.now());
  page.on('request', (r) => changed() && busy.add(r));
  for (const done of ['requestfinished', 'requestfailed'] as const)
    page.on(done as 'requestfinished', (r) => changed() && busy.delete(r));
  const quiet = async () => {
    const end = Date.now() + MAX_MS;
    while (Date.now() < end && (busy.size > 0 || Date.now() - last < QUIET_MS)) await page.waitForTimeout(50);
    busy.clear();
  };
  const goto = page.goto.bind(page);
  const reload = page.reload.bind(page);
  page.goto = async (...args) => {
    await quiet();
    return goto(...args);
  };
  page.reload = async (...args) => {
    await quiet();
    return reload(...args);
  };
}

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
      waitBeforeLeaving(page);
      const backend = await fakeBackend(context, LEGAL_UPDATED);
      await use(backend);
      // Aplikace na staré adrese odejde na novou sama, na to waitBeforeLeaving nestačí. Safari pak nedočtené písmo hlásí
      // touhle chybou, ale stránka, které by chybělo, už neexistuje. Jiné chyby se počítají i tady.
      const moved = /^https:/.test(page.url());
      const real = errors.filter((e) => !(moved && /^NetworkError:\s+A network error occurred\.$/.test(e)));
      if (!backend.broken) expect(real, 'chyby v konzoli prohlížeče').toEqual([]);
    },
    { auto: true },
  ],
});

/** adresa, na kterou Supabase přesměruje po klepnutí na odkaz v e-mailu */
export const emailLink = (type: 'recovery' | 'signup') => {
  const s = session();
  return `./#access_token=${s.access_token}&refresh_token=r&expires_in=3600&expires_at=${s.expires_at}&token_type=bearer&type=${type}`;
};

/** `start` = false: přihlašuje se tam, kam zkouška došla sama */
export const openLogin = async (page: Page, start = true) => {
  if (start) await page.goto('./');
  const mail = page.getByRole('button', { name: 'Přihlásit se e-mailem' });
  const field = page.getByLabel('E-mail');
  await expect(mail.or(field).first()).toBeVisible();
  if (await mail.isVisible()) await mail.click();
  await expect(field).toBeVisible();
};

const submitLogin = async (page: Page, start: boolean) => {
  await openLogin(page, start);
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByLabel('Heslo', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Přihlásit se', exact: true }).last().click();
};

export const login = async (page: Page, start = true) => {
  await submitLogin(page, start);
  await expect(page.getByText('Vzpěrač měsíce').or(page.getByText('Výzva')).first()).toBeVisible();
};

/** Kdo dřív začal bez registrace: aplikace mu nabídne jen založení účtu, zamčený web ani to. */
export const loginFormerGuest = async (page: Page, backend: Backend, start = true, text = 'Do Zvedej se nově chodí jen s účtem.') => {
  backend.guest = true;
  await submitLogin(page, start);
  await expect(page.getByText(text)).toBeVisible();
};
