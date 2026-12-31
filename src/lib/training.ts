import { BODYWEIGHT, getExercise, MAX_LIFTS } from '../data/exercises';
import { addDays, parseISODate, startOfWeek, toISODate, todayISO, weekNumberSince, weekdayMon0 } from './date';
import { uid } from './id';
import type {
  AssignedPlan,
  CustomExercise,
  LoadSpec,
  LoggedExercise,
  LoggedSet,
  PlanDay,
  Routine,
  SetScheme,
  TrainingData,
  TrainingPlan,
  WorkoutLog,
} from './types';
import { formatNumber, roundTo } from './units';

export const EMPTY_TRAINING: TrainingData = {
  version: 1,
  plans: [],
  logs: [],
  maxes: {},
  customExercises: [],
  updatedAt: new Date(0).toISOString(),
};

export function newPlan(partial?: Partial<TrainingPlan>): TrainingPlan {
  const now = new Date().toISOString();
  return {
    id: uid('pl'),
    name: '',
    startDate: todayISO(),
    endDate: null,
    status: 'draft',
    days: [],
    weeks: null,
    weeklyIncrementPct: 0,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export function activePlan(data: TrainingData, date = todayISO()) {
  const candidates = data.plans
    .filter((p) => p.status === 'active' && p.startDate <= date && (!p.endDate || p.endDate >= date))
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  return candidates[0] ?? null;
}

/** Plán, který začne v budoucnu (např. „od příštího týdne“). */
export function upcomingPlan(data: TrainingData, date = todayISO()) {
  return (
    data.plans
      .filter((p) => p.status === 'active' && p.startDate > date)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ?? null
  );
}

export function planWeek(plan: TrainingPlan, date = new Date()) {
  const week = weekNumberSince(plan.startDate, date);
  // plán s danou délkou zůstane po skončení na posledním týdnu
  return plan.weeks ? Math.min(week, plan.weeks) : week;
}

/** Týden, podle kterého editor ukazuje procenta: koncept a archiv neběží, platí u nich první týden. */
export function labelWeek(plan: TrainingPlan, date = new Date()) {
  return plan.status === 'active' && !isArchivedPlan(plan, toISODate(date)) ? planWeek(plan, date) : 1;
}

/** Má plán všechny naplánované týdny za sebou? */
export function planFinished(plan: TrainingPlan, date = new Date()) {
  return !!plan.weeks && weekNumberSince(plan.startDate, date) > plan.weeks;
}

/** Tréninky, které platí v daném týdnu plánu: v týdnu závodu jsou jiné. */
export const daysInWeek = (plan: TrainingPlan, week: number): PlanDay[] =>
  plan.lastDays && plan.weeks && week >= plan.weeks ? plan.lastDays : plan.days;
export const daysNow = (plan: TrainingPlan, date = new Date()) => daysInWeek(plan, planWeek(plan, date));
/** Všechny tréninky plánu i s týdnem závodu. */
export const allDays = (plan: TrainingPlan): PlanDay[] => [...plan.days, ...(plan.lastDays ?? [])];
/** Upraví (nebo při null smaže) jeden trénink, ať patří do běžného týdne, nebo do týdne závodu. */
export function withDay(plan: TrainingPlan, id: string, fn: (d: PlanDay) => PlanDay | null): TrainingPlan {
  const one = (list: PlanDay[]) => list.flatMap((d) => (d.id === id ? (fn(d) ?? []) : d));
  return { ...plan, days: one(plan.days), ...(plan.lastDays ? { lastDays: one(plan.lastDays) } : {}) };
}

export function dayForDate(plan: TrainingPlan, date = new Date()): PlanDay | null {
  // po závodě se jeho lehké tréninky neopakují
  if (plan.lastDays && planFinished(plan, date)) return null;
  const wd = weekdayMon0(date);
  return daysNow(plan, date).find((d) => d.weekdays.includes(wd)) ?? null;
}

/** Poslední trénink zapsaný k danému dni; když existuje, dnešek už je odtrénovaný. */
export function logForDate(data: TrainingData, date = todayISO()) {
  return data.logs.filter((l) => l.date === date).pop() ?? null;
}

/** Další tréninkový den v týdnu (pro „volno“ dny). */
export function nextDay(plan: TrainingPlan, date = new Date()) {
  for (let i = 1; i <= 7; i++) {
    const d = addDays(date, i);
    const day = dayForDate(plan, d);
    if (day) return { day, date: d };
  }
  return null;
}

/** První trénink plánu, který teprve začne. */
export const firstTraining = (plan: TrainingPlan) => nextDay(plan, addDays(parseISODate(plan.startDate), -1));

/** Plán právě běží: je spuštěný, už začal a ještě neskončil */
export const planRunning = (p: TrainingPlan, today: string) =>
  p.status === 'active' && p.startDate <= today && (!p.endDate || p.endDate >= today);

export function effectivePercent(load: LoadSpec, plan: TrainingPlan | null, week: number) {
  if (load.type !== 'percent') return null;
  const inc = plan?.weeklyIncrementPct ?? 0;
  const weeks = plan?.weeks || null;
  const w = weeks ? Math.min(week, weeks) : week;
  const pct = load.value + inc * Math.max(0, w - 1);
  // odlehčený poslední týden (příprava na závod)
  return plan?.lastWeekMaxPct && weeks && w === weeks ? Math.min(pct, plan.lastWeekMaxPct) : pct;
}

/** Kolik nástupů platí v daném týdnu: odlehčený poslední týden jich má míň. */
export function effectiveSets(sets: number, plan: TrainingPlan | null, week: number) {
  return plan?.lastWeekSets && plan.weeks && week >= plan.weeks ? Math.max(1, Math.round(sets * plan.lastWeekSets)) : sets;
}

/** Poslední trénink dne podle tohoto plánu. Trénink podle jiného plánu nový plán za hotový nepovažuje. */
export function doneForDate(data: TrainingData, plan: TrainingPlan | null, date = todayISO()) {
  const log = logForDate(data, date);
  return log && plan && log.planId && log.planId !== plan.id && plan.startDate === date ? null : log;
}

/** Předpis nástupů, jak platí v daném týdnu plánu (týdenní progrese, vlastní hodnoty po týdnech, lehčí týden). */
export function schemeAt(s: SetScheme, plan: TrainingPlan | null, week: number) {
  const w = plan?.weeks ? Math.min(week, plan.weeks) : week;
  const row = s.byWeek?.[Math.min(w, s.byWeek.length) - 1];
  const load: LoadSpec = s.load.type === 'percent' ? { ...s.load, value: s.load.value + (row?.pct ?? 0) } : s.load;
  return {
    sets: Math.max(1, Math.round(effectiveSets(s.sets, plan, week) * (row?.sets ?? 1))),
    reps: row?.reps ?? s.reps,
    pct: effectivePercent(load, plan, week),
    rpe: s.load.type === 'rpe' ? s.load.value + (row?.rpe ?? 0) : null,
  };
}

/** Cviky, ze kterých den plánu počítá procenta, ale maximum k nim chybí. */
export function missingMaxes(day: PlanDay, maxes: Record<string, number>) {
  const of = day.exercises.flatMap((e) => e.schemes.flatMap((s) => (s.load.type === 'percent' ? [s.load.of] : [])));
  return [...new Set(of)].filter((id) => !maxes[id]);
}

/** Nástup už má za sebou pokus, úspěšný nebo neúspěšný. */
export const isLogged = (s: LoggedSet) => s.done || !!s.failed;

/** Nástup s jiným výsledkem; null = zatím bez pokusu. */
export function withResult(s: LoggedSet, result: 'done' | 'failed' | null): LoggedSet {
  const { failed: _, ...rest } = s;
  return { ...rest, done: result === 'done', ...(result === 'failed' && { failed: true }) };
}

/** Doplní váhy z plánu tam, kde v tréninku zatím žádná není (po zadání maxima). */
export function fillMissingWeights(exercises: LoggedExercise[], planned: LoggedExercise[]): LoggedExercise[] {
  return exercises.map((e) => {
    const p = planned.find((x) => x.exerciseId === e.exerciseId);
    if (!p) return e;
    return { ...e, sets: e.sets.map((s, i) => (s.kg || isLogged(s) ? s : { ...s, kg: p.sets[i]?.kg ?? 0 })) };
  });
}

export function schemeKg(
  scheme: SetScheme,
  maxes: Record<string, number>,
  plan: TrainingPlan | null,
  week: number,
  roundingKg: number,
): number | null {
  const l = scheme.load;
  if (l.type === 'kg') return l.value;
  if (l.type === 'percent') {
    const max = maxes[l.of];
    if (!max) return null;
    const pct = schemeAt(scheme, plan, week).pct ?? l.value;
    return roundTo((max * pct) / 100, roundingKg);
  }
  return null;
}

export function defaultPctOf(exerciseId: string) {
  return getExercise(exerciseId)?.pctOf ?? exerciseId;
}

/** Náročnost patří do tréninku k cviku, jinak by v něm nebylo vidět, jak těžce se má jet. */
function rpeNote(schemes: SetScheme[], plan: TrainingPlan, week: number) {
  const rows = schemes.map((s) => schemeAt(s, plan, week)).filter((x) => x.rpe !== null);
  const same = rows.length === schemes.length && rows.every((x) => x.rpe === rows[0].rpe);
  return same && rows.length
    ? `RPE ${formatNumber(rows[0].rpe!)}`
    : rows.map((x) => `${x.sets} × ${x.reps} RPE ${formatNumber(x.rpe!)}`).join(', ');
}

export function workoutFromDay(
  day: PlanDay,
  plan: TrainingPlan,
  data: TrainingData,
  roundingKg: number,
  date = new Date(),
): LoggedExercise[] {
  const week = planWeek(plan, date);
  const main = day.exercises.map((pe) => ({
    id: uid('le'),
    exerciseId: pe.exerciseId,
    customName: pe.customName,
    note: [rpeNote(pe.schemes, plan, week), pe.note].filter(Boolean).join('. ') || undefined,
    sets: pe.schemes.flatMap((s) => {
      const { sets, reps } = schemeAt(s, plan, week);
      const kg = schemeKg(s, data.maxes, plan, week, roundingKg) ?? lastWeightFor(data, pe.exerciseId, reps) ?? 0;
      return Array.from({ length: sets }, () => ({ reps, kg, done: false }));
    }),
  }));
  return day.accessories ? [...main, ...routineExercises(day.accessories)] : main;
}

/** Kolik procent maxima je váha nástupu podle plánu. Když si ji člověk změní, už z procent není a vrátí null. */
export function plannedPct(
  e: Pick<LoggedExercise, 'exerciseId' | 'customName'>,
  set: Pick<LoggedSet, 'reps' | 'kg'>,
  day: PlanDay,
  plan: TrainingPlan,
  data: Pick<TrainingData, 'maxes'>,
  roundingKg: number,
  date: Date,
): number | null {
  const week = planWeek(plan, date);
  const same = day.exercises
    .filter((x) => x.exerciseId === e.exerciseId && x.customName === e.customName)
    .flatMap((x) => x.schemes)
    .filter((s) => s.load.type === 'percent' && schemeKg(s, data.maxes, plan, week, roundingKg) === set.kg)
    .map((s) => schemeAt(s, plan, week));
  return (same.find((s) => s.reps === set.reps) ?? same[0])?.pct ?? null;
}

/** Poslední použitá váha u cviku (pro předvyplnění). */
export function lastWeightFor(data: TrainingData, exerciseId: string, reps?: number) {
  const logs = [...data.logs].sort((a, b) => b.date.localeCompare(a.date));
  for (const l of logs) {
    const ex = l.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) continue;
    const sets = ex.sets.filter((s) => s.done && (!reps || s.reps === reps));
    if (sets.length) return Math.max(...sets.map((s) => s.kg));
  }
  return null;
}

/** První nástup nového cviku: váha z minula, jinak prázdná osa (cvik s vlastní vahou bez zátěže). */
export function firstSet(data: TrainingData, exerciseId: string): LoggedSet {
  const own = BODYWEIGHT.has(exerciseId);
  return { reps: own ? 10 : 3, kg: lastWeightFor(data, exerciseId) ?? (own ? 0 : 20), done: false };
}

/** První řádek nového cviku v plánu. */
export function defaultScheme(exerciseId: string): Omit<SetScheme, 'id'> {
  return BODYWEIGHT.has(exerciseId)
    ? { sets: 3, reps: 10, load: { type: 'none' } }
    : { sets: 3, reps: 3, load: { type: 'percent', value: 70, of: defaultPctOf(exerciseId) } };
}

/** Po takové době bez zápisu už se netrénuje, jen se zapomnělo klepnout na Dokončit. */
const IDLE_MS = 30 * 60_000;
const ABANDONED_MS = 3 * 3600_000;

type Timing = { startedAt: string; lastAt?: string; notStarted?: boolean };

/** Čas posledního zápisu do rozdělaného tréninku. Oprava po hodinách už k tréninku nepatří. */
export function lastActivity(w: Timing, now = Date.now()) {
  return w.lastAt && now - Date.parse(w.lastAt) > ABANDONED_MS ? w.lastAt : new Date(now).toISOString();
}

/** Délka tréninku v minutách. Zapomenutý trénink končí posledním zápisem, ne až klepnutím na Dokončit. */
export function workoutMinutes(w: Timing, now = Date.now()) {
  if (w.notStarted) return 1;
  const last = w.lastAt ? Date.parse(w.lastAt) : now;
  const end = now - last > IDLE_MS ? last : now;
  return Math.max(1, Math.round((end - Date.parse(w.startedAt)) / 60_000));
}

export function logTonnage(log: WorkoutLog) {
  return log.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.done ? s.reps * s.kg : 0), 0), 0);
}

