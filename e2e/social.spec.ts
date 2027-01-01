import { expect } from '@playwright/test';
import { login, test } from './app';
import { FRIEND_ID, USER_ID } from './backend';

const message = (n: number, from = USER_ID, body = `Zpráva ${n}`) => ({
  id: `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`,
  sender_id: from,
  recipient_id: from === USER_ID ? FRIEND_ID : USER_ID,
  body,
  created_at: new Date(Date.UTC(2026, 10, 1, 10, 0, n)).toISOString(),
  read_at: '2026-11-01T12:00:00Z',
  reply_to: null,
});

test('vlastní zprávu jde smazat, cizí ne', async ({ page, backend }) => {
  backend.messages = [message(1, FRIEND_ID, 'Ahoj, jak to šlo?'), message(2, USER_ID, 'Špatně napsané')];
  await login(page);
  await page.goto(`./chat/${FRIEND_ID}`);
  await page.getByText('Ahoj, jak to šlo?').click({ delay: 700 });
  await expect(page.getByRole('button', { name: 'Nahlásit zprávu' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Smazat zprávu' })).toBeHidden();
  await page.getByRole('button', { name: 'Zavřít' }).last().click();
  await page.getByText('Špatně napsané').click({ delay: 700 });
  await page.getByRole('button', { name: 'Smazat zprávu' }).click();
  await page.getByRole('button', { name: 'Smazat', exact: true }).click();
  await expect(page.getByText('Špatně napsané')).toBeHidden();
  await expect(page.getByText('Ahoj, jak to šlo?')).toBeVisible();
  expect(backend.messages).toHaveLength(1);
});

test('dlouhý chat dotáhne i nejstarší zprávy', async ({ page, backend }) => {
  backend.messages = Array.from({ length: 320 }, (_, i) => message(i + 1, i % 2 ? USER_ID : FRIEND_ID));
  await login(page);
  await page.goto(`./chat/${FRIEND_ID}`);
  await expect(page.getByText('Zpráva 320', { exact: true })).toBeVisible();
  const oldest = page.getByText('Zpráva 1', { exact: true });
  await expect(async () => {
    // seznam je otočený: nahoru ke starším zprávám se jde zvětšováním posunu
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('div'))
        if (el.scrollHeight > el.clientHeight + 200) el.scrollTop = el.scrollHeight;
    });
    expect(await oldest.isVisible()).toBe(true);
  }).toPass({ timeout: 20_000, intervals: [50] });
});

