import { addDays, parseISODate, toISODate, weekdayMon0 } from '../../lib/date';
import type { TKey } from '../../lib/i18n';
import { schemeAt, schemeKg } from '../../lib/training';
import type { SetScheme, TrainingData, TrainingPlan } from '../../lib/types';
import { formatNumber, formatWeight, type Unit } from '../../lib/units';

/** Zápis nástupů po částech: „3 × 2“, výrazná zátěž „70 kg“ a méně výrazná procenta „(70 %)“ */
export interface SchemeParts {
  base: string;
  load?: string;
  extra?: string;
}

/** U RPE je zátěž „RPE 8“, bez vah chybí; procenta v závorce jsou jen u vah počítaných z maxima. */
export function schemeParts(s: SetScheme, data: TrainingData, plan: TrainingPlan | null, week: number, unit: Unit, roundingKg: number): SchemeParts {
  const at = schemeAt(s, plan, week);
  const base = `${at.sets} × ${at.reps}`;
  const l = s.load;
  if (l.type === 'percent') {
    const pct = `${formatNumber(at.pct ?? l.value)} %`;
    const kg = schemeKg(s, data.maxes, plan, week, roundingKg);
    return kg ? { base, load: formatWeight(kg, unit), extra: `(${pct})` } : { base, load: pct };
  }
  if (l.type === 'kg') return { base, load: formatWeight(l.value, unit) };
  if (l.type === 'rpe') return { base, load: `RPE ${formatNumber(at.rpe ?? l.value)}` };
  return { base };
}

/** Jeden nástup: „3 × 80 kg“, bez zátěže jen „10×“. */
export const formatSet = (reps: number, kg: number, unit: Unit) => (kg ? `${reps} × ${formatWeight(kg, unit)}` : `${reps}×`);

/** Stejné nástupy za sebou sloučené, každá skupina zvlášť: „3 × 2“ a „70 kg“, bez zátěže jen „3 × 10“ */
export function summarizeSets(sets: { reps: number; kg: number }[], unit: Unit): SchemeParts[] {
  const out: SchemeParts[] = [];
  let i = 0;
  while (i < sets.length) {
    let n = 1;
    while (i + n < sets.length && sets[i + n].reps === sets[i].reps && sets[i + n].kg === sets[i].kg) n++;
    out.push({ base: `${n} × ${sets[i].reps}`, load: sets[i].kg ? formatWeight(sets[i].kg, unit) : undefined });
    i += n;
  }
  return out;
}

export function formatTonnage(kg: number, unit: Unit) {
  if (unit === 'lb') {
    const lb = kg / 0.45359237;
    return lb >= 10000 ? `${formatNumber(lb / 1000, 1)}k lb` : `${Math.round(lb)} lb`;
  }
  return kg >= 1000 ? `${formatNumber(kg / 1000, 2)} t` : `${Math.round(kg)} kg`;
}

/** „Začínáš zítra“, „Začínáš v pondělí“ */
export function startsOn(t: (k: TKey, p?: Record<string, string | number>) => string, date: string, today: string) {
  const d = parseISODate(date);
  const tomorrow = toISODate(addDays(parseISODate(today), 1)) === date;
  return t('tr.startsOn', { day: tomorrow ? t('tr.tomorrow') : t(`tr.weekdayOn.${weekdayMon0(d)}` as TKey) });
}
