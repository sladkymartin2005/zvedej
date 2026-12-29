import { describe, expect, test } from '@jest/globals';
import { buildTailored, type TailorAnswers } from '../src/lib/tailor';
import { routineScheme } from '../src/data/warmupDrills';
import { effectivePercent, fillMissingWeights, newPlan, missingMaxes, planFinished, plannedPct, planWeek, schemeAt, workoutFromDay } from '../src/lib/training';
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
  weak: [],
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

  test('příprava na závod: zdvihy nikdy přes 100 % a v týdnu závodu každý trénink lehčí', () => {
    const p = plan(buildTailored({ ...answers, level: 'pro', goal: 'competition', weeksToMeet: 5 }, 'cs', monday).plan);
    const top = (w: number, i: number) =>
      Math.max(...p.days[i].exercises.flatMap((e) => e.schemes.map((s) => schemeAt(s, p, w).pct ?? 0)));
    const lifts = p.days.flatMap((d) => d.exercises.filter((e) => ['snatch', 'clean_jerk'].includes(e.exerciseId)).flatMap((e) => e.schemes));
    for (let w = 1; w <= 6; w++) for (const s of lifts) expect(schemeAt(s, p, w).pct!).toBeLessThan(100);
    for (const w of [6, 9]) [84, 75, 60].forEach((max, i) => expect(top(w, i)).toBeLessThanOrEqual(max));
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
    expect(filled[0].sets.map((s) => s.kg)).toEqual([50, 0, 75, 75, 75]);
    expect(filled[2].sets.every((s) => s.kg === 0)).toBe(true);
  });
});

test('rozpis položky rozcvičky nikdy nekončí křížkem', () => {
  expect([routineScheme(1, 1, 'cs'), routineScheme(2, 1, 'cs'), routineScheme(2, 10, 'cs')]).toEqual(['', '2 nástupy', '2 × 10']);
});

describe('Procenta u nástupu v probíhajícím tréninku', () => {
  const day = {
    id: 'd',
    name: 'Trh',
    weekdays: [0],
    exercises: [
      {
        id: 'e',
        exerciseId: 'snatch',
        schemes: [
          { id: 'a', sets: 2, reps: 2, load: pct(75) },
          { id: 'b', sets: 1, reps: 1, load: pct(80) },
        ],
      },
      { id: 'f', exerciseId: 'back_squat', schemes: [{ id: 'c', sets: 1, reps: 5, load: { type: 'kg' as const, value: 60 } }] },
    ],
  };
  const p = plan({ weeks: 4, weeklyIncrementPct: 2.5, days: [day] });
  const data = { ...EMPTY_TRAINING, maxes: { snatch: 80 } };
  const of = (exerciseId: string, reps: number, kg: number, date = monday) =>
    plannedPct({ exerciseId }, { reps, kg }, day, p, data, 1, date);

  test('ukáže procento, ze kterého váha vznikla, i v dalším týdnu', () => {
    expect([of('snatch', 2, 60), of('snatch', 1, 64)]).toEqual([75, 80]);
    expect(of('snatch', 2, 62, new Date('2026-11-09T12:00:00'))).toBe(77.5);
  });

  test('změněná váha a váha zadaná v kilech procento nemají', () => {
    expect([of('snatch', 2, 61), of('back_squat', 5, 60)]).toEqual([null, null]);
  });
});
