// Seznam použitých knihoven a písem s texty jejich licencí (MIT, BSD, OFL… je chtějí uvést u šířené aplikace).
// Použití: node scripts/licences.mjs dist/licence.txt   (volá ho build:web)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] ?? 'dist/licence.txt';
const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'));

/** text licence → knihovny, které ho mají (stejný text se vypíše jednou) */
const groups = new Map();
for (const [dir, info] of Object.entries(packages)) {
  if (!dir.startsWith('node_modules/') || info.dev || !existsSync(dir)) continue;
  const name = dir.slice(dir.lastIndexOf('node_modules/') + 'node_modules/'.length);
  const texts = readdirSync(dir)
    .filter((f) => /^(licen[cs]e|copying|notice)/i.test(f))
    .map((f) => {
      try {
        return readFileSync(join(dir, f), 'utf8').replace(/\r/g, '').trim();
      } catch {
        return ''; // složka místo souboru
      }
    })
    .filter(Boolean);
  const label = `${name} ${info.version} (${info.license ?? 'licence v textu'})`;
  const text = texts.join('\n\n') || `Licence ${info.license ?? 'neuvedena'}; text je u zdroje knihovny.`;
  groups.set(text, [...(groups.get(text) ?? []), label]);
}

const parts = [...groups].map(([text, names]) => [[...new Set(names)].sort(), text]).sort((a, b) => a[0][0].localeCompare(b[0][0]));
writeFileSync(
  out,
  ['Zvedej! – použité knihovny a písma / open-source licences', ...parts.map(([names, text]) => `\n${names.join('\n')}\n\n${text}`)].join(
    '\n\n----------------------------------------\n',
  ) + '\n',
);
console.log(`licence: ${parts.reduce((n, [names]) => n + names.length, 0)} balíčků → ${out}`);
