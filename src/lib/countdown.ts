import { parseISODate, toISODate, addDays } from './date';
import { shortPlace } from './place';
import type { FeedItem, GoingMeet } from './types';

/** jak dlouho po závodu si označení pamatovat */
const KEEP_DAYS = 60;

const fromEvent = (e: FeedItem) => ({
  id: e.id,
  title: e.title,
  date: (e.date ?? '').slice(0, 10),
  endDate: e.endDate?.slice(0, 10) ?? null,
  place: shortPlace(e.place),
});

export const isGoing = (list: GoingMeet[] | undefined, id: string) => !!list?.some((m) => m.id === id && m.going);

/** Zapne u závodu odpočet, nebo označení zruší. Zrušené zůstává s going: false, aby se nevrátilo z jiného zařízení. */
export function markGoing(list: GoingMeet[] | undefined, event: FeedItem, going: boolean, now = new Date()): GoingMeet[] {
  const from = toISODate(addDays(now, -KEEP_DAYS));
  const rest = (list ?? []).filter((m) => m.id !== event.id && m.date >= from);
  return [...rest, { ...fromEvent(event), going, updatedAt: now.toISOString() }];
}

/** Svaz závod přesunul nebo přejmenoval: opraví uložené údaje. Bez změny vrací stejný seznam. */
export function refreshGoing(list: GoingMeet[] | undefined, events: FeedItem[], now = new Date()): GoingMeet[] | undefined {
  let changed = false;
  const next = list?.map((m) => {
    const e = m.going ? events.find((x) => x.id === m.id && x.date) : undefined;
    if (!e) return m;
    const fresh = fromEvent(e);
    if (fresh.title === m.title && fresh.date === m.date && fresh.endDate === m.endDate && fresh.place === m.place) return m;
    changed = true;
    return { ...m, ...fresh, updatedAt: now.toISOString() };
  });
  return changed ? next : list;
}

/** Nejbližší závod, na který člověk jede (i ten, který právě probíhá). */
export function nextGoing(list: GoingMeet[] | undefined, today: string): GoingMeet | null {
  return (
    (list ?? []).filter((m) => m.going && (m.endDate ?? m.date) >= today).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
  );
}

/** Kolik dní zbývá; 0 = dnes nebo už probíhá. Zaokrouhlení srovná dny, kdy se mění čas. */
export function daysTo(date: string, today: string) {
  return Math.max(0, Math.round((parseISODate(date).getTime() - parseISODate(today).getTime()) / 86400000));
}
