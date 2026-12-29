import { BODYWEIGHT, getExercise } from '../data/exercises';
import { LIFT_RATIO, MIN_REPS, TYPICAL } from '../data/swaps';
import { addDays, parseISODate, startOfWeek, toISODate } from './date';
import type { Gender, LoggedExercise, PlanDay, SchemeWeek, SetScheme, TrainingData, TrainingPlan, WorkoutLog } from './types';
import { activePlan, bestKg, dayForDate, isLogged, lastWeightFor, logAttempts, planFinished, planWeek, successRate, upcomingPlan, withResult } from './training';
import { dayLimit, type TailorAnswers } from './tailor';
import { ROUND_KG, roundTo } from './units';

/**
 * Péče o rozběhnutý plán: vyhodnocení bloku, úprava vah podle výsledků, vynechané tréninky, kratší den a náhrady cviků.
 * Všechno jsou jen návrhy, plán se změní až klepnutím.
 */

const DAY = 86_400_000;
const daysBetween = (a: string, b: string) => Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / DAY);
const monday = (iso: string) => toISODate(startOfWeek(parseISODate(iso)));
const planLogs = (d: TrainingData, p: TrainingPlan) => d.logs.filter((l) => l.planId === p.id);
const isAcc = (id: string) => (getExercise(id)?.group ?? 'accessory') === 'accessory';

/* ------------------------------ co se nabídne ------------------------------ */

export type Care =
  | { kind: 'review' }
  /** celé vynechané týdny; `fixed` = závod se neposouvá */
  | { kind: 'gap'; weeks: number; fixed: boolean }
  | { kind: 'tune'; way: 'down' | 'up'; week: number }
  | { kind: 'missed'; day: PlanDay };

/** Nejvýš jeden návrh najednou, důležitější první. */
export function planCare(d: TrainingData, today: string): Care | null {
  const p = activePlan(d, today);
  // další blok už je vybraný, čeká jen na svůj začátek
  if (!p || p.fromCoach || upcomingPlan(d, today)) return null;
  const now = parseISODate(today);
  const logs = planLogs(d, p);
  const last = logs.reduce((m, l) => (l.date > m ? l.date : m), '');

  // vynechané týdny: od posledního tréninku (nebo od začátku plánu) uběhl aspoň jeden celý prázdný týden
  const from = last ? monday(last) : toISODate(addDays(parseISODate(monday(p.startDate)), -7));
  const weeks = daysBetween(from, monday(today)) / 7 - 1;
  const lastWeek = last ? planWeek(p, parseISODate(last)) : 0;
  const open = !p.weeks || lastWeek < p.weeks;
  if (weeks >= 1 && open && (p.caredAt ?? '') < monday(today)) return { kind: 'gap', weeks, fixed: p.tailor?.goal === 'competition' && !p.block };

  if (blockDone(p, logs, today)) return { kind: 'review' };

  const tune = tuneFor(p, logs, today);
  if (tune) return tune;

  // vynechaný trénink z posledních tří dnů; kdo ho odcvičil jindy v týdnu, nic nevynechal
  if (d.logs.some((l) => l.date === today)) return null;
  const since = [p.startDate, p.statusAt ? toISODate(new Date(p.statusAt)) : ''].sort()[1];
  for (let i = 1; i <= 3; i++) {
    const date = toISODate(addDays(now, -i));
    if (date < since || date <= (p.caredAt ?? '')) break;
    const day = dayForDate(p, parseISODate(date));
    if (!day) continue;
    if (d.logs.some((l) => l.date === date) || logs.some((l) => l.dayId === day.id && l.date >= monday(date))) return null;
    return dayForDate(p, now)?.id === day.id ? null : { kind: 'missed', day };
  }
  return null;
}

/** Je blok u konce? Buď uběhly všechny týdny, nebo je v posledním týdnu všechno odcvičené. Plán bez délky se hodnotí po čtyřech týdnech. */
function blockDone(p: TrainingPlan, logs: WorkoutLog[], today: string) {
  const now = parseISODate(today);
  if (planFinished(p, now)) return true;
  const week = planWeek(p, now);
  if (!p.weeks) return !!p.tailor && week > 4 && week % 4 === 1 && logs.length >= 4;
  return week === p.weeks && p.days.every((x) => logs.some((l) => l.dayId === x.id && l.date >= monday(today)));
}

