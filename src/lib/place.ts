/** Slova v názvu klubu, která nejsou město: „TJ Slavoj Plzeň“ → „Plzeň“. */
const CLUB_WORDS =
  /^(z\.\s?s\.|sokol|slavoj|baník|start|tatra|lokomotiva|hellas|bonatrans|spolek|vzpírání|barbell|weightlifting|club|klub)$/iu;
const isClub = (s: string) => /^(TJ|SK\p{Lu}*|ASK|TAK)\s|spolek|vzpírání|club|klub/iu.test(s);

const head = (place: string) => place.split(' - ')[0].trim();

/** Město z adresy „Klub - ulice PSČ Město“ (na kartě stačí místo, ne celá adresa). */
export function shortPlace(place: string | null | undefined) {
  if (!place) return null;
  const m = place.match(/\d{3}\s?\d{2}\s+(.+)$/) ?? place.match(/(\p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)?)\s+\d{3}\s?\d{2}$/u);
  if (m) return m[1].trim();
  const first = head(place);
  const words = first.split(/\s+/);
  if (isClub(first)) {
    // samá velká písmena jsou zkratky (TJ, VTŽ)
    const city = words.filter((w) => w !== w.toUpperCase() && !CLUB_WORDS.test(w)).join(' ');
    return city || first;
  }
  // „Fakulta sportovních studií MU Brno“ → „Brno“ (město bývá na konci dlouhého názvu)
  const last = words[words.length - 1];
  return words.length > 3 && /^\p{Lu}\p{Ll}+$/u.test(last) ? last : first;
}

/** Pořádající klub z adresy „Klub - ulice PSČ Město“; když v ní klub není (závody v cizině), nic. */
export function organizer(place: string | null | undefined) {
  const first = place ? head(place) : '';
  return isClub(first) ? first : null;
}