export function logSetCount(log: WorkoutLog) {
  return log.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
}

/** Pokusy v tréninku za sebou: true = úspěšný, false = neúspěšný. Nástupy bez pokusu se nepočítají. */
export function logAttempts(log: WorkoutLog): boolean[] {
  return log.exercises.flatMap((e) => e.sets.filter(isLogged).map((s) => s.done));
}

/** Úspěšnost pokusů v celých procentech; bez pokusů null. 100 a 0 jen když to platí beze zbytku. */
export function successRate(attempts: boolean[]): number | null {
  const n = attempts.length;
  if (!n) return null;
  const ok = attempts.filter(Boolean).length;
  if (ok === 0 || ok === n) return ok ? 100 : 0;
  return Math.min(99, Math.max(1, Math.round((ok / n) * 100)));
}

export interface SetGroup {
  count: number;
  reps: number;
  kg: number;
  failed: boolean;
}

/** Stejné nástupy za sebou jako jedna položka (3 × 2 se 70 kg). Nástupy bez pokusu se vynechají. */
export function setGroups(sets: LoggedSet[]): SetGroup[] {
  const groups: SetGroup[] = [];
  for (const s of sets) {
    if (!isLogged(s)) continue;
    const failed = !!s.failed;
    const last = groups.at(-1);
    if (last && last.reps === s.reps && last.kg === s.kg && last.failed === failed) last.count++;
    else groups.push({ count: 1, reps: s.reps, kg: s.kg, failed });
  }
  return groups;
}

