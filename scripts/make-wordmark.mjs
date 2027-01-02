// Vygeneruje logo „Zvedej!“ (Kanit 800 skloněný, vykřičník modrý) pro přihlášení, úvod a sdílecí kartu:
// modrá verze (modrá z vlajky) na světlé pozadí a bílá verze pro tmavý režim a tmavé karty, k tomu celá bílá na modrý pruh plakátu.
// Spuštění: node scripts/make-wordmark.mjs   (potřebuje Playwright s Chromiem); průhledné okraje ořízne samo (8 px rezerva)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const FONT = readFileSync(
  join(root, 'node_modules/@expo-google-fonts/kanit/800ExtraBold_Italic/Kanit_800ExtraBold_Italic.ttf'),
).toString('base64');

/** tmavě modrá aplikace (FLAG.blue v src/lib/theme.ts) */
const BLUE = '#0F2D5B';
/** světlejší modrá (primaryText v tmavé paletě) – vykřičník na tmavém pozadí, kde by modrá z vlajky zanikla */
const BLUE_ON_DARK = '#8CB8EE';
const PAD = 8;

const page = await (await chromium.launch()).newPage({ viewport: { width: 2400, height: 800 }, deviceScaleFactor: 1 });

for (const { out, color, bang } of [
  { out: 'assets/images/wordmark.png', color: BLUE, bang: BLUE },
  { out: 'assets/images/wordmark-white.png', color: '#FFFFFF', bang: BLUE_ON_DARK },
  // celé bílé, i s vykřičníkem: modrý pruh na plakátu tréninku
  { out: 'assets/images/wordmark-allwhite.png', color: '#FFFFFF', bang: '#FFFFFF' },
]) {
  await page.setContent(`<html><head><style>
    @font-face { font-family: 'Kanit'; font-weight: 800; font-style: italic; src: url(data:font/ttf;base64,${FONT}) format('truetype'); }
    body { margin: 0; background: transparent; }
    canvas { display: block; }
  </style></head><body><canvas id="c" width="2400" height="800"></canvas></body></html>`);
  await page.evaluate(() => document.fonts.load('italic 800 400px Kanit'));
  // kreslí do canvasu a ořízne podle skutečných pixelů (u skloněného písma bbox textu nesedí)
  const dataUrl = await page.evaluate(
    ({ color, PAD, bang }) => {
      const c = document.getElementById('c');
      const ctx = c.getContext('2d');
      ctx.font = 'italic 800 400px Kanit';
      ctx.fillStyle = color;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('Zvedej', 120, 560);
      // vykřičník má vlastní barvu
      const wordW = ctx.measureText('Zvedej').width;
      ctx.fillStyle = bang;
      ctx.fillText('!', 120 + wordW, 560);
      const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
      let x0 = width, y0 = height, x1 = 0, y1 = 0;
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
          if (data[(y * width + x) * 4 + 3] > 0) {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
      const w = x1 - x0 + 1 + PAD * 2;
      const h = y1 - y0 + 1 + PAD * 2;
      const o = document.createElement('canvas');
      o.width = w;
      o.height = h;
      o.getContext('2d').drawImage(c, x0 - PAD, y0 - PAD, w, h, 0, 0, w, h);
      return o.toDataURL('image/png');
    },
    { color, PAD, bang },
  );
  const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
  writeFileSync(join(root, out), buf);
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  console.log('✓', out, w, '×', h, '→ poměr', (w / h).toFixed(4));
}
process.exit(0);