/** Opakovaně nevyšlo → ubrat, všechno lehké → přidat. Potřebuje aspoň dva tréninky od poslední úpravy. */
function tuneFor(p: TrainingPlan, logs: WorkoutLog[], today: string): Care | null {
  if (!p.weeks || p.weeks < 2) return null;
  const loads = p.days.flatMap((x) => x.exercises.flatMap((e) => e.schemes.map((s) => s.load.type)));
  if (!loads.some((x) => x === 'percent' || x === 'rpe')) return null;
  const from = toISODate(addDays(parseISODate(today), -9));
  const recent = logs.filter((l) => l.date >= from && l.date > (p.tunedAt ?? ''));
  if (recent.length < 2) return null;
  // týden, který už běží, se nemění pod rukama
  const week = planWeek(p, parseISODate(today)) + (recent.some((l) => l.date >= monday(today)) ? 1 : 0);
  if (week > p.weeks) return null;
  const tries = recent.map((l) => l.exercises.filter((e) => !isAcc(e.exerciseId)).flatMap((e) => e.sets.filter(isLogged).map((s) => s.done)));
  const all = tries.flat();
  const failed = all.filter((x) => !x).length;
  if (failed >= 3 && failed / all.length >= 0.15 && tries.filter((x) => x.includes(false)).length >= 2) return { kind: 'tune', way: 'down', week };

  const a = p.tailor;
  // do 18 let, při návratu, před závodem a s opatrnými poznámkami přidává jen plán sám; poslední týden bloku je schválně lehčí
  const careful = !!a && (a.age < 18 || a.goal === 'comeback' || (a.goal === 'competition' && !p.block) || !!a.notes?.some((n) => n === 'no_heavy' || n === 'no_drop'));
  const easy = recent.every((l) => l.feeling === 'easy' || (!l.feeling && !!l.rpe && l.rpe <= 6.5));
  if (!careful && !failed && all.length >= 10 && easy && recent.length >= Math.min(3, p.days.length) && week < p.weeks && loads.includes('percent'))
    return { kind: 'tune', way: 'up', week };
  return null;
}

/* ------------------------------ úpravy plánu ------------------------------ */

export const TUNE = { down: -5, up: 2 } as const;
type Change = { pct?: number; sets?: number };

/** Změní váhy (o body procent) a část nástupů v jednotlivých týdnech; `change` vrací null pro týden beze změny. */
export function tuneWeeks(p: TrainingPlan, change: (week: number) => Change | null, weeks = p.weeks ?? 0): TrainingPlan {
  const one = (s: SetScheme): SetScheme => {
    const old = s.byWeek ?? [];
    const rows = Array.from({ length: Math.max(weeks, old.length, 1) }, (_, i): SchemeWeek => {
      const row = old[Math.min(i, old.length - 1)] ?? {};
      const c = change(i + 1);
      if (!c) return row;
      const pct = c.pct ?? 0;
      return {
        ...row,
        ...(pct && s.load.type === 'percent' ? { pct: (row.pct ?? 0) + pct } : {}),
        // pět bodů procent je zhruba půl stupně náročnosti
        ...(pct && s.load.type === 'rpe' ? { rpe: (row.rpe ?? 0) + Math.round(pct / 5) / 2 } : {}),
        ...(c.sets ? { sets: (row.sets ?? 1) * c.sets } : {}),
      };
    });
    return { ...s, byWeek: rows };
  };
  return { ...p, days: p.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, schemes: e.schemes.map(one) })) })) };
}

export const tuned = (p: TrainingPlan, way: 'down' | 'up', week: number, today: string): TrainingPlan => ({
  ...tuneWeeks(p, (w) => (w >= week ? { pct: TUNE[way] } : null)),
  tunedAt: today,
});

