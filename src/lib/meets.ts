import { sinclairTotal } from './categories';
import type { Gender, Meet, Profile, PrOrigin } from './types';
import { formatNumber, formatWeight, type Unit } from './units';

export type MeetLift = 'snatch' | 'cleanJerk' | 'total';
/** Výkony a body Sinclairu, křivky grafu. */
export type MeetMetric = MeetLift | 'sinclair';
export const MEET_LIFTS: MeetLift[] = ['snatch', 'cleanJerk', 'total'];
export const MEET_METRICS: MeetMetric[] = [...MEET_LIFTS, 'sinclair'];
export const LIFT_LABEL = { snatch: 'pr.snatch', cleanJerk: 'pr.cj', total: 'pr.total', sinclair: 'pr.sinclair' } as const;

/** Dvojboj = trh + nadhoz. Bez platného pokusu v jedné disciplíně dvojboj není. */
export function meetTotal(m: Pick<Meet, 'snatch' | 'cleanJerk'>): number | null {
  return m.snatch && m.cleanJerk ? m.snatch + m.cleanJerk : null;
}

/** Sinclair podle hmotnosti v den závodu. Bez hmotnosti, pohlaví nebo dvojboje spočítat nejde. */
export function meetSinclair(m: Pick<Meet, 'snatch' | 'cleanJerk' | 'bodyweight'>, gender: Gender | null): number | null {
  const total = meetTotal(m);
  return total && gender && m.bodyweight ? sinclairTotal(gender, m.bodyweight, total) : null;
}

export function meetValue(m: Meet, metric: MeetMetric, gender: Gender | null): number | null {
  if (metric === 'sinclair') return meetSinclair(m, gender);
  return metric === 'total' ? meetTotal(m) : m[metric];
}

/** Sinclair má vždy jedno desetinné místo (308,0), aby čísla ve sloupci lícovala. */
export function formatMetric(v: number | null, metric: MeetMetric, unit: Unit, opts?: { suffix?: boolean }) {
  if (!v) return '–';
  return metric === 'sinclair'
    ? formatNumber(v, 1).replace(/^\d+$/, `$&${formatNumber(0.5, 1)[1]}0`)
    : formatWeight(v, unit, opts);
}

export function metricText(m: Meet, metric: MeetMetric, gender: Gender | null, unit: Unit) {
  return formatMetric(meetValue(m, metric, gender), metric, unit);
}

/** Od nejnovějšího; závody ze stejného dne podle poslední úpravy. */
export function sortMeets(meets: Meet[]): Meet[] {
  return [...meets].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
}

type Lifts = Record<MeetLift, number | null>;

/** Maxima z kteréhokoli závodu. Dvojboj je jejich součet, i když padla na různých závodech. */
export function bestLifts(meets: Meet[]): Lifts {
  const best = (l: 'snatch' | 'cleanJerk') => meets.reduce((b, m) => Math.max(b, m[l] ?? 0), 0) || null;
  const max = { snatch: best('snatch'), cleanJerk: best('cleanJerk') };
  return { ...max, total: meetTotal(max) };
}

/** Závod s nejlepším dvojbojem („slepené“ výsledky z jednoho závodu). Při shodě platí ten dřívější. */
export function bestMeet(meets: Meet[]): Meet | null {
  return sortMeets(meets)
    .reverse()
    .reduce<Meet | null>((b, m) => ((meetTotal(m) ?? 0) > (b ? meetTotal(b)! : 0) ? m : b), null);
}

/** Závody, kde padl nejlepší trh a nejlepší nadhoz daného roku. Při shodě platí ten dřívější, vždy je jen jeden. */
export function yearBests(meets: Meet[]): Record<'snatch' | 'cleanJerk', string | null> {
  const top = (l: 'snatch' | 'cleanJerk') => {
    let best: Meet | null = null;
    for (const m of sortMeets(meets).reverse()) if ((m[l] ?? 0) > (best?.[l] ?? 0)) best = m;
    return best?.id ?? null;
  };
  return { snatch: top('snatch'), cleanJerk: top('cleanJerk') };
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

/** Nejvyšší výkony, které profil přijme (stejné meze hlídá databáze). */
export const MAX_KG = { snatch: 300, cleanJerk: 350 } as const;

/**
 * Osobáky v profilu podle závodů: platí vyšší z hodnoty zadané ručně a nejlepšího výkonu ze závodů.
 * `origin` si pamatuje, co v profilu bylo předtím, aby se po opravě překlepu nebo smazání závodu vrátila správná hodnota.
 */
export function profilePrs(profile: Pick<Profile, 'prSnatch' | 'prCleanJerk'>, meets: Meet[], origin: PrOrigin = {}) {
  const patch: Partial<Pick<Profile, 'prSnatch' | 'prCleanJerk'>> = {};
  const next: PrOrigin = { ...origin };
  for (const [lift, field] of [
    ['snatch', 'prSnatch'],
    ['cleanJerk', 'prCleanJerk'],
  ] as const) {
    const now = profile[field] ?? 0;
    const was = origin[lift];
    // jiná hodnota, než jakou jsme zapsali = uživatel ji mezitím upravil sám
    const own = was && was.shown === now ? was.own : now;
    // databáze ukládá na desetiny kila
    const kgs = meets.map((m) => Math.round((m[lift] ?? 0) * 10) / 10).filter((kg) => kg <= MAX_KG[lift]);
    const shown = Math.max(own, ...kgs);
    if (shown === now) continue;
    patch[field] = shown || null;
    next[lift] = { own, shown };
  }
  return { patch, origin: next };
}
