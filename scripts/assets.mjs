// Po `expo export`: písma a ikony z knihoven leží v assets/node_modules, ale Cloudflare Pages složky s tímhle názvem
// nezveřejní. Složka se proto přejmenuje a s ní i odkazy v kódu.
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const assets = join('dist', 'assets');
const from = '/assets/node_modules/';
const to = '/assets/knihovny/';
if (!existsSync(join(assets, 'node_modules'))) throw new Error('assets.mjs: dist/assets/node_modules neexistuje, úprava už možná není potřeba');
renameSync(join(assets, 'node_modules'), join(assets, 'knihovny'));

let changed = 0;
for (const f of readdirSync('dist', { recursive: true, encoding: 'utf8' })) {
  if (!/\.(js|css|html|json)$/.test(f)) continue;
  const p = join('dist', f);
  const s = readFileSync(p, 'utf8');
  if (!s.includes(from)) continue;
  writeFileSync(p, s.replaceAll(from, to));
  changed++;
}
if (!changed) throw new Error('assets.mjs: v kódu nejsou žádné odkazy na assets/node_modules');
const left = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => f.split(/[\\/]/).includes('node_modules'));
if (left.length) throw new Error(`assets.mjs: Cloudflare Pages nezveřejní ${left[0]}`);
console.log(`assets: písma a ikony v assets/knihovny, upraveno souborů: ${changed}`);
