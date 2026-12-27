// Hlídá velikost webu: na slabém signálu v posilovně rozhoduje každých 100 kB. Při překročení se web nenasadí.
// Když je větší velikost potřeba, zvedni limit tady i v docs/vydani/provoz.md (část 8).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = { 'skripty při prvním otevření': 850, 'nová verze včetně uložení pro práci bez signálu': 2600 };

const dist = 'dist';
// kB po kompresi tak, jak je posílá server (obrázky a písma .woff2 už stlačené jsou)
const kb = (f) => {
  const b = readFileSync(join(dist, f));
  return (/\.(png|jpe?g|woff2)$/.test(f) ? b.length : gzipSync(b).length) / 1024;
};
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const root = new URL(html.match(/<link rel="canonical" href="([^"]+)"/)[1]).pathname;
const entry = [...html.matchAll(/<script src="([^"?]+)/g)].map((m) => m[1].slice(root.length));
const offline = JSON.parse(readFileSync(join(dist, 'sw-assets.json'), 'utf8')).files.filter((f) => f !== './');
const sum = (files) => Math.round(files.reduce((n, f) => n + kb(f), 0));
const size = { 'skripty při prvním otevření': sum(entry), 'nová verze včetně uložení pro práci bez signálu': sum(offline) };

let over = false;
for (const [name, limit] of Object.entries(LIMIT_KB)) {
  const bad = !(size[name] > 0 && size[name] <= limit);
  over ||= bad;
  console.log(`${bad ? '::error::' : ''}velikost: ${name} ${size[name]} kB, limit ${limit} kB`);
}
if (over) process.exit(1);
