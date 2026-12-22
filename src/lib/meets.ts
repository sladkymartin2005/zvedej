import type { Meet, Profile, PrOrigin } from './types';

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
