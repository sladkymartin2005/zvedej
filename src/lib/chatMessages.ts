import type { Message } from './types';

/** dočasné id zprávy, která ještě nedorazila na server */
export const PENDING = 'pending-';

/** localKey: klíč řádku, který zprávě zůstane i po potvrzení serverem (řádek se nepřekreslí a chat neposkočí) */
export type ChatMessage = Message & { localKey?: string };

export const isPending = (m: ChatMessage) => m.id.startsWith(PENDING);

const minute = (m: Message) => Math.floor(Date.parse(m.createdAt) / 60_000);

/** Čas se píše jen pod poslední zprávu z téže minuty (`next` = zpráva hned po ní). */
export const showsTime = (m: Message, next?: Message) => !next || minute(m) !== minute(next);

/** potvrzené zprávy podle času serveru, čekající vždy na konci */
const sorted = (list: ChatMessage[]) =>
  [...list].sort((a, b) => Number(isPending(a)) - Number(isPending(b)) || Date.parse(a.createdAt) - Date.parse(b.createdAt));

/**
 * Spojí zobrazené zprávy s čerstvým seznamem ze serveru. Seznam mohl vzniknout těsně před tím,
 * než dorazila poslední zpráva, proto se novější a čekající zprávy neztratí.
 */
export function mergeMessages(prev: ChatMessage[], list: Message[]): ChatMessage[] {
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
  const last = list.length ? Date.parse(list[list.length - 1].createdAt) : -Infinity;
  const newer = prev.filter((m) => !isPending(m) && !ids.has(m.id) && Date.parse(m.createdAt) > last);
  const out = sorted([...next, ...newer, ...waiting]);
  // beze změny vrátí původní pole, aby se seznam zbytečně nepřekresloval
  const same = out.length === prev.length && out.every((m, i) => m.id === prev[i].id && m.readAt === prev[i].readAt);
  return same ? prev : out;
}

/** Server potvrdil odeslanou zprávu: nahradí dočasnou na stejném řádku. */
export function confirmMessage(prev: ChatMessage[], tempId: string, m: Message): ChatMessage[] {
  if (prev.some((x) => x.id === m.id)) return prev.filter((x) => x.id !== tempId);
  return sorted([...prev.filter((x) => x.id !== tempId), { ...m, localKey: tempId }]);
}