export function weekStats(data: TrainingData, ref = new Date()) {
  const from = toISODate(startOfWeek(ref));
  const to = toISODate(addDays(startOfWeek(ref), 6));
  const logs = data.logs.filter((l) => l.date >= from && l.date <= to);
  return { count: logs.length, tonnage: logs.reduce((a, l) => a + logTonnage(l), 0) };
}

/** Počet po sobě jdoucích týdnů s alespoň jedním tréninkem. */
export function weekStreak(data: TrainingData, ref = new Date()) {
  const weeks = new Set(data.logs.map((l) => toISODate(startOfWeek(parseISODate(l.date)))));
  let n = 0;
  let w = startOfWeek(ref);
  if (!weeks.has(toISODate(w))) w = addDays(w, -7); // aktuální týden ještě může přijít
  while (weeks.has(toISODate(w))) {
    n++;
    w = addDays(w, -7);
  }
  return n;
}

export function exerciseHistory(data: TrainingData, exerciseId: string) {
  return data.logs
    .filter((l) => l.exercises.some((e) => e.exerciseId === exerciseId))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((l) => {
      const e = l.exercises.find((x) => x.exerciseId === exerciseId)!;
      const done = e.sets.filter((s) => s.done);
      return { date: l.date, top: done.length ? Math.max(...done.map((s) => s.kg)) : 0, sets: done };
    });
}

