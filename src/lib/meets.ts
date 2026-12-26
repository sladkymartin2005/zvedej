import { sinclairTotal } from './categories';
import { categorize } from './rss';
import type { FeedItem, Gender, Meet, Profile, PrOrigin } from './types';
import { organizer, shortPlace } from './place';
import { formatFixed, formatNumber, formatSinclair, formatWeight, toDisplay, type Unit } from './units';

export type MeetLift = 'snatch' | 'cleanJerk' | 'total';
/** Výkony, body Sinclairu a tělesná hmotnost, křivky grafu. */
export type MeetMetric = MeetLift | 'sinclair' | 'weight';
export const MEET_LIFTS: MeetLift[] = ['snatch', 'cleanJerk', 'total'];
export const MEET_METRICS: MeetMetric[] = [...MEET_LIFTS, 'sinclair', 'weight'];
export const LIFT_LABEL = {
  snatch: 'pr.snatch',
  cleanJerk: 'pr.cj',
  total: 'pr.total',
  sinclair: 'pr.sinclair',
  weight: 'meet.weight',
} as const;

/** Dvojboj = trh + nadhoz. Bez platného pokusu v jedné disciplíně dvojboj není. */
export function meetTotal(m: Pick<Meet, 'snatch' | 'cleanJerk'>): number | null {
  return m.snatch && m.cleanJerk ? m.snatch + m.cleanJerk : null;
}

/** Sinclair podle hmotnosti v den závodu, za dvojboj nebo za jeden pokus. Bez hmotnosti, pohlaví nebo výkonu spočítat nejde. */
export function meetSinclair(
  m: Pick<Meet, 'snatch' | 'cleanJerk' | 'bodyweight'>,
  gender: Gender | null,
  lift: MeetLift = 'total',
): number | null {
  const kg = lift === 'total' ? meetTotal(m) : m[lift];
  return kg && gender && m.bodyweight ? sinclairTotal(gender, m.bodyweight, kg) : null;
}

/** Sinclairy všech tří výkonů jednoho závodu. */
export function meetPoints(m: Meet, gender: Gender | null): Lifts {
  return {
    snatch: meetSinclair(m, gender, 'snatch'),
    cleanJerk: meetSinclair(m, gender, 'cleanJerk'),
    total: meetSinclair(m, gender),
  };
}

export function meetValue(m: Meet, metric: MeetMetric, gender: Gender | null): number | null {
  if (metric === 'sinclair') return meetSinclair(m, gender);
  if (metric === 'weight') return m.bodyweight ?? null;
  return metric === 'total' ? meetTotal(m) : m[metric];
}

export function formatMetric(v: number | null, metric: MeetMetric, unit: Unit, opts?: { suffix?: boolean }) {
  if (!v) return '–';
  // hmotnost na setiny jako na vážení, výkony na celá kila
  if (metric === 'weight') return `${formatNumber(toDisplay(v, unit), 2)}${opts?.suffix === false ? '' : ` ${unit}`}`;
  return metric === 'sinclair' ? formatSinclair(v) : formatWeight(v, unit, opts);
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

/** U kterých závodů má graf při rozestupu `step` číslo, aby se nepřekrývala. Vybraný (`cur`) ho má vždy, jinak se počítá od nejnovějšího. */
export function chartLabels(count: number, step: number, cur: number, width = 50): boolean[] {
  const every = Math.max(1, Math.ceil(width / step));
  return Array.from({ length: count }, (_, i) => i === cur || ((count - 1 - i) % every === 0 && Math.abs(i - cur) >= every));
}

/** Číslo do grafu: bez jednotky, Sinclair a hmotnost jen na jedno desetinné místo, ať se v něm dá vyznat. */
export function chartValue(v: number, metric: MeetMetric, unit: Unit) {
  if (metric === 'sinclair') return formatFixed(v, 1);
  return metric === 'weight' ? formatFixed(toDisplay(v, unit), 1) : formatWeight(v, unit, { suffix: false });
}

/** Sinclairy k maximům roku: každý výkon podle hmotnosti ze závodu, kde padl, dvojboj je jejich součet. */
export function bestPoints(meets: Meet[], gender: Gender | null): Lifts {
  const ids = yearBests(meets);
  const points = (l: 'snatch' | 'cleanJerk') => {
    const m = meets.find((x) => x.id === ids[l]);
    return m ? meetSinclair(m, gender, l) : null;
  };
  const max = { snatch: points('snatch'), cleanJerk: points('cleanJerk') };
  return { ...max, total: meetTotal(max) };
}

/** Od kterého kola je první liga (extraliga) poslední – má tři kola. */
const LAST_ROUND = 3;

/**
 * Jestli se na závodě rozdávají medaile. V lize jen někde: II., III. a IV. liga (ta začíná v roce 2027) nikdy,
 * první liga (extraliga) v posledním kole, ostatní ligy (juniorů, žáků, masters…) jen ve finále.
 */
export function givesMedals(name: string): boolean {
  if (categorize(name) !== 'liga') return true;
  const s = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (/\b(ii|iii|iv|[234])\.? ?lig|\b(druh|treti|tret|ctvrt|stvrt)[a-z]* lig/.test(s)) return false;
  if (/\bfinal/.test(s)) return true;
  const first = /extralig|\b(i|1)\.? ?lig|\bprv[a-z]* lig/.test(s);
  return first && (Number(s.match(/\b(\d+)\. ?kol/)?.[1]) >= LAST_ROUND || /\bposledn[a-z]* kol/.test(s));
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

/** Závody vybrané z kalendáře dřív, než se ukládal pořádající klub: doplní ho. Kde pořadatele někdo smazal, zůstane prázdný. */
export function fillOrganizers(meets: Meet[], events: FeedItem[]): Meet[] {
  return meets.flatMap((m) => {
    if (m.organizer !== undefined) return [];
    const e = events.find((x) => x.title === m.name && x.date === m.date);
    const club = organizer(e?.place);
    if (!club) return [];
    // u některých adres se dřív jako místo uložil celý název klubu
    return [{ ...m, organizer: club, place: m.place === club ? (shortPlace(e?.place) ?? m.place) : m.place }];
  });
}
