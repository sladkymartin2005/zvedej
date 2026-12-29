import type { EventCategory, FeedItem, ResultItem } from './types';

/**
 * Jednoduchý parser RSS feedů webu vzpirani.cz (kalendar?action=atom, aktuality?action=atom).
 * Funguje bez DOMParseru, takže běží v React Native, na webu i v Deno edge funkci.
 */

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(s: string) {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function tag(xml: string, name: string) {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i');
  const m = xml.match(re);
  if (!m) return null;
  let v = m[1].trim();
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdata) v = cdata[1];
  else v = decodeEntities(v);
  return v;
}

export function stripHtml(html: string) {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\r/g, ''),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

/** "28. 11. 2026" -> "2026-11-28" */
function czDate(s: string | null) {
  if (!s) return null;
  const m = s.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function rfcDate(s: string | null) {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function cleanLink(link: string) {
  return link.replace(/\?utm_[^#]*$/, '');
}

function parseCategory(cat: string | null) {
  const out: Record<string, string> = {};
  if (!cat) return out;
  // "Místo= TJ Holešov, Rok=2026, TS=Ostatní soutěže" – místo může obsahovat čárky,
  // proto dělíme podle klíčů.
  const re = /(Místo|Rok|TS)\s*=\s*([\s\S]*?)(?=,\s*(?:Místo|Rok|TS)\s*=|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cat))) out[m[1]] = m[2].trim();
  return out;
}

function attachments(html: string | null) {
  if (!html) return [];
  const out: { title: string; url: string }[] = [];
  const re = /<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const url = decodeEntities(m[1]);
    if (url.includes('file.php') || /\.(pdf|docx?|xlsx?)$/i.test(url)) {
      out.push({ title: stripHtml(m[2]) || 'Soubor', url });
    }
  }
  return out;
}

function firstImage(html: string | null) {
  if (!html) return null;
  const m = html.match(/<img\s[^>]*src="([^"]+)"/i);
  if (!m) return null;
  const src = decodeEntities(m[1]);
  return src.startsWith('http') ? src : `https://www.vzpirani.cz${src.startsWith('/') ? '' : '/'}${src}`;
}

function items(xml: string) {
  return xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
}

/** Určí kategorii závodu: MČR / liga / ostatní. */
export function categorize(title: string, tag?: string | null): EventCategory {
  const t = title.toLowerCase();
  if (/mistrovství čr|mistrovstvi cr|amčr|\bmčr\b/.test(t) || tag === 'MČR') return 'mcr';
  if (/liga|ligy|extralig/.test(t) || tag === 'Liga') return 'liga';
  return 'other';
}

/** Interní akce svazu, které do kalendáře závodů nepatří (přání majitele). */
export function isHiddenEvent(title: string) {
  return /oponentur/i.test(title);
}

/** Akce v kalendáři, na kterých se nesoutěží – nenabízejí se při zápisu vlastního závodu. */
export function isNonCompetition(title: string) {
  return isHiddenEvent(title) || /velikonoce|vánoce|valná hromada|\bVH\b|webinář|seminář|školení|soustředění/i.test(title);
}