export function describeLoad(load: LoadSpec, opts: { pct?: number | null; kgText?: string | null }) {
  if (load.type === 'percent') return `${opts.pct ?? load.value} %${opts.kgText ? ` (${opts.kgText})` : ''}`;
  if (load.type === 'kg') return opts.kgText ?? `${load.value} kg`;
  if (load.type === 'rpe') return `RPE ${load.value}`;
  return '';
}

export function clonePlan(p: TrainingPlan, patch: Partial<TrainingPlan>): TrainingPlan {
  const now = new Date().toISOString();
  const copy = (d: PlanDay): PlanDay => ({
    ...d,
    id: uid('pd'),
    exercises: d.exercises.map((e) => ({ ...e, id: uid('pe'), schemes: e.schemes.map((s) => ({ ...s, id: uid('ss') })) })),
  });
  return {
    ...p,
    id: uid('pl'),
    days: p.days.map(copy),
    ...(p.lastDays ? { lastDays: p.lastDays.map(copy) } : {}),
    createdAt: now,
    updatedAt: now,
    ...patch,
  };
}

const dayBefore = (iso: string) => toISODate(addDays(parseISODate(iso), -1));

/**
 * Spustí plán. Začíná-li až později, dosavadní plán doběhne do dne před ním, jinak skončí včera.
 * `start` = začátek vybraný uživatelem (může být i zpětně); bez něj platí začátek plánu, nejdřív dnešek.
 */
