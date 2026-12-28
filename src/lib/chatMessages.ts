import { toISODate } from './date';
import type { Message } from './types';

/** dočasné id zprávy, která ještě nedorazila na server */
export const PENDING = 'pending-';

/** kolik posledních zpráv se načítá najednou, starší se dotahují po stejných dávkách */
export const MESSAGES_PAGE = 300;

/**
 * localKey: klíč řádku, který zprávě zůstane i po potvrzení serverem (řádek se nepřekreslí a chat neposkočí)
 * confirmedAt: kdy server potvrdil přijetí (hodiny telefonu)
 */
export type ChatMessage = Message & { localKey?: string; confirmedAt?: number };

export const isPending = (m: ChatMessage) => m.id.startsWith(PENDING);

const minute = (m: Message) => Math.floor(Date.parse(m.createdAt) / 60_000);

/** Čas se píše jen pod poslední zprávu z téže minuty (`next` = zpráva hned po ní). */
export const showsTime = (m: Message, next?: Message) => !next || minute(m) !== minute(next);

/** První zpráva dne (`prev` = zpráva těsně před ní): nad ní se píše, který den to byl. */
export const startsDay = (m: Message, prev?: Message) =>
  !prev || toISODate(new Date(m.createdAt)) !== toISODate(new Date(prev.createdAt));

/** potvrzené zprávy podle času serveru, čekající vždy na konci */
const sorted = (list: ChatMessage[]) =>
  [...list].sort((a, b) => Number(isPending(a)) - Number(isPending(b)) || Date.parse(a.createdAt) - Date.parse(b.createdAt));

/**
 * Spojí zobrazené zprávy s čerstvým seznamem ze serveru. Seznam mohl vzniknout těsně před tím,
 * než dorazila moje poslední zpráva, proto se potvrzené po dotazu (`askedAt`) a čekající zprávy neztratí.
 * Co v seznamu chybí jinak, to autor smazal. `more` = seznam není celá konverzace, dohledané starší zprávy zůstanou.
 */
export function mergeMessages(
  prev: ChatMessage[],
  list: Message[],
  { askedAt, more }: { askedAt: number; more?: boolean },
): ChatMessage[] {
  const known = new Map(prev.map((m) => [m.id, m]));
  const waiting = prev.filter(isPending);
  const next: ChatMessage[] = list.map((m) => {
    const old = known.get(m.id);
    if (old) return old.localKey ? { ...m, localKey: old.localKey } : m;
    // čekající zpráva už na serveru je, jen ještě nepřišlo potvrzení
    const i = waiting.findIndex((w) => w.senderId === m.senderId && w.body === m.body);
    return i < 0 ? m : { ...m, localKey: waiting.splice(i, 1)[0].id };
  });
  const ids = new Set(list.map((m) => m.id));
  const first = more && list.length ? Date.parse(list[0].createdAt) : -Infinity;
  const kept = prev.filter(
    (m) => !isPending(m) && !ids.has(m.id) && ((m.confirmedAt ?? 0) >= askedAt || Date.parse(m.createdAt) < first),
  );
  const out = sorted([...next, ...kept, ...waiting]);
  // beze změny vrátí původní pole, aby se seznam zbytečně nepřekresloval
  const same = out.length === prev.length && out.every((m, i) => m.id === prev[i].id && m.readAt === prev[i].readAt);
  return same ? prev : out;
}

/** Server potvrdil odeslanou zprávu: nahradí dočasnou na stejném řádku. */
export function confirmMessage(prev: ChatMessage[], tempId: string, m: Message): ChatMessage[] {
  if (prev.some((x) => x.id === m.id)) return prev.filter((x) => x.id !== tempId);
  return sorted([...prev.filter((x) => x.id !== tempId), { ...m, localKey: tempId, confirmedAt: Date.now() }]);
}

/** Dohledané starší zprávy se přidají k zobrazeným. */
export function withOlder(prev: ChatMessage[], older: Message[]): ChatMessage[] {
  const ids = new Set(prev.map((m) => m.id));
  return sorted([...older.filter((m) => !ids.has(m.id)), ...prev]);
}
