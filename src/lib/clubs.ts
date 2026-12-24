import { CLUBS } from '../data/clubs';

const byId = new Map(CLUBS.map((c) => [c.id, c]));

export function getClub(id: number | null | undefined) {
  return id ? (byId.get(id) ?? null) : null;
}

export function clubName(id: number | null | undefined) {
  return getClub(id)?.name ?? null;
}

/** právní formy, předložky a slova, která má v názvu kdekterý klub – v iniciálách by jen překážely */
const GENERIC = new Set(
  'tj sk skv ask ks psk cssk tak klub club spolek vzpírání weightlifting při nad pod na ve'.split(' '),
);

/** Dvě písmena místo loga klubu: „TJ Slavoj Plzeň“ → SP, „Vzpírání Olomouc“ → OL. */
export function clubInitials(name: string) {
  const words = name
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^\p{L}\s]/gu, '')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  const own = words.filter((w) => !GENERIC.has(w.toLowerCase()));
  const letters = own.length > 1 ? own[0][0] + own[1][0] : (own[0] ?? words[0] ?? '').slice(0, 2);
  return letters.toUpperCase() || '?';
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function searchClubs(q: string) {
  const nq = norm(q.trim());
  if (!nq) return CLUBS;
  return CLUBS.filter((c) => norm(`${c.name} ${c.city}`).includes(nq));
}