/** Archiv kalendáře (HTML stránka kalendar?action=archives) – proběhlé závody. */
export function parseArchiveHtml(html: string): FeedItem[] {
  const blocks =
    html.match(
      /<div class="article" data-article-id="\d+" data-article-tags="[^"]*">[\s\S]*?<hr class="cleaner">\s*<div class="leftFooter">/g,
    ) ?? [];
  const out: FeedItem[] = [];
  for (const b of blocks) {
    const tags = b.match(/data-article-tags="([^"]*)"/)?.[1] ?? '';
    const cat = parseCategory(decodeEntities(tags));
    const a = b.match(/<h2><a href="([^"]+)">([\s\S]*?)<\/a><\/h2>/);
    if (!a) continue;
    const dates = [...b.matchAll(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/g)]
      .slice(0, 2)
      .map((m) => `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
    const dateBlock = b.match(/Datum konání:([\s\S]*?)<\/span>\s*<\/span>|Datum konání:([\s\S]*?)<\/span>/);
    const found = dateBlock
      ? [...dateBlock[0].matchAll(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/g)].map(
          (m) => `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`,
        )
      : dates;
    const title = stripHtml(a[2]);
    const link = `${BASE}${a[1]}`;
    out.push({
      id: link,
      title,
      link,
      date: found[0] ?? null,
      endDate: found[1] ?? null,
      place: cat['Místo'] ?? null,
      kind: cat['TS'] ?? null,
      category: categorize(title, cat['TS']),
      excerpt: null,
      image: null,
      attachments: [],
    });
  }
  return out;
}

const BASE = 'https://www.vzpirani.cz';

/** Feed výsledků soutěží (rok-2026?action=atom). */
export function parseResults(xml: string): ResultItem[] {
  return items(xml).map((it) => {
    const link = decodeEntities(tag(it, 'link') ?? '')
      .replace(/[?&]utm_[^&]*/g, '')
      .replace(/&&/g, '&');
    return {
      id: link,
      title: stripHtml(tag(it, 'title') ?? ''),
      link: link.replace(/\?&/, '?'),
      updated: rfcDate(tag(it, 'pubDate')),
    };
  });
}

const resultYear = (r: ResultItem) => Number(/\/rok-(\d{4})/.exec(r.link)?.[1]);

/** Svaz má výsledky pro každý rok zvlášť. Loňské zůstanou pod letošními, ať v lednu není seznam prázdný. */
export function withLastSeason(live: ResultItem[], saved: ResultItem[], year: number) {
  return [...live, ...saved.filter((r) => resultYear(r) === year - 1 && !live.some((l) => l.id === r.id))];
}

/** Soutěže se jmenují každý rok stejně, loňská má proto v názvu rok. */
export function resultTitle(item: ResultItem, year: number) {
  const y = resultYear(item);
  return !y || y === year || item.title.includes(String(y)) ? item.title : `${item.title} ${y}`;
}

export type ResultGroup = 'mcr' | 'men' | 'women' | 'youth' | 'other';

/** Výsledky do skupin na stránce Výsledky. Poháry, velké ceny a společné soutěže mužů a žen jsou v „Další závody“. */
export function groupResults(list: ResultItem[]): { key: ResultGroup; items: ResultItem[] }[] {
  const groupOf = (title: string): ResultGroup => {
    const t = title.toLowerCase();
    if (categorize(title) === 'mcr') return 'mcr';
    if (/junior|žák|žac|dorost|mládež|masters/.test(t)) return 'youth';
    const men = /muž/.test(t);
    const women = /žen/.test(t);
    return men === women ? 'other' : men ? 'men' : 'women';
  };
  return (['mcr', 'men', 'women', 'youth', 'other'] as const)
    .map((key) => ({ key, items: list.filter((r) => groupOf(r.title) === key) }))
    .filter((g) => g.items.length);
}

export function parseCalendar(xml: string): FeedItem[] {
  return items(xml).map((it) => {
    const content = tag(it, 'content:encoded') ?? tag(it, 'description');
    const cat = parseCategory(tag(it, 'category'));
    const link = cleanLink(tag(it, 'link') ?? '');
    return {
      id: tag(it, 'guid') ?? link,
      title: stripHtml(tag(it, 'title') ?? ''),
      link,
      date: czDate(tag(it, 'dueDate')),
      endDate: czDate(tag(it, 'endDate')),
      place: cat['Místo'] ?? null,
      kind: cat['TS'] ?? null,
      category: categorize(stripHtml(tag(it, 'title') ?? ''), cat['TS']),
      excerpt: null,
      image: null,
      attachments: attachments(content),
    };
  });
}

export function parseNews(xml: string): FeedItem[] {
  return items(xml).map((it) => {
    const content = tag(it, 'content:encoded');
    const desc = tag(it, 'description');
    const link = cleanLink(tag(it, 'link') ?? '');
    const text = stripHtml(content ?? desc ?? '');
    return {
      id: tag(it, 'guid') ?? link,
      title: stripHtml(tag(it, 'title') ?? ''),
      link,
      date: rfcDate(tag(it, 'pubDate')),
      excerpt: text.length > 260 ? text.slice(0, 257).trimEnd() + '…' : text,
      image: firstImage(content),
      attachments: attachments(content),
    };
  });
}
