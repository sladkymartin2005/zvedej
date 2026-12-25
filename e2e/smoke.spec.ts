import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test as base, type Page } from '@playwright/test';
import { LEGAL_UPDATED } from '../src/data/legal';
import { EMAIL, PASSWORD, fakeBackend, session, type Backend } from './backend';

/** Každá zkouška zároveň hlídá, že aplikace nehlásí žádnou chybu. */
const test = base.extend<{ backend: Backend }>({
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

const openLogin = async (page: Page) => {
  await page.goto('./');
  const mail = page.getByRole('button', { name: 'Přihlásit se e-mailem' });
  const field = page.getByLabel('E-mail');
  await expect(mail.or(field).first()).toBeVisible();
  if (await mail.isVisible()) await mail.click();
  await expect(field).toBeVisible();
};

const login = async (page: Page) => {
  await openLogin(page);
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByLabel('Heslo', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Přihlásit se', exact: true }).last().click();
  await expect(page.getByText('Vzpěrač měsíce').or(page.getByText('Výzva')).first()).toBeVisible();
};

test('špatné heslo aplikace srozumitelně odmítne', async ({ page }) => {
  await openLogin(page);
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByLabel('Heslo', { exact: true }).fill('jine-heslo-123');
  await page.getByRole('button', { name: 'Přihlásit se', exact: true }).last().click();
  await expect(page.getByText('E-mail nebo heslo nesedí')).toBeVisible();
});

test('zapsaný trénink zůstane i po novém načtení', async ({ page, backend }) => {
  await login(page);
  await page.goto('./quick-log');
  await page.getByRole('textbox').first().fill('trh 60x2 65x2');
  await page.getByRole('button', { name: 'Uložit' }).first().click();
  await expect.poll(() => JSON.stringify(backend.training)).toContain('"kg":65');
  await page.goto('./log/' + (backend.training!.data as { logs: { id: string }[] }).logs[0].id);
  await expect(page.getByRole('button', { name: '2 × 65 kg' })).toBeVisible();
});

test('mladší 15 let se v Česku nezaregistruje', async ({ page, backend }) => {
  await openLogin(page);
  await page.getByRole('button', { name: 'Zaregistruj se' }).click();
  await page.getByLabel('Jméno').fill('Petr');
  await page.getByLabel('Příjmení').fill('Testovací');
  await page.getByPlaceholder('DD').fill('1');
  await page.getByPlaceholder('MM').fill('1');
  await page.getByPlaceholder('RRRR').fill(String(new Date().getFullYear() - 13));
  await page.getByLabel('E-mail').fill('petr.testovaci@example.com');
  await page.getByLabel('Heslo', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox').click({ position: { x: 12, y: 14 } });
  await page.getByRole('button', { name: 'Zaregistrovat se' }).last().click();
  await expect(page.getByText('v Česku od 15 let').first()).toBeVisible();
  expect(backend.requests).not.toContain('POST /auth/v1/signup');
});

test('zapomenuté heslo pošle e-mail s odkazem', async ({ page, backend }) => {
  await openLogin(page);
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByRole('button', { name: 'Zapomenuté heslo' }).click();
  await expect.poll(() => backend.requests).toContain('POST /auth/v1/recover');
});

/** adresa, na kterou Supabase přesměruje po klepnutí na odkaz v e-mailu */
const emailLink = (type: 'recovery' | 'signup') => {
  const s = session();
  return `./#access_token=${s.access_token}&refresh_token=r&expires_in=3600&expires_at=${s.expires_at}&token_type=bearer&type=${type}`;
};

test('odkaz na obnovu hesla se zeptá na nové heslo a uloží ho', async ({ page, backend }) => {
  await page.goto(emailLink('recovery'));
  await expect(page.getByText('Nové heslo').first()).toBeVisible();
  expect(page.url(), 'přihlašovací údaje nesmí zůstat v adrese').not.toContain('access_token');
  await page.getByLabel('Heslo', { exact: true }).fill('nove-vymyslene-heslo-2');
  await page.getByLabel('Heslo znovu').fill('nove-vymyslene-heslo-2');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByText('Heslo je změněné')).toBeVisible();
  expect(backend.newPassword).toBe('nove-vymyslene-heslo-2');
  await expect(page.getByText('Nové heslo')).toHaveCount(0);
  // jinde se odhlásí a podruhé už se neptá
  expect(backend.requests).toContain('POST /auth/v1/logout');
  await page.reload();
  await expect(page.getByText('Vítej v aplikaci!')).toBeVisible();
  await expect(page.getByText('Nové heslo')).toHaveCount(0);
});

test('odkaz na potvrzení e-mailu rovnou přihlásí', async ({ page }) => {
  await page.goto(emailLink('signup'));
  await expect(page.getByText('Vítej v aplikaci!')).toBeVisible();
  await page.goBack();
  expect(page.url(), 'přihlašovací údaje nesmí zůstat ani v historii').not.toContain('access_token');
  await expect(page.getByText('Nové heslo')).toHaveCount(0);
});

test('prošlý odkaz z e-mailu řekne, co dál', async ({ page }) => {
  await page.goto('./#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  await expect(page.getByText('Odkaz z e-mailu už neplatí')).toBeVisible();
});

test('když obrazovka spadne, jde chybu nahlásit a vrátit se', async ({ page, backend }) => {
  await login(page);
  backend.broken = true; // server pošle nesmysl místo dat svěřence
  await page.goto('./team/22222222-2222-4222-8222-222222222222');
  await expect(page.getByText('Něco se pokazilo')).toBeVisible();
  await page.getByRole('button', { name: 'Nahlásit chybu' }).click();
  await expect(page.getByText('Díky, chyba je nahlášená')).toBeVisible();
  expect(backend.errorReport).toMatchObject({ p_screen: '/team/22222222-2222-4222-8222-222222222222', p_app: 'web 1.0.0' });
});

test('správce vidí přehled provozu', async ({ page, backend }) => {
  backend.admin = true;
  await login(page);
  await page.goto('./moderation');
  await page.getByRole('tab', { name: 'Provoz' }).click();
  await expect(page.getByText('Nepovedené úlohy: zaloha')).toBeVisible();
  await expect(page.getByText('TypeError: zkouška')).toBeVisible();
});

test('neznámá adresa má českou stránku a cestu zpátky', async ({ page }) => {
  await page.goto('./tohle-neexistuje');
  await expect(page.getByText('Tahle stránka neexistuje')).toBeVisible();
  await expect(page.getByText(/unmatched|sitemap/i)).toHaveCount(0);
  await page.getByRole('button', { name: 'Na úvod' }).click();
  await expect(page.getByText('Zaregistruj se').first()).toBeVisible();
});

test('otevřená aplikace si po nasazení sama načte novou verzi', async ({ page }) => {
  // pwa-boot.js, sw.js i hlidani.sh poznají verzi podle názvu hlavního souboru „entry-…“
  await page.route('**/zvedej/?v=*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<script src="/zvedej/_expo/static/js/web/entry-novaverze.js"></script>' }),
    { times: 1 },
  );
  await page.goto('./');
  await page.waitForEvent('load', { timeout: 10_000 });
});

test('kontrola po nasazení pozná hotový web a jeho verzi', async ({ request, baseURL }) => {
  const version = (await (await request.get('./sw.js')).text()).match(/'(zvedej-[0-9a-f]{10})'/)![1];
  const { stdout } = await promisify(execFile)('scripts/hlidani.sh', ['web', version], { env: { ...process.env, WEB_URL: baseURL } });
  expect(stdout).toContain('V pořádku');
});

test('seznam obrazovek z vývoje není veřejný', async ({ page }) => {
  await page.goto('./_sitemap');
  await expect(page.getByText('Tahle stránka neexistuje')).toBeVisible();
});

test('zásady jdou otevřít bez přihlášení a mají vlastní titulek', async ({ page, request }) => {
  const html = await (await request.get('./legal/privacy/')).text();
  expect(html.match(/<title>(.*)<\/title>/)?.[1]).toBe('Ochrana osobních údajů | Zvedej');
  await page.goto('./legal/privacy/');
  await expect(page.getByText('Ochrana osobních údajů').first()).toBeVisible();
});

test('zkušební adresa se nemá ukazovat ve vyhledávačích, mapa webu je připravená', async ({ request }) => {
  const html = await (await request.get('./')).text();
  expect(html).toContain('<meta name="robots" content="noindex" />');
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
  expect(data['@type']).toBe('WebApplication');
  const map = await (await request.get('./sitemap.xml')).text();
  const urls = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(urls).toContain('/zvedej/legal/privacy/');
  for (const u of urls) expect((await request.get(u)).status(), u).toBe(200);
  expect(await (await request.get('./robots.txt')).text()).toContain('/zvedej/sitemap.xml');
});

test.describe('bez signálu', () => {
  test.use({ serviceWorkers: 'allow' });
  test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright umí service worker jen v Chromiu');

  test('aplikace se otevře i bez připojení, včetně ikon a písma', async ({ page, context }) => {
    await page.goto('./');
    // uložené je všechno, co stránka při startu potřebuje
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const { files } = await (await fetch('./sw-assets.json')).json();
            const saved = await Promise.all(files.map((f: string) => caches.match(f)));
            return (await navigator.serviceWorker.getRegistration())?.active && saved.every(Boolean);
          }),
        { timeout: 20_000 },
      )
      .toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText('Zaregistruj se').first()).toBeVisible();
    expect(await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family))).toEqual([]);
  });
});
