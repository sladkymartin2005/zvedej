const ROMAN: Record<string, string> = { ii: '2', iii: '3', iv: '4' };

/** Slova bez diakritiky v jednotném tvaru: „II. ligy“, „2. liga“ i „2ligu“ jsou totéž. */
function meetWords(s: string): string[] {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w, i, all) => {
      // samotné „i“ je i spojka, číslo ligy je jen před slovem liga
      const n = w === 'i' && /^lig|^lize$/.test(all[i + 1] ?? '') ? '1' : ROMAN[w];
      return n ?? w.replace(/^(\d*)(extra)?(?:lig(?:a|y|u|e|ou)|lize)$/, '$1$2liga');
    });
}

/** Číslo patří ke slovu za sebou („3 kolo“), samotné písmeno ke slovu před sebou („sk A“). */
function phrases(query: string): string[] {
  const out: string[] = [];
  let open = false;
  for (const w of meetWords(query)) {
    if ((open && !/^\d/.test(w)) || (out.length && /^\p{L}$/u.test(w))) out[out.length - 1] += w;
    else out.push(w);
    open = /^\d+$/.test(w);
  }
  return out;
}

/**
 * Hledání závodu bez ohledu na diakritiku, mezery, tečky, pořadí slov a zápis čísla ligy:
 * „3.kolo“ i „3kolo“ najde „3. kolo“, ale ne „13. kolo“; „3. kolo 2. ligy mužů“ najde „3. kolo II. liga mužů“.
 */
export function matchesSearch(text: string, query: string) {
  // dvě čísla za sebou se nesmí slít do jednoho
  const t = meetWords(text).join('\n').replace(/(\d)\n(?=\d)/g, '$1 ').replace(/\n/g, '');
  return phrases(query).every((q) => {
    for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + 1)) {
      if (!(/^\d/.test(q) && /\d/.test(t[i - 1] ?? ''))) return true;
    }
    return false;
  });
}

/**
 * Slova pro hledání v profiles.search_text (malá písmena bez diakritiky), na pořadí jména a příjmení nezáleží.
 * Vynechá znaky, které mají ve vzoru LIKE zvláštní význam.
 */
export function searchWords(q: string): string[] {
  return q
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f%_*\\]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6);
}
