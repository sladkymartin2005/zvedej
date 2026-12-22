/** Město z adresy „Klub - ulice PSČ Město“ (na kartě stačí místo, ne celá adresa). */
export function shortPlace(place: string | null | undefined) {
  if (!place) return null;
  const m = place.match(/\d{3}\s?\d{2}\s+(.+)$/);
  if (m) return m[1].trim();
  const head = place.split(' - ')[0].trim();
  // „Fakulta sportovních studií MU Brno“ → „Brno“ (město bývá na konci dlouhého názvu)
  const words = head.split(/\s+/);
  const last = words[words.length - 1];
  return words.length > 3 && /^\p{Lu}\p{Ll}+$/u.test(last) ? last : head;
}