/** Po vynechaných týdnech: plán se posune tak, aby navázal, a na přání začne lehčeji. */
export function resumed(p: TrainingPlan, gap: { weeks: number; fixed: boolean }, easier: boolean, today: string): TrainingPlan {
  const start = toISODate(addDays(parseISODate(p.startDate), gap.weeks * 7));
  const moved = gap.fixed ? p : { ...p, startDate: start < today ? start : today };
  const next = { ...moved, caredAt: today };
  if (!easier) return next;
  const week = planWeek(moved, parseISODate(today));
  // u plánu bez délky potřebuje změna konec, jinak by poslední řádek platil napořád
  return tuneWeeks(next, (w) => (w === week ? { pct: -10, sets: 0.7 } : w === week + 1 ? { pct: -5, sets: 0.85 } : null), p.weeks ?? week + 2);
}

/* ------------------------------ konec bloku ------------------------------ */

export interface BlockReview {
  done: number;
  planned: number;
  /** úspěšnost pokusů v %, bez pokusů null */
  rate: number | null;
  maxes: { id: string; from: number; to: number }[];
}

const MAIN = ['snatch', 'clean_jerk', 'front_squat', 'back_squat'];

export function reviewBlock(d: TrainingData, p: TrainingPlan, today: string): BlockReview {
  const logs = planLogs(d, p);
  const weeks = p.weeks ?? planWeek(p, parseISODate(today));
  // z jakého maxima se který cvik v plánu počítá
  const of = new Map<string, string>();
  for (const e of p.days.flatMap((x) => x.exercises)) for (const s of e.schemes) if (s.load.type === 'percent') of.set(e.exerciseId, s.load.of);
  // plán bez procent maxima nepotřebuje
  const ids = of.size ? [...new Set([...MAIN, ...of.values()])].filter((id) => d.maxes[id]) : [];
  const planned = p.days.length * weeks;
  const easy = logs.filter((l) => l.feeling === 'easy').length;
  const hard = logs.filter((l) => l.feeling === 'hard' || l.feeling === 'bad').length;
  const maxes = ids.map((id) => {
    const from = d.maxes[id];
    const best = Math.max(0, ...logs.map((l) => bestKg(l, id)));
    if (best > from) return { id, from, to: Math.round(best) };
    const tries = logs.flatMap((l) => l.exercises.filter((e) => of.get(e.exerciseId) === id).flatMap((e) => e.sets.filter(isLogged).map((s) => s.done)));
    const ok = tries.filter(Boolean).length / (tries.length || 1);
    let k = 1;
    // po pauze se maxima teprve ověřují, z pár nástupů se nic nepozná
    if (tries.length >= 8 && p.tailor?.goal !== 'comeback') {
      if (ok < 0.8) k = 0.97;
      else if (ok >= 0.95 && logs.length >= planned * 0.6 && hard * 2 <= logs.length) k = easy * 2 > logs.length ? 1.035 : 1.02;
    }
    return { id, from, to: k === 1 ? from : k > 1 ? Math.max(Math.round(from * k), Math.floor(from) + 1) : Math.round(from * k) };
  });
  return { done: logs.length, planned: Math.max(planned, logs.length), rate: successRate(logs.flatMap(logAttempts)), maxes };
}

/** Odpovědi pro další blok: nic se nevyplňuje znovu, jen se posune zaměření tam, kde to dává smysl. */
export function nextAnswers(p: TrainingPlan, maxes: Record<string, number>, today: string, me?: { birthYear?: number | null; bodyweight?: number | null; gender?: Gender | null } | null): TailorAnswers | null {
  const a = p.tailor;
  if (!a) return null;
  const next: TailorAnswers = {
    ...a,
    maxes: { ...a.maxes, ...maxes },
    age: me?.birthYear ? Number(today.slice(0, 4)) - me.birthYear : a.age,
    weightKg: me?.bodyweight || a.weightKg,
  };
  if (a.goal === 'basics') {
    if ((a.stage ?? 1) < 3) next.stage = ((a.stage ?? 1) + 1) as 2 | 3;
    else next.goal = 'total';
  } else if (a.goal === 'comeback') next.goal = 'total';
  else if (a.goal === 'competition') {
    if (a.meetDate && a.meetDate > today && p.block) next.weeksToMeet = Math.max(1, daysBetween(monday(today), monday(a.meetDate)) / 7);
    else {
      next.goal = 'total';
      delete next.meetDate;
      delete next.weeksToMeet;
    }
  }
  const [, most] = dayLimit(next.goal, next.level);
  next.weekdays = a.weekdays.slice(0, most);
  return next;
}