export function withActivePlan(d: TrainingData, id: string, today = todayISO(), start?: string): TrainingData {
  const target = d.plans.find((p) => p.id === id);
  if (!target) return d;
  const statusAt = new Date().toISOString();
  const from = start ?? (target.startDate > today ? target.startDate : today);
  return {
    ...d,
    plans: d.plans.map((p) => {
      if (p.id === id) return { ...p, status: 'active', startDate: from, endDate: null, statusAt };
      if (p.status !== 'active' || p.startDate > today) return p;
      if (from > today) return p.endDate && p.endDate < from ? p : { ...p, endDate: dayBefore(from), statusAt };
      return { ...p, status: 'archived', endDate: p.startDate < today ? dayBefore(today) : p.startDate, statusAt };
    }),
  };
}

export function withArchivedPlan(d: TrainingData, id: string, today = todayISO()): TrainingData {
  const statusAt = new Date().toISOString();
  return {
    ...d,
    plans: d.plans.map((p) => (p.id === id ? { ...p, status: 'archived', endDate: p.endDate ?? today, statusAt } : p)),
  };
}

/** Kopie plánu, která od daného dne naváže na rozběhnutý blok (procenta i zbývající týdny). Dokončený blok začne znovu. */
export function continuedPlan(p: TrainingPlan, startISO: string): TrainingPlan {
  const passed = weekNumberSince(p.startDate, parseISODate(startISO)) - 1;
  const done = p.weeks && passed >= p.weeks ? 0 : passed;
  const shift = (p.weeklyIncrementPct ?? 0) * done;
  const copy = clonePlan(p, { status: 'active', startDate: startISO, endDate: null, statusAt: new Date().toISOString() });
  return {
    ...copy,
    weeks: p.weeks ? p.weeks - done : p.weeks,
    days: copy.days.map((d) => ({
      ...d,
      exercises: d.exercises.map((e) => ({
        ...e,
        schemes: e.schemes.map((s) => {
          // hodnoty po týdnech pokračují tam, kde blok byl; první zbývající týden se stane výchozím
          const rest = s.byWeek && done ? s.byWeek.slice(Math.min(done, s.byWeek.length - 1)) : s.byWeek;
          const from = done ? (rest?.[0]?.pct ?? 0) : 0;
          const fromRpe = done ? (rest?.[0]?.rpe ?? 0) : 0;
          return {
            ...s,
            ...(rest
              ? {
                  byWeek: rest.map((r) => ({
                    ...r,
                    ...(from ? { pct: (r.pct ?? 0) - from } : {}),
                    ...(fromRpe ? { rpe: (r.rpe ?? 0) - fromRpe } : {}),
                  })),
                }
              : {}),
            load:
              s.load.type === 'percent'
                ? { ...s.load, value: Math.round((s.load.value + shift + from) * 100) / 100 }
                : s.load.type === 'rpe'
                  ? { ...s.load, value: s.load.value + fromRpe }
                  : s.load,
          };
        }),
      })),
    })),
  };
}

/** „Změnit od příštího týdne“: upravená podoba platí od daného dne, uložený plán beze změny doběhne do dne před ním. */
export function withPlanFrom(d: TrainingData, edited: TrainingPlan, startISO: string) {
  const copy = continuedPlan(edited, startISO);
  const plans = d.plans.map((p) => (p.id === edited.id ? { ...p, endDate: dayBefore(startISO), statusAt: copy.statusAt } : p));
  return { data: { ...d, plans: [...plans, copy] }, id: copy.id };
}

/* ---------- vlastní cviky ---------- */

const patchExercise = (d: TrainingData, id: string, patch: Partial<CustomExercise>): TrainingData => ({
  ...d,
  customExercises: d.customExercises.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c)),
});

/** vlastní cviky, které se nabízejí k výběru (bez odebraných) */
export const pickableExercises = (d: TrainingData) => d.customExercises.filter((c) => !c.hidden);

/** Přidá vlastní cvik; stejný název jako u existujícího (i odebraného) vrátí ten původní i s jeho historií. */
export function withCustomExercise(d: TrainingData, name: string, id = uid('cx')) {
  const clean = name.trim();
  const old = d.customExercises.find((c) => c.name.toLowerCase() === clean.toLowerCase());
  if (old) return { data: old.hidden ? patchExercise(d, old.id, { hidden: false }) : d, id: old.id };
  return { data: { ...d, customExercises: [...d.customExercises, { id, name: clean }] }, id };
}

