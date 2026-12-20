// Vygeneruje ikony aplikace (iOS, Android, web/PWA): bílé pozadí, uprostřed logo „Zvedej!“
// (Kanit 800 skloněný, modrá z vlajky, vykřičník červený – stejné jako scripts/make-wordmark.mjs).
// Nativní úvodní obrazovka (splash) je jen bílá, vše ostatní kreslí animovaná úvodní obrazovka.
// Spuštění: node scripts/make-icons.mjs   (potřebuje Playwright s Chromiem)
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const FONT = readFileSync(
  join(root, 'node_modules/@expo-google-fonts/kanit/800ExtraBold_Italic/Kanit_800ExtraBold_Italic.ttf'),
).toString('base64');

/** modrá z vlajky (FLAG.blue v src/lib/theme.ts) */
const BLUE = '#11457E';
/** červená z vlajky (FLAG.red) – vykřičník */
const RED = '#D7141A';

const files = [
  // iOS / obecná ikona – bez průhlednosti, iOS si rohy zaoblí sám; nápis zabere 80 % šířky
  { out: 'assets/icon.png', size: 1024, width: 0.8, bg: '#FFFFFF', color: BLUE },
  { out: 'public/apple-touch-icon.png', size: 180, width: 0.8, bg: '#FFFFFF', color: BLUE },
  { out: 'public/logo192.png', size: 192, width: 0.8, bg: '#FFFFFF', color: BLUE },
  { out: 'public/logo512.png', size: 512, width: 0.8, bg: '#FFFFFF', color: BLUE },
  // favikona je malá – nápis skoro přes celou šířku
  { out: 'assets/favicon.png', size: 64, width: 0.94, bg: '#FFFFFF', color: BLUE },
  // Android adaptivní ikona: popředí musí být v bezpečné zóně (střední 66 %)
  { out: 'assets/android-icon-background.png', size: 1024, width: 0, bg: '#FFFFFF', color: BLUE },
  { out: 'assets/android-icon-foreground.png', size: 1024, width: 0.6, bg: null, color: BLUE },
  // monochromatickou ikonu si Android přebarví sám – stačí bílý tvar
  { out: 'assets/android-icon-monochrome.png', size: 1024, width: 0.6, bg: null, color: '#FFFFFF', bang: '#FFFFFF' },
  // splash: prázdný průhledný obrázek – nativní úvodní obrazovka je jen bílá a animace
  // (AnimatedSplash: nápis nahoře, činka padá shora) začne z čisté plochy, nic neposkočí
  { out: 'assets/splash-icon.png', size: 1024, width: 0, bg: null, color: BLUE },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const f of files) {
  await page.setViewportSize({ width: f.size, height: f.size });
  await page.setContent(`<html><head><style>
    @font-face { font-family: 'Kanit'; font-weight: 800; font-style: italic; src: url(data:font/ttf;base64,${FONT}) format('truetype'); }
    body { margin: 0; background: transparent; }
  </style></head><body><canvas id="c" width="${f.size}" height="${f.size}"></canvas></body></html>`);
  await page.evaluate(() => document.fonts.load('italic 800 100px Kanit'));
  // nápis se změří podle skutečných pixelů (skloněné písmo přesahuje svůj rámeček) a vycentruje
  const dataUrl = await page.evaluate((f) => {
    const c = document.getElementById('c');
    const ctx = c.getContext('2d');
    if (f.bg) {
      ctx.fillStyle = f.bg;
      ctx.fillRect(0, 0, f.size, f.size);
    }
    if (!f.width) return c.toDataURL('image/png');
    const probe = document.createElement('canvas');
    probe.width = 2400;
    probe.height = 800;
    const p = probe.getContext('2d');
    p.font = 'italic 800 400px Kanit';
    p.fillStyle = '#000';
    p.fillText('Zvedej!', 200, 560);
    const d = p.getImageData(0, 0, probe.width, probe.height).data;
    let x0 = probe.width, y0 = probe.height, x1 = 0, y1 = 0;
    for (let y = 0; y < probe.height; y++)
      for (let x = 0; x < probe.width; x++)
        if (d[(y * probe.width + x) * 4 + 3] > 0) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    const k = (f.size * f.width) / (x1 - x0 + 1);
    const cx = (x0 + x1 + 1) / 2;
    const cy = (y0 + y1 + 1) / 2;
    ctx.save();
    ctx.translate(f.size / 2 - cx * k, f.size / 2 - cy * k);
    ctx.scale(k, k);
    ctx.font = 'italic 800 400px Kanit';
    ctx.fillStyle = f.color;
    ctx.fillText('Zvedej', 200, 560);
    // vykřičník červený (kromě jednobarevné ikony pro Android)
    ctx.fillStyle = f.bang ?? f.RED;
    ctx.fillText('!', 200 + ctx.measureText('Zvedej').width, 560);
    ctx.restore();
    return c.toDataURL('image/png');
  }, { ...f, RED });
  mkdirSync(dirname(join(root, f.out)), { recursive: true });
  writeFileSync(join(root, f.out), Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log('✓', f.out, f.size);
}
await browser.close();