/* ------------------------------ kratší den ------------------------------ */

const SET_MIN: Record<string, number> = { squat: 3.5, accessory: 1.5 };
const minutesOf = (e: LoggedExercise, sets = e.sets.length) => {
  const g = getExercise(e.exerciseId)?.group ?? 'accessory';
  return sets * (SET_MIN[g] ?? 2.5) + (g === 'accessory' ? 0 : 3);
};
export const SHORT_MIN = 30;

/** Vyplatí se nabídnout krátkou verzi? */
export const canShorten = (list: LoggedExercise[]) => list.reduce((n, e) => n + minutesOf(e), 0) > SHORT_MIN + 5;

/** Krátká verze: první zdvih a dřep, nejvýš tři nástupy na cvik, a co se do půl hodiny ještě vejde. */
export function shortened(list: LoggedExercise[]): LoggedExercise[] {
  const cut = list.map((e) => ({ ...e, sets: e.sets.slice(-3) }));
  const main = cut.filter((e) => !isAcc(e.exerciseId));
  const squat = main.find((e) => getExercise(e.exerciseId)?.group === 'squat');
  const first = [...new Set([main[0] ?? cut[0], squat])].filter((e): e is LoggedExercise => !!e);
  let left = SHORT_MIN - 4 - first.reduce((n, e) => n + minutesOf(e), 0);
  const keep = new Set(first);
  for (const e of [...main, ...cut.filter((x) => isAcc(x.exerciseId))]) {
    if (keep.has(e) || minutesOf(e) > left) continue;
    keep.add(e);
    left -= minutesOf(e);
  }
  return cut.filter((e) => keep.has(e));
}

/* ------------------------------ náhrada cviku ------------------------------ */

/** Váha na náhradním cviku: podle poměru cviků, mezi různými maximy podle skutečných čísel člověka. Neznámá = naposledy použitá. */
export function swapKg(d: Pick<TrainingData, 'maxes' | 'logs'>, from: string, to: string, kg: number): number {
  if (BODYWEIGHT.has(to)) return 0;
  const a = LIFT_RATIO[from];
  const b = LIFT_RATIO[to];
  if (!a || !b || !kg) return lastWeightFor(d as TrainingData, to) ?? 0;
  const base = a[0] === b[0] ? 1 : d.maxes[a[0]] && d.maxes[b[0]] ? d.maxes[b[0]] / d.maxes[a[0]] : TYPICAL[b[0]] / TYPICAL[a[0]];
  return roundTo((kg * base * b[1]) / a[1], ROUND_KG);
}

const SWAP_REPS = (id: string, reps: number) => (BODYWEIGHT.has(id) ? Math.max(8, reps) : Math.max(MIN_REPS[id] ?? 1, reps));

/** Vymění cvik; už zapsané nástupy zůstanou u původního. */
export function swapped(d: Pick<TrainingData, 'maxes' | 'logs'>, e: LoggedExercise, to: string, id: string): LoggedExercise[] {
  const done = e.sets.filter(isLogged);
  const rest = e.sets.filter((s) => !isLogged(s)).map((s) => ({ ...withResult(s, null), reps: SWAP_REPS(to, s.reps), kg: swapKg(d, e.exerciseId, to, s.kg) }));
  // poznámka (pauza, RPE) patří původnímu cviku, náročnost ale platí dál
  const rpe = e.note?.match(/^RPE [\d.,]+(?=$|\. )/)?.[0];
  const next: LoggedExercise = { id, exerciseId: to, sets: rest, ...(rpe ? { note: rpe } : {}) };
  return done.length ? [{ ...e, sets: done }, next] : [next];
}
