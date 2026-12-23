import { describe, expect, test } from '@jest/globals';
import { newPlan } from '../src/data/templates';
import { activePlan, continuedPlan, effectivePercent, EMPTY_TRAINING, mergeTraining, planWeek, withActivePlan, withArchivedPlan, withPlanFrom } from '../src/lib/training';
import type { TrainingData, TrainingPlan } from '../src/lib/types';

const day = (value: number) => ({
  id: `d${value}`,
  name: 'Pondělí',
  weekdays: [0],
  exercises: [
    {
      id: 'e1',
      exerciseId: 'snatch',
      schemes: [{ id: 's1', sets: 3, reps: 2, load: { type: 'percent' as const, value, of: 'snatch' } }],
    },
  ],
});
const plan = (p: Partial<TrainingPlan>) => newPlan({ id: 'a', status: 'active', startDate: '2026-11-02', days: [day(70)], ...p });
const data = (...plans: TrainingPlan[]): TrainingData => ({ ...EMPTY_TRAINING, plans });
const at = (iso: string) => new Date(`${iso}T12:00:00`);
const pctOf = (p: TrainingPlan, iso: string) => effectivePercent(p.days[0].exercises[0].schemes[0].load, p, planWeek(p, at(iso)));

describe('Spuštění plánu', () => {
  test('nový plán od příštího pondělí nechá dnešní plán doběhnout do neděle', () => {
    const d = withActivePlan(data(plan({}), plan({ id: 'b', status: 'draft', startDate: '2026-11-16' })), 'b', '2026-11-11');
    expect(activePlan(d, '2026-11-11')?.id).toBe('a');
    expect(activePlan(d, '2026-11-15')?.id).toBe('a');
    expect(activePlan(d, '2026-11-16')?.id).toBe('b');
  });
  test('plán spuštěný dnes nahradí předchozí hned', () => {
    const d = withActivePlan(data(plan({}), plan({ id: 'b', status: 'draft', startDate: '2026-11-01' })), 'b', '2026-11-11');
    expect(activePlan(d, '2026-11-11')?.id).toBe('b');
    expect(d.plans.find((p) => p.id === 'b')?.startDate).toBe('2026-11-11');
    expect(d.plans.find((p) => p.id === 'a')).toMatchObject({ status: 'archived', endDate: '2026-11-10' });
  });
  test('datum v minulosti vybrané v průvodci platí (plán už běží třetí týden)', () => {
    const d = withActivePlan(data(plan({ id: 'b', status: 'draft', startDate: '2026-10-26' })), 'b', '2026-11-11', '2026-10-26');
    expect(planWeek(activePlan(d, '2026-11-11')!, at('2026-11-11'))).toBe(3);
  });
});

describe('Změna plánu od příštího týdne', () => {
  test('úpravy jsou jen v kopii, tenhle týden platí původní plán', () => {
    const edited = plan({ days: [day(80)] });
    const { data: d, id } = withPlanFrom(data(plan({})), edited, '2026-11-16');
    expect(pctOf(activePlan(d, '2026-11-15')!, '2026-11-15')).toBe(70);
    const next = activePlan(d, '2026-11-16')!;
    expect(next.id).toBe(id);
    expect(pctOf(next, '2026-11-16')).toBe(80);
  });
  test('kopie naváže na rozběhnutý blok: procenta ani konec se nevrátí na začátek', () => {
    const p = plan({ weeks: 6, weeklyIncrementPct: 2, lastWeekMaxPct: 60 });
    const next = continuedPlan(p, '2026-11-16');
    for (const iso of ['2026-11-16', '2026-11-25', '2026-12-08', '2026-12-30']) expect(pctOf(next, iso)).toBe(pctOf(p, iso));
    expect(next.weeks).toBe(4);
  });
  test('dokončený blok začne znovu od prvního týdne', () => {
    const next = continuedPlan(plan({ weeks: 2, weeklyIncrementPct: 5 }), '2026-12-07');
    expect(next.weeks).toBe(2);
    expect(pctOf(next, '2026-12-07')).toBe(70);
  });
});

test('archivace plánu se neztratí, když má druhé zařízení novější jiná data', () => {
  const base = data(plan({ updatedAt: '2026-11-02T08:00:00.000Z' }));
  const phone = { ...withArchivedPlan(base, 'a', '2026-11-11'), updatedAt: '2026-11-11T08:00:00.000Z' };
  const tablet = { ...base, maxes: { snatch: 100 }, updatedAt: '2026-11-11T09:00:00.000Z' };
  for (const m of [mergeTraining(phone, tablet), mergeTraining(tablet, phone)]) {
    expect(m.plans[0].status).toBe('archived');
    expect(m.maxes.snatch).toBe(100);
  }
});
