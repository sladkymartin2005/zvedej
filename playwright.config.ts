import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/**
 * Proklikání hotového webu ve skutečných prohlížečích. Potřebuje složku dist sestavenou proti vymyšlenému serveru:
 *   npm run e2e:build && npm run e2e
 */
const PORT = 8130;
// web v dist běží pod adresou, se kterou se sestavil: / (vlastní doména) nebo /zvedej/ (GitHub Pages)
const html = existsSync('dist/index.html') ? readFileSync('dist/index.html', 'utf8') : '';
const BASE = new URL(html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? 'http://localhost/').pathname;
const cz = { locale: 'cs-CZ', timezoneId: 'Europe/Prague', baseURL: `http://localhost:${PORT}${BASE}` };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  webServer: { command: 'node e2e/server.mjs', url: cz.baseURL, env: { PORT: String(PORT), BASE }, reuseExistingServer: false },
  // nový projekt přidat i do .github/workflows/ci.yml, tam se proklikání dělí podle projektů
  projects: [
    // iPhone má Safari, ta v kontejnerech pro vývoj většinou není; na GitHubu běží vždy
    ...(process.env.CI || process.env.E2E_SAFARI
      ? [{ name: 'iPhone', use: { ...devices['iPhone SE'], ...cz, serviceWorkers: 'block' as const } }]
      : []),
    { name: 'Android', use: { ...devices['Pixel 7'], ...cz, serviceWorkers: 'block' as const } },
    { name: 'počítač', use: { ...devices['Desktop Chrome'], ...cz, serviceWorkers: 'block' as const } },
  ],
});
