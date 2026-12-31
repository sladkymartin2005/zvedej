import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { expect } from '@playwright/test';
import { emailLink, login, loginFormerGuest, openLogin, test } from './app';
import { EMAIL, PASSWORD } from './backend';

test('špatné heslo aplikace srozumitelně odmítne', async ({ page }) => {
  await openLogin(page);
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByLabel('Heslo', { exact: true }).fill('jine-heslo-123');
  await page.getByRole('button', { name: 'Přihlásit se', exact: true }).last().click();
  await expect(page.getByText('E-mail nebo heslo nesedí')).toBeVisible();
});

test('dovnitř se jde jen s účtem, dřívější host ho nejdřív založí', async ({ page, backend }) => {
  await page.goto('./');
  await expect(page.getByRole('button', { name: /Přihlásit se/ }).first()).toBeVisible();
  await expect(page.getByText(/bez registrace/i)).toHaveCount(0);
  await loginFormerGuest(page, backend);
  for (const path of ['training', 'challenge', 'settings', 'upload']) {
    await page.goto('./' + path);
    await expect(page.getByText('Do Zvedej se nově chodí jen s účtem.')).toBeVisible();
  }
});

test('písma a ikony se načtou', async ({ page }) => {
  const missing: string[] = [];
  page.on('response', (r) => {
    if (r.status() === 404 && /\.(ttf|png)/.test(r.url())) missing.push(r.url());
  });
  await login(page);
  // čeká na všechna písma, o která si aplikace řekla
  const failed = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family);
  });
  expect(failed).toEqual([]);
  expect(missing).toEqual([]);
});

test('název hlavního skriptu odpovídá obsahu', async ({ page, request }) => {
  // prohlížeče si skript pamatují rok, změna pod starým názvem by se k nim nedostala
  await openLogin(page);
  const src = await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /\/entry-/.test(s)));
  const body = await (await request.get(src!)).body();
  expect(src).toContain(`/entry-${createHash('md5').update(body).digest('hex')}.js`);
});

test('zapsaný trénink zůstane i po novém načtení', async ({ page, backend }) => {
  await login(page);
  await page.goto('./quick-log');
  await page.getByRole('button', { name: 'Napsat nebo nadiktovat' }).click();
  await page.getByRole('textbox').first().fill('trh 60x2 65x2');
  await page.getByRole('button', { name: 'Uložit' }).first().click();
  await expect.poll(() => JSON.stringify(backend.training)).toContain('"kg":65');
  await page.goto('./log/' + (backend.training!.data as { logs: { id: string }[] }).logs[0].id);
  await expect(page.getByRole('button', { name: '2 × 65 kg' })).toBeVisible();
});

