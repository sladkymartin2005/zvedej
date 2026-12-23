const squash = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^\p{L}\p{N}]/gu, '');

/** Hledání bez ohledu na diakritiku, mezery a tečky: „3.kolo“ i „3kolo“ najde „3. kolo“, ale ne „13. kolo“. */
export function matchesSearch(text: string, query: string) {
  const t = squash(text);
  const q = squash(query);
  for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + 1)) {
    if (!(/^\d/.test(q) && /\d/.test(t[i - 1] ?? ''))) return true;
  }
  return false;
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
