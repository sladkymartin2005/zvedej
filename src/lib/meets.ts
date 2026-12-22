import type { Gender, Meet } from './types';
import { PLATES_KG, platesPerSide } from './units';

export type MeetLift = 'snatch' | 'cleanJerk' | 'total';
export const MEET_LIFTS: MeetLift[] = ['snatch', 'cleanJerk', 'total'];

/** Dvojboj = trh + nadhoz. Bez platného pokusu v jedné disciplíně dvojboj není. */
export function meetTotal(m: Pick<Meet, 'snatch' | 'cleanJerk'>): number | null {
  return m.snatch && m.cleanJerk ? m.snatch + m.cleanJerk : null;
}

export function meetValue(m: Meet, lift: MeetLift): number | null {
  return lift === 'total' ? meetTotal(m) : m[lift];
}

/** Od nejnovějšího; závody ze stejného dne podle poslední úpravy. */
export function sortMeets(meets: Meet[]): Meet[] {
  return [...meets].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
}

/** Nejlepší výkony ze všech závodů (dvojboj z jednoho závodu, ne součet rekordů). */
export function bestLifts(meets: Meet[]): Record<MeetLift, number | null> {
  const best = (l: MeetLift) => meets.reduce<number | null>((b, m) => Math.max(b ?? 0, meetValue(m, l) ?? 0) || null, null);
  return { snatch: best('snatch'), cleanJerk: best('cleanJerk'), total: best('total') };
}

/** Které výkony byly v době závodu osobním rekordem. První výkon v disciplíně se nepočítá – není s čím srovnat. */
export function meetRecords(meets: Meet[]): Map<string, MeetLift[]> {
  const out = new Map<string, MeetLift[]>();
  const best: Partial<Record<MeetLift, number>> = {};
  for (const m of sortMeets(meets).reverse()) {
    const hits: MeetLift[] = [];
    for (const l of MEET_LIFTS) {
      const v = meetValue(m, l);
      if (!v) continue;
      const prev = best[l];
      if (prev !== undefined && v > prev) hits.push(l);
      if (prev === undefined || v > prev) best[l] = v;
    }
    out.set(m.id, hits);
  }
  return out;
}

/** Skupiny po letech, nejnovější rok první. */
export function meetsByYear(meets: Meet[]): { title: string; data: Meet[] }[] {
  const out: { title: string; data: Meet[] }[] = [];
  for (const m of sortMeets(meets)) {
    const year = m.date.slice(0, 4);
    const last = out[out.length - 1];
    if (last?.title === year) last.data.push(m);
    else out.push({ title: year, data: [m] });
  }
  return out;
}

/** Závod s nejvyšším dvojbojem; při shodě ten dřívější (tam výkon padl poprvé). */
export function bestMeet(meets: Meet[]): Meet | null {
  let best: Meet | null = null;
  for (const m of sortMeets(meets).reverse()) if ((meetTotal(m) ?? 0) > (best ? (meetTotal(best) ?? 0) : 0)) best = m;
  return best;
}

/** Kotouče na jedné straně osy podle pravidel: osa 20 kg (ženy 15 kg) a od 25 kg i uzávěry 2 × 2,5 kg. */
export function meetPlates(kg: number, gender: Gender | null): { plates: number[]; collar: boolean } {
  const bar = gender === 'F' ? 15 : 20;
  const collar = kg >= bar + 5;
  return { plates: platesPerSide(kg, bar, collar ? 5 : 0, PLATES_KG).plates, collar };
}