test('hotový trénink se zapíše výběrem: cvik, nástupy, opakování a kila', async ({ page, backend }) => {
  await login(page);
  await page.goto('./quick-log');
  await page.getByRole('button', { name: 'Přidat cvik' }).click();
  await page.getByText('Trh technický', { exact: true }).click();
  await page.getByRole('button', { name: 'Hotovo' }).click();
  await expect(page.getByRole('button', { name: '3 × 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Přidat další kila' }).click();
  await page.getByRole('button', { name: 'Hotovo' }).click();
  await expect(page.getByRole('button', { name: '3 × 3' })).toHaveCount(2);
  await page.getByRole('button', { name: 'Uložit' }).first().click();
  await expect
    .poll(
      () => (backend.training?.data as { logs?: { exercises: { sets: unknown[] }[] }[] })?.logs?.[0]?.exercises[0].sets.length,
    )
    .toBe(6);
});

test('prázdná místa vedou rovnou dál: plány, maxima ze závodů a profil', async ({ page, backend }) => {
  await login(page);
  await page.goto('./plans');
  await expect(page.getByRole('button', { name: 'Napsat si vlastní' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sestavit na míru' })).toBeVisible();
  await page.goto('./progress');
  await page.getByRole('button', { name: 'Použít 80 a 100 kg ze závodů' }).click();
  await expect.poll(() => (backend.training?.data as { maxes?: unknown })?.maxes).toEqual({ snatch: 80, clean_jerk: 100 });
  await expect(page.getByRole('button', { name: /ze závodů/ })).toHaveCount(0);
  await page.goto('./profile');
  // chybí jen klub, nic jiného se nevypisuje a klepnutí ho rovnou nabídne
  await page.getByText('Doplň si klub.').click();
  await expect(page).toHaveURL(/profile-edit\?open=club/);
  await expect(page.getByText('Vyber klub')).toBeVisible();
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

test('registrace ověřuje až celé nové heslo a při problému umožní opravu', async ({ page, backend }) => {
  await openLogin(page);
  await page.getByRole('button', { name: 'Zaregistruj se' }).click();
  await page.getByLabel('Jméno').fill('Petr');
  await page.getByLabel('Příjmení').fill('Testovací');
  await page.getByPlaceholder('DD').fill('1');
  await page.getByPlaceholder('MM').fill('1');
  await page.getByPlaceholder('RRRR').fill('1999');
  await page.getByLabel('E-mail').fill(EMAIL);
  const field = page.getByLabel('Heslo', { exact: true });
  const register = page.getByRole('button', { name: 'Zaregistrovat se' }).last();
  backend.exposedPassword = 'vymyšlené-heslo-🏋️';
  const prefix = createHash('sha1').update(backend.exposedPassword).digest('hex').slice(0, 5).toUpperCase();
  await field.fill(backend.exposedPassword);
  await page.getByRole('checkbox').click({ position: { x: 12, y: 14 } });
  expect(backend.passwordChecks).toEqual([]);
  await register.click();
  await expect(page.getByText(/už objevilo v úniku dat/)).toBeVisible();
  expect(backend.passwordChecks).toEqual(['/range/' + prefix]);
  expect(backend.requests).not.toContain('POST /auth/v1/signup');

  backend.badRange = true;
  await field.fill('jine-testovaci-heslo');
  await register.click();
  await expect(page.getByText(/nepodařilo ověřit, jestli heslo neuniklo/)).toBeVisible();
  expect(backend.requests).not.toContain('POST /auth/v1/signup');
  backend.badRange = false;
  await register.click();
  await expect(page.getByText(/Zkontroluj e-mail a potvrď registraci/)).toBeVisible();
  expect(backend.requests.filter((r) => r === 'POST /auth/v1/signup')).toHaveLength(1);
});

test('zapomenuté heslo pošle e-mail s odkazem', async ({ page, backend }) => {
  await openLogin(page);
  await page.getByLabel('E-mail').fill(EMAIL);
  await page.getByRole('button', { name: 'Zapomenuté heslo' }).click();
  await expect.poll(() => backend.requests).toContain('POST /auth/v1/recover');
  expect(backend.passwordChecks).toEqual([]);
});

test('odkaz na obnovu hesla se zeptá na nové heslo a uloží ho', async ({ page, backend }) => {
  await page.goto(emailLink('recovery'));
  await expect(page.getByText('Nové heslo').first()).toBeVisible();
  expect(page.url(), 'přihlašovací údaje nesmí zůstat v adrese').not.toContain('access_token');
  await page.getByLabel('Heslo', { exact: true }).fill('nove-vymyslene-heslo-2');
  await page.getByLabel('Heslo znovu').fill('nove-vymyslene-heslo-2');
  await page.getByRole('button', { name: 'Uložit' }).click();
  await expect(page.getByText('Heslo je změněné')).toBeVisible();
  expect(backend.newPassword).toBe('nove-vymyslene-heslo-2');
  expect(backend.passwordChecks).toHaveLength(1);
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
  expect(backend.errorReport).toMatchObject({ p_screen: '/team/[id]', p_app: 'web 1.0.0' });
  expect(JSON.stringify(backend.errorReport)).not.toContain('22222222-2222-4222-8222-222222222222');
});

test('chybová obrazovka mluví jazykem aplikace', async ({ page, backend }) => {
  await login(page);
  await page.evaluate(() => {
    const key = 'zvedej:settings:v1';
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), lang: 'en' }));
  });
  backend.broken = true;
  await page.goto('./team/22222222-2222-4222-8222-222222222222');
  await expect(page.getByText('Something went wrong')).toBeVisible();
  await expect(page.getByText('Něco se pokazilo')).toHaveCount(0);
  await page.getByRole('button', { name: 'Report the problem' }).click();
  await expect(page.getByText('Thanks, the problem has been reported')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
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
  await expect(page.getByRole('button', { name: /Zaregistr(uj|ovat) se$/ })).toBeVisible();
});

test('otevřená aplikace si po nasazení sama načte novou verzi', async ({ page, baseURL }) => {
  // pwa-boot.js, sw.js i hlidani.sh poznají verzi podle názvu hlavního souboru „entry-…“
  await page.route(
    `${baseURL}?v=*`,
    (r) => r.fulfill({ contentType: 'text/html', body: '<script src="/_expo/static/js/web/entry-novaverze.js"></script>' }),
    { times: 1 },
  );
  await page.goto('./');
  await page.waitForEvent('load', { timeout: 10_000 });
});

test('kontrola po nasazení pozná hotový web a jeho verzi', async ({ request, baseURL }) => {
  const version = (await (await request.get('./sw.js')).text()).match(/'(zvedej-[0-9a-f]{10})'/)![1];
  const { stdout } = await promisify(execFile)('scripts/hlidani.sh', ['web', version], {
    env: { ...process.env, WEB_URL: baseURL },
  });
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

test('ve vyhledávačích je jen vlastní doména, mapa webu je připravená', async ({ request, baseURL }) => {
  const html = await (await request.get('./')).text();
  const trial = new URL(html.match(/<link rel="canonical" href="([^"]+)"/)![1]).hostname.endsWith('.github.io');
  expect(html.includes('<meta name="robots" content="noindex" />')).toBe(trial);
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
  expect(data['@type']).toBe('WebApplication');
  const map = await (await request.get('./sitemap.xml')).text();
  const urls = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(urls).toContain(`${new URL(baseURL!).pathname}legal/privacy/`);
  for (const u of urls) expect((await request.get(u)).status(), u).toBe(200);
  expect(await (await request.get('./robots.txt')).text()).toContain(`${new URL(baseURL!).pathname}sitemap.xml`);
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
    await expect(page.getByRole('button', { name: /Zaregistr(uj|ovat) se$/ })).toBeVisible();
    expect(await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family))).toEqual([]);
  });
});