export const withRenamedExercise = (d: TrainingData, id: string, name: string) =>
  name.trim() ? patchExercise(d, id, { name: name.trim() }) : d;

/** Odebere cvik jen z nabídky, názvy v uložených trénincích a plánech zůstanou. */
export const withoutCustomExercise = (d: TrainingData, id: string) => patchExercise(d, id, { hidden: true });

/** Smaže jeden den deníku regenerace; čas smazání zabrání návratu z jiného zařízení. */
export const withoutWellness = (d: TrainingData, date: string): TrainingData => ({
  ...d,
  wellness: (d.wellness ?? []).filter((w) => w.date !== date),
  stamps: { ...d.stamps, [`well:${date}`]: new Date().toISOString() },
});

export function mergeTraining(local: TrainingData, remote: TrainingData | null): TrainingData {
  if (!remote) return local;
  // Sloučení po záznamech (tréninky a plány se z offline zařízení neztratí):
  // tréninky a plány se spojí podle id, smazané zůstanou smazané, ostatní z novější verze.
  const newer = (remote.updatedAt ?? '') > (local.updatedAt ?? '') ? remote : local;
  const older = newer === remote ? local : remote;
  const deleted = Array.from(new Set([...(local.deleted ?? []), ...(remote.deleted ?? [])])).slice(-2000);
  const gone = new Set(deleted);
  const byId = <T extends { id: string }>(a: T[], b: T[], pick: (x: T, y: T) => T) => {
    const m = new Map<string, T>();
    for (const x of a) if (!gone.has(x.id)) m.set(x.id, x);
    for (const y of b) {
      if (gone.has(y.id)) continue;
      const x = m.get(y.id);
      m.set(y.id, x ? pick(x, y) : y);
    }
    return [...m.values()];
  };
  const logs = byId(older.logs ?? [], newer.logs ?? [], (o, n) => ((o.updatedAt ?? '') > (n.updatedAt ?? '') ? o : n));
  const planAt = (p: TrainingPlan) => ((p.statusAt ?? '') > (p.updatedAt ?? '') ? p.statusAt! : (p.updatedAt ?? ''));
  const plans = byId(older.plans ?? [], newer.plans ?? [], (o, n) => (planAt(o) > planAt(n) ? o : n));
  const customExercises = byId(older.customExercises ?? [], newer.customExercises ?? [], (o, n) =>
    (o.updatedAt ?? '') > (n.updatedAt ?? '') ? o : n,
  );
  const routines = byId(older.routines ?? [], newer.routines ?? [], (o, n) =>
    (o.updatedAt ?? '') > (n.updatedAt ?? '') ? o : n,
  );
  const customDrills = byId(older.customDrills ?? [], newer.customDrills ?? [], (_o, n) => n);
  const meets = byId(older.meets ?? [], newer.meets ?? [], (o, n) => ((o.updatedAt ?? '') > (n.updatedAt ?? '') ? o : n));
  const goingMeets = byId(older.goingMeets ?? [], newer.goingMeets ?? [], (o, n) => (o.updatedAt > n.updatedAt ? o : n));
  const hist = new Map<string, { exerciseId: string; kg: number; date: string }>();
  for (const h of [...(older.maxHistory ?? []), ...(newer.maxHistory ?? [])]) hist.set(`${h.exerciseId}:${h.date}`, h);
  // deník regenerace: jeden záznam na den, platí ten později upravený
  const well = new Map<string, NonNullable<TrainingData['wellness']>[number]>();
  for (const w of [...(older.wellness ?? []), ...(newer.wellness ?? [])]) {
    const cur = well.get(w.date);
    if (!cur || (w.updatedAt ?? '') >= (cur.updatedAt ?? '')) well.set(w.date, w);
  }
  // maxima a souhlasy: rozhoduje čas změny té jedné položky, ne celých dat
  const stamps: Record<string, string> = { ...older.stamps };
  for (const [k, v] of Object.entries(newer.stamps ?? {})) if (v >= (stamps[k] ?? '')) stamps[k] = v;
  const latest = (key: string) => ((older.stamps?.[key] ?? '') > (newer.stamps?.[key] ?? '') ? older : newer);
  const maxes: Record<string, number> = {};
  for (const id of new Set([...Object.keys(older.maxes ?? {}), ...Object.keys(newer.maxes ?? {})])) {
    const kg = latest(`max:${id}`).maxes?.[id];
    if (kg) maxes[id] = kg;
  }
  // odvolaný souhlas maže i záznamy; starší verze čas odvolání neměla, pak platí novější data
  const consentAt = (d: TrainingData) => d.stamps?.consent ?? d.wellnessConsentAt ?? '';
  const stamped = older.stamps?.consent || newer.stamps?.consent;
  const consent = stamped && consentAt(older) > consentAt(newer) ? older : newer;
  // den smazaný na jednom zařízení se z druhého nevrátí, pokud ho člověk nevyplnil znovu
  const wellness =
    consent.wellnessConsentAt === null ? [] : [...well.values()].filter((w) => (stamps[`well:${w.date}`] ?? '') < w.updatedAt);
  return {
    ...newer,
    maxes,
    ...(consent.wellnessConsentAt !== undefined && { wellnessConsentAt: consent.wellnessConsentAt }),
    ...(latest('share').wellnessShareCoach !== undefined && {
      wellnessShareCoach: consent.wellnessConsentAt === null ? false : latest('share').wellnessShareCoach,
    }),
    ...(Object.keys(stamps).length > 0 && { stamps }),
    logs,
    plans,
    customExercises,
    routines,
    customDrills,
    meets,
    ...(goingMeets.length > 0 && { goingMeets }),
    wellness,
    maxHistory: [...hist.values()],
    deleted,
    updatedAt: newer.updatedAt,
  };
}

