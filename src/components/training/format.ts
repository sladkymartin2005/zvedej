import { schemeAt, schemeKg } from '../../lib/training';
import type { SetScheme, TrainingData, TrainingPlan } from '../../lib/types';
import { formatNumber, formatWeight, type Unit } from '../../lib/units';

/** Nástupy a zátěž vedle sebe, oddělené širší mezerou: „3 × 2  70 kg“ */
export const withLoad = (base: string, load?: string) => (load ? `${base}\u2003${load}` : base);

/** „3 × 2  70 kg (70 %)“, u RPE „3 × 2  RPE 8“, bez vah jen „3 × 2“ */
export function schemeLabel(
  s: SetScheme,
  data: TrainingData,
  plan: TrainingPlan | null,
  week: number,
  unit: Unit,
  roundingKg: number,
) {
  const at = schemeAt(s, plan, week);
  const base = `${at.sets} × ${at.reps}`;
  const l = s.load;
  if (l.type === 'percent') {
    const pct = at.pct ?? l.value;
    const kg = schemeKg(s, data.maxes, plan, week, roundingKg);
    const share = `${formatNumber(pct)} %`;
    return withLoad(base, kg ? `${formatWeight(kg, unit)} (${share})` : share);
  }
  if (l.type === 'kg') return withLoad(base, formatWeight(l.value, unit));
  if (l.type === 'rpe') return withLoad(base, `RPE ${formatNumber(at.rpe ?? l.value)}`);
  return base;
}

/** Totéž po částech pro kartu dnešního tréninku: nástupy, výrazná kila a méně výrazná procenta */
export function schemeParts(s: SetScheme, data: TrainingData, plan: TrainingPlan | null, week: number, unit: Unit, roundingKg: number) {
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

/** Stejné nástupy za sebou sloučené, každá skupina na svém řádku: „3 × 2  70 kg“, bez zátěže „3 × 10“ */
export function summarizeSets(sets: { reps: number; kg: number }[], unit: Unit) {
  const out: string[] = [];
  let i = 0;
  while (i < sets.length) {
    let n = 1;
    while (i + n < sets.length && sets[i + n].reps === sets[i].reps && sets[i + n].kg === sets[i].kg) n++;
    out.push(withLoad(`${n} × ${sets[i].reps}`, sets[i].kg ? formatWeight(sets[i].kg, unit) : undefined));
    i += n;
  }
  return out.join('\n');
}

export function formatTonnage(kg: number, unit: Unit) {
  if (unit === 'lb') {
    const lb = kg / 0.45359237;
    return lb >= 10000 ? `${formatNumber(lb / 1000, 1)}k lb` : `${Math.round(lb)} lb`;
  }
  return kg >= 1000 ? `${formatNumber(kg / 1000, 2)} t` : `${Math.round(kg)} kg`;
}
