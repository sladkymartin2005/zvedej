// Po `expo export`: samostatné soubory pro stránky, které jdou otevřít bez přihlášení (vlastní titulek, popis a adresa),
// stránka 404, mapa webu a robots.txt. Adresu webu bere z EXPO_PUBLIC_WEB_URL, bez ní z <link rel="canonical">
// v public/index.html. Šablona počítá s adresou /zvedej/, pro jiný web se tu přepíše.
//
// Dokud web běží na zkušební adrese *.github.io, vyhledávače ho nemají ukazovat (cizí lidé se zatím nezaregistrují).
// Na vlastní doméně se to samo zapne, nic dalšího se nepřepíná.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
const template = readFileSync(join(dist, 'index.html'), 'utf8');
const canonical = template.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
if (!canonical) throw new Error('public/index.html: chybí <link rel="canonical">');
const base = process.env.EXPO_PUBLIC_WEB_URL || canonical;
const root = new URL(base).pathname;
if (!root.endsWith('/')) throw new Error(`EXPO_PUBLIC_WEB_URL má končit lomítkem: ${base}`);
const html = template.replaceAll(canonical, base).replaceAll(`="${new URL(canonical).pathname}`, `="${root}`);
// zamčený web (CLOSED v src/lib/config.ts) do vyhledávačů taky nepatří
const isPublic = !new URL(base).hostname.endsWith('.github.io') && process.env.EXPO_PUBLIC_CLOSED !== '1';

const home = {
  title: 'Zvedej – tréninkový deník pro vzpěrače',
  text: 'Tréninkový deník a plány pro vzpěrače: zápis tréninků, maxima, časovač pauzy a závody.',
};
const pages = {
  'legal/privacy/': {
    title: 'Ochrana osobních údajů | Zvedej',
    text: 'Jaké údaje aplikace Zvedej ukládá, k čemu je používá, komu je předává a jak je smazat.',
  },
  'legal/terms/': { title: 'Podmínky použití | Zvedej', text: 'Pravidla používání aplikace Zvedej, věková hranice a práva uživatelů.' },
  'legal/rules/': { title: 'Pravidla komunity | Zvedej', text: 'Co do aplikace Zvedej patří, co ne a co se stane při porušení pravidel.' },
  'legal/deletion/': { title: 'Smazání účtu a dat | Zvedej', text: 'Jak v aplikaci Zvedej smazat účet i všechna data a co se smaže.' },
  'legal/contact/': { title: 'Provozovatel a kontakt | Zvedej', text: 'Kdo aplikaci Zvedej provozuje a jak se na něj obrátit.' },
  'report-content/': { title: 'Nahlásit obsah | Zvedej', text: 'Formulář pro nahlášení nezákonného obsahu v aplikaci Zvedej, funguje i bez účtu.' },
};

/** Nahradí právě jedno místo, jinak sestavení spadne (změnila se šablona). */
const put = (s, re, value) => {
  if (s.match(new RegExp(re, 'g'))?.length !== 1) throw new Error(`public/index.html: ${re} má být právě jednou`);
  return s.replace(re, (_, before, after) => before + value + after);
};
const render = ({ title, text }, url, index) => {
  let s = put(html, /(<title>)[^<]*(<\/title>)/, title);
  s = put(s, /(<meta name="description" content=")[^"]*(")/, text);
  s = put(s, /(<link rel="canonical" href=")[^"]*(")/, url);
  s = put(s, /(<meta property="og:url" content=")[^"]*(")/, url);
  if (url !== base) {
    s = put(s, /(<meta property="og:title" content=")[^"]*(")/, title);
    s = put(s, /(<meta property="og:description" content=")[^"]*(")/, text);
  }
  return index ? s : put(s, /(<meta charset="utf-8" \/>)()/, '\n    <meta name="robots" content="noindex" />');
};

writeFileSync(join(dist, 'index.html'), render(home, base, isPublic));
writeFileSync(join(dist, '404.html'), render(home, base, false));
for (const [path, page] of Object.entries(pages)) {
  mkdirSync(join(dist, path), { recursive: true });
  writeFileSync(join(dist, path, 'index.html'), render(page, base + path, isPublic));
}
const urls = ['', ...Object.keys(pages)].map((p) => `  <url><loc>${base}${p}</loc></url>\n`).join('');
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}</urlset>\n`,
);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`);
console.log(`seo: ${Object.keys(pages).length + 1} stránek, vyhledávače ${isPublic ? 'povolené' : 'vypnuté (zkušební adresa nebo zamčený web)'}`);
