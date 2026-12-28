import { describe, expect, test } from '@jest/globals';
import { buildTailored, type TailorAnswers } from '../src/lib/tailor';
import { routineScheme } from '../src/data/warmupDrills';
import { effectivePercent, fillMissingWeights, newPlan, missingMaxes, planFinished, planWeek, workoutFromDay } from '../src/lib/training';
import { EMPTY_TRAINING } from '../src/lib/training';
import type { TrainingPlan } from '../src/lib/types';

const plan = (p: Partial<TrainingPlan>) => newPlan({ startDate: '2026-11-02', ...p });
const answers: TailorAnswers = {
  goal: 'total',
  level: 'mid',
  gender: 'M',
  age: 28,
  heightCm: 178,
  weightKg: 80,
  weekdays: [0, 2, 4],
  minutes: 60,
  maxes: { snatch: 80, clean_jerk: 100, back_squat: 140, front_squat: 120 },
  weak: 'none',
  sore: 'none',
};
const monday = new Date('2026-11-02T12:00:00');
const pct = (value: number) => ({ type: 'percent' as const, value, of: 'snatch' });

describe('Konec plánu', () => {
  test('po posledním týdnu zůstane plán na posledním týdnu a procenta nerostou', () => {
    const p = plan({ weeks: 4, weeklyIncrementPct: 2.5 });
    const week = (iso: string) => planWeek(p, new Date(`${iso}T12:00:00`));
    expect([week('2026-11-02'), week('2026-11-24'), week('2027-01-20')]).toEqual([1, 4, 4]);
    expect(effectivePercent(pct(70), p, 4)).toBe(77.5);
    expect(effectivePercent(pct(70), p, 12)).toBe(77.5);
    expect(planFinished(p, new Date('2026-11-29T12:00:00'))).toBe(false);
    expect(planFinished(p, new Date('2026-11-30T12:00:00'))).toBe(true);
  });

  test('plán bez délky běží dál', () => {
    const p = plan({ weeks: null, weeklyIncrementPct: 1 });
    expect(planWeek(p, new Date('2027-01-20T12:00:00'))).toBe(12);
    expect(effectivePercent(pct(70), p, 12)).toBe(81);
    expect(planFinished(p, new Date('2027-01-20T12:00:00'))).toBe(false);
  });

  test('příprava na závod: soutěžní cviky nikdy přes 100 % a poslední týden nejvýš 75 %', () => {
    const p = plan(buildTailored({ ...answers, level: 'pro', goal: 'competition', weeksToMeet: 5 }, 'cs', monday).plan);
    const loads = p.days.flatMap((d) => d.exercises.flatMap((e) => e.schemes.map((s) => ({ id: e.exerciseId, load: s.load })))).filter((l) => l.load.type === 'percent');
    for (let w = 1; w <= 5; w++)
      for (const l of loads.filter((x) => ['snatch', 'clean_jerk'].includes(x.id)))
        expect(effectivePercent(l.load, p, w)!).toBeLessThanOrEqual(100);
    for (const w of [6, 9]) for (const l of loads) expect(effectivePercent(l.load, p, w)!).toBeLessThanOrEqual(75);
  });
});

describe('Chybějící maxima', () => {
  const p = plan(buildTailored(answers, 'cs', monday).plan);
  const day = p.days[0];

  test('najde cviky bez maxima, každý jen jednou', () => {
    expect(missingMaxes(day, {})).toEqual(['snatch', 'back_squat']);
    expect(missingMaxes(day, { snatch: 80, back_squat: 120 })).toEqual([]);
  });

  test('po zadání maxima doplní jen prázdné a neodškrtnuté nástupy', () => {
    const empty = workoutFromDay(day, p, EMPTY_TRAINING, 1, new Date('2026-11-02T12:00:00'));
    empty[0].sets[0] = { reps: 2, kg: 50, done: false };
    empty[0].sets[1] = { reps: 2, kg: 0, done: true };
    const planned = workoutFromDay(day, p, { ...EMPTY_TRAINING, maxes: { snatch: 100 } }, 1, new Date('2026-11-02T12:00:00'));
    const filled = fillMissingWeights(empty, planned);
    expect(filled[0].sets.map((s) => s.kg)).toEqual([50, 0, 72, 72, 72]);
    expect(filled[2].sets.every((s) => s.kg === 0)).toBe(true);
  });
});

test('rozpis položky rozcvičky nikdy nekončí křížkem', () => {
  expect([routineScheme(1, 1, 'cs'), routineScheme(2, 1, 'cs'), routineScheme(2, 10, 'cs')]).toEqual(['', '2 nástupy', '2 × 10']);
});