/** Jsou data stejná (pro rozhodnutí, zda ukládat / odesílat)? */
export function sameTraining(a: TrainingData, b: TrainingData) {
  return a === b || stable(a) === stable(b);
}

/** Zápis nezávislý na pořadí klíčů (databáze si je řadí po svém). */
function stable(v: unknown): string {
  return JSON.stringify(v, (_k, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as object).sort(([p], [q]) => (p < q ? -1 : 1)))
      : x,
  );
}

/** Název tréninkového dne. U automaticky pojmenovaných dnů se řídí dnem v týdnu, ve kterém trénink otevíráš. */
export function dayLabel(day: PlanDay, weekdayName: (w: number) => string, refWeekday?: number) {
  if (!day.nameAuto || day.weekdays.length === 0) return day.name;
  const w = refWeekday !== undefined && day.weekdays.includes(refWeekday) ? refWeekday : day.weekdays[0];
  return weekdayName(w);
}

/** Cviky v sekci „Moje maxima“: základní + přidané uživatelem + všechny, které mají zadanou hodnotu. */
export function maxLiftIds(data: TrainingData) {
  return Array.from(new Set([...MAX_LIFTS, ...(data.maxLifts ?? []), ...Object.keys(data.maxes)]));
}

/** id, pod kterým má svěřenec uložený plán od trenéra */
export const coachPlanId = (a: Pick<AssignedPlan, 'id'>) => `coach-${a.id}`;

/** Plán patří do Archivu: člověk ho tam dal, nebo už skončil. */
export const isArchivedPlan = (p: TrainingPlan, today = todayISO()) =>
  p.status === 'archived' || (p.status === 'active' && !!p.endDate && p.endDate < today);

/**
 * Promítne plány od trenéra do tréninkových dat svěřence.
 * Nový plán se přidá jako aktivní, změněný se přepíše (stav a konec ponechá svěřenec),
 * plán, který trenér odebral, se archivuje, a ten, který svěřenec smazal, se nevrátí. Bez změny vrací stejný objekt.
 */
export function mergeAssignedPlans(data: TrainingData, assigned: AssignedPlan[]): TrainingData {
  let changed = false;
  const today = todayISO();
  const deleted = new Set(data.deleted);
  const ids = new Set(assigned.map(coachPlanId));
  const plans = data.plans.map((p) => {
    if (p.fromCoach && !ids.has(p.id) && p.status === 'active') {
      changed = true;
      return { ...p, status: 'archived' as const, endDate: p.endDate && p.endDate < today ? p.endDate : today };
    }
    return p;
  });
  for (const a of assigned) {
    const id = coachPlanId(a);
    // svěřenec plán smazal, server o tom ještě neví
    if (deleted.has(id)) continue;
    const i = plans.findIndex((p) => p.id === id);
    const existing = i >= 0 ? plans[i] : null;
    // do archivu ho dal výpadek serveru, ne svěřenec (ten by zanechal statusAt): vrátí se, pokud mezitím nejede jiný plán
    const lost = existing?.status === 'archived' && !existing.statusAt && !plans.some((p) => p.status === 'active');
    if (existing && existing.updatedAt === a.updatedAt && !lost) continue;
    changed = true;
    const next: TrainingPlan = {
      ...a.plan,
      id,
      status: existing && !lost ? existing.status : 'active',
      endDate: existing && !lost ? existing.endDate : a.plan.endDate && a.plan.endDate >= today ? a.plan.endDate : null,
      fromCoach: { coachId: a.coachId, coachName: a.coachName, assignmentId: a.id },
      updatedAt: a.updatedAt,
      createdAt: existing?.createdAt ?? a.updatedAt,
      ...(existing?.statusAt && { statusAt: existing.statusAt }),
    };
    if (existing) plans[i] = next;
    else plans.push(next);
  }
  return changed ? { ...data, plans } : data;
}

