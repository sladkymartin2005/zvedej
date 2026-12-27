// Po `expo export`: písma a ikony z knihoven leží v assets/node_modules, ale Cloudflare Pages složky s tímhle názvem
// nezveřejní. Složka se proto přejmenuje a s ní i odkazy v kódu. Upravený skript dostane nový otisk v názvu, protože
// prohlížeče i Cloudflare si soubory z _expo/static pamatují rok (public/_headers) a změnu pod starým názvem by neviděly.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const assets = join('dist', 'assets');
const from = '/assets/node_modules/';
const to = '/assets/knihovny/';
const js = join('dist', '_expo', 'static', 'js', 'web');
if (!existsSync(join(assets, 'node_modules'))) throw new Error('assets.mjs: dist/assets/node_modules neexistuje, úprava už možná není potřeba');
renameSync(join(assets, 'node_modules'), join(assets, 'knihovny'));

/** Nahradí text ve všech souborech webu a vrátí ty, kde se něco změnilo. */
const replace = (a, b) =>
  readdirSync('dist', { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(js|css|html|json)$/.test(f))
    .map((f) => join('dist', f))
    .filter((p) => {
      const s = readFileSync(p, 'utf8');
      if (s.includes(a)) writeFileSync(p, s.replaceAll(a, b));
      return s.includes(a);
    });

const changed = replace(from, to).length;
if (!changed) throw new Error('assets.mjs: v kódu nejsou žádné odkazy na assets/node_modules');

// Nový název změní i soubory, které na skript odkazují, takže se jde dokola, dokud otisky nesedí.
const renamed = new Map();
const queue = readdirSync(js).filter((f) => readFileSync(join(js, f), 'utf8').includes(to));
while (queue.length) {
  const old = queue.shift();
  if (renamed.has(old)) throw new Error(`assets.mjs: skripty na sebe odkazují v kruhu (${old})`);
  const hash = createHash('md5').update(readFileSync(join(js, old))).digest('hex');
  const name = old.replace(/-[0-9a-f]{32}\.js$/, `-${hash}.js`);
  if (name === old) throw new Error(`assets.mjs: ${old} nemá v názvu otisk`);
  renamed.set(old, name);
  renameSync(join(js, old), join(js, name));
  for (const p of replace(old, name)) if (dirname(p) === js && basename(p) !== name) queue.push(basename(p));
}

const left = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => f.split(/[\\/]/).includes('node_modules'));
if (left.length) throw new Error(`assets.mjs: Cloudflare Pages nezveřejní ${left[0]}`);
console.log(`assets: písma a ikony v assets/knihovny, upraveno souborů: ${changed}, nový název: ${[...renamed.values()].join(', ')}`);