test('rozhodnutí správce jde dohledat a požádat o přezkum', async ({ page, backend }) => {
  backend.notices = [
    {
      id: 'n1',
      user_id: USER_ID,
      kind: 'content_removed',
      reason: 'Reklama',
      created_at: '2026-12-01T10:00:00Z',
      seen_at: '2026-12-01T11:00:00Z',
    },
    {
      id: 'n2',
      user_id: USER_ID,
      kind: 'report_dismissed',
      reason: null,
      created_at: '2026-11-01T10:00:00Z',
      seen_at: '2026-11-01T11:00:00Z',
    },
  ];
  await login(page);
  await page.goto('./settings');
  await page.getByRole('button', { name: 'Soukromí' }).click();
  await page.getByRole('button', { name: /Rozhodnutí správce/ }).click();
  await expect(page.getByText('Tvůj obsah byl odstraněn')).toBeVisible();
  await expect(page.getByText('Reklama')).toBeVisible();
  // u vyřízeného nahlášení se není proti čemu odvolat
  await expect(page.getByRole('button', { name: 'Požádat o přezkum' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Požádat o přezkum' }).click();
  await page.getByLabel('Tvoje vyjádření').fill('Nešlo o reklamu, byl to můj klub.');
  await page.getByRole('button', { name: 'Odeslat žádost' }).click();
  await expect(page.getByText('Žádost odeslána')).toBeVisible();
  expect(backend.appeal).toEqual({ p_notice: 'n1', p_body: 'Nešlo o reklamu, byl to můj klub.' });
});

test('z přátel vede cesta k hledání vzpěračů', async ({ page }) => {
  await login(page);
  await page.goto('./friends');
  await expect(page).toHaveURL(/messages$/);
  await page.getByRole('button', { name: 'Najít vzpěrače' }).first().click();
  await expect(page.getByPlaceholder('Hledat vzpěrače nebo klub')).toBeFocused();
});

test('popisek vlastního videa jde opravit', async ({ page, backend }) => {
  backend.videos = [
    {
      id: 'v1',
      user_id: USER_ID,
      month: '2026-12-01',
      video_url: 'https://test-projekt.supabase.co/v.mp4',
      thumbnail_url: null,
      caption: 'Tr 80',
      likes_count: 0,
      created_at: '2026-12-10T10:00:00Z',
    },
  ];
  await login(page);
  await page.goto(`./videos?user=${USER_ID}`);
  await page.getByRole('button', { name: 'Další možnosti' }).click();
  await page.getByRole('button', { name: 'Upravit popisek' }).click();
  await page.getByLabel('Popisek').fill('Trh 80');
  await page.getByRole('button', { name: 'Uložit', exact: true }).click();
  await expect(page.getByText('Trh 80').first()).toBeVisible();
  expect(backend.videos[0].caption).toBe('Trh 80');
});

test('na profilu je první řada videí vidět celá na každém telefonu', async ({ page, backend, isMobile }) => {
  test.skip(!isMobile, 'na počítači jsou videa vedle');
  backend.videos = [0, 1, 2].map((i) => ({
    id: `v${i}`,
    user_id: USER_ID,
    month: `2026-1${i}-01`,
    video_url: 'https://test-projekt.supabase.co/v.mp4',
    thumbnail_url: null,
    caption: null,
    likes_count: 3,
    created_at: '2026-12-10T10:00:00Z',
  }));
  // nejvyšší podoba profilu: klub, kategorie i motto
  await page.route('**/rest/v1/profiles?*', async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const person = {
      id: USER_ID,
      first_name: 'Jana',
      last_name: 'Testovací',
      gender: 'F',
      birth_year: 1999,
      age_group: 'SENIOR',
      weight_category: '69',
      pr_snatch: 80,
      pr_clean_jerk: 100,
      club_id: 51,
      motto: 'Nejdřív technika, potom kila',
      show_activity: true,
      is_public: true,
      is_coach: false,
      created_at: '2026-01-01T00:00:00Z',
    };
    const single = (route.request().headers()['accept'] ?? '').includes('vnd.pgrst.object');
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'application/json',
      body: JSON.stringify(single ? person : [person]),
    });
  });
  await login(page);
  await page.goto('./profile');
  const video = page.getByRole('button', { name: /2026/ }).first();
  await expect(video).toBeVisible();
  for (const [width, height] of [
    // nejmenší iPhone a malý iPhone v Safari s lištami
    [320, 548],
    [375, 553],
    [360, 616],
    [375, 647],
    [390, 664],
    [414, 716],
    [360, 776],
    [412, 891],
    [440, 956],
    // naležato jsou videa vedle rekordů
    [667, 375],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(
        async () => {
          const tile = (await video.boundingBox())!;
          const bar = (await page.getByRole('tablist').last().boundingBox())!;
          return Math.round(bar.y - tile.y - tile.height);
        },
        { message: `místo mezi videem a lištou při ${width} × ${height}` },
      )
      .toBeGreaterThanOrEqual(8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('ukázané tréninkové osobáky jsou na cizím profilu', async ({ page }) => {
  await page.context().route(/\/rest\/v1\/profiles\?.*22222222/, async (route) => {
    const res = { id: FRIEND_ID, first_name: 'Eva', last_name: 'Zkušební', show_training_prs: true, is_public: true, created_at: '2026-01-01T00:00:00Z' };
    const single = (route.request().headers()['accept'] ?? '').includes('vnd.pgrst.object');
    await route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'application/json',
      body: JSON.stringify(single ? res : [res]),
    });
  });
  await page.context().route('**/rest/v1/rpc/shared_training_prs', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      contentType: 'application/json',
      body: JSON.stringify({ snatch: 92.5, cleanJerk: 115 }),
    }),
  );
  await login(page);
  await page.goto(`./user/${FRIEND_ID}`);
  await expect(page.getByText('Tréninkové osobáky')).toBeVisible();
  await expect(page.getByText(/^9[23](,5)? \/ 115$/)).toBeVisible();
});
