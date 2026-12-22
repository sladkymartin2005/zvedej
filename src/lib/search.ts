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