/** Nejtěžší odtrénovaná váha cviku v tréninku. */
export function bestKg(log: WorkoutLog, exerciseId: string) {
  const sets = log.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter((s) => s.done && s.kg > 0));
  return sets.length ? Math.max(...sets.map((s) => s.kg)) : 0;
}

/**
 * Osobní rekordy v tréninku: cviky, kde je nejtěžší váha vyšší než cokoli dřív
 * (předchozí tréninky i zadané maximum). Cvik bez historie rekord není – nemá s čím srovnat.
 */
export function logRecords(data: TrainingData, log: WorkoutLog) {
  const out: { exerciseId: string; customName?: string; kg: number; prev: number }[] = [];
  const seen = new Set<string>();
  for (const e of log.exercises) {
    if (seen.has(e.exerciseId)) continue;
    seen.add(e.exerciseId);
    const kg = bestKg(log, e.exerciseId);
    if (!kg) continue;
    const earlier = data.logs.filter(
      (l) => l.id !== log.id && (l.date < log.date || (l.date === log.date && l.createdAt < log.createdAt)),
    );
    const prev = Math.max(0, data.maxes[e.exerciseId] ?? 0, ...earlier.map((l) => bestKg(l, e.exerciseId)));
    if (prev > 0 && kg > prev) out.push({ exerciseId: e.exerciseId, customName: e.customName, kg, prev });
  }
  return out.sort((a, b) => b.kg - b.prev - (a.kg - a.prev));
}

/** Tréninkové osobáky v trhu a nadhozu: nejtěžší odtrénovaná váha ze všech zapsaných tréninků. */
export function trainingPrs(data: Pick<TrainingData, 'logs'>) {
  const best = (id: string) => data.logs.reduce((a, l) => Math.max(a, bestKg(l, id)), 0) || null;
  return { snatch: best('snatch'), cleanJerk: best('clean_jerk') };
}

/** Má se po tomhle výkonu nabídnout úprava maxima? Jen u cviků z „Moje maxima“ a jen směrem nahoru. */
export function raisesMax(data: TrainingData, record: { exerciseId: string; kg: number }) {
  return maxLiftIds(data).includes(record.exerciseId) && record.kg > (data.maxes[record.exerciseId] ?? 0);
}

/**
 * Rekordy z právě uloženého tréninku, u kterých má smysl nabídnout nové maximum.
 * Při úpravě staršího tréninku (`before`) jen cviky, kde se výkon zvedl.
 */
export function maxOffers(data: TrainingData, log: WorkoutLog, before?: WorkoutLog) {
  return logRecords(data, log).filter((r) => raisesMax(data, r) && (!before || r.kg > bestKg(before, r.exerciseId)));
}

/** Doplňkové cviky ze šablony jako cviky tréninku (vlastní položky jako vlastní cvik s názvem). */
export function routineExercises(r: Routine): LoggedExercise[] {
  return r.items.map((it) => ({
    id: uid('le'),
    exerciseId: it.exerciseId || 'other',
    customName: it.exerciseId ? undefined : it.text,
    sets: Array.from({ length: Math.max(1, it.sets) }, () => ({ reps: Math.max(1, it.reps), kg: it.kg ?? 0, done: false })),
  }));
}

/** Kopie šablony s novými id (do plánu nebo do tréninku). */
export function copyRoutine(r: Routine): Routine {
  return { ...r, items: r.items.map((it) => ({ ...it, id: uid('ri') })) };
}

/** Plán pro svěřence: osobní odpovědi trenéra (věk, váha, poznámky) do něj nepatří. */
export function planToShare(p: TrainingPlan): TrainingPlan {
  const { tailor: _t, block: _b, caredAt: _c, tunedAt: _u, ...rest } = p;
  return rest;
}
