import { describe, expect, test } from '@jest/globals';
import { chartLifts } from '../src/lib/coach';
import { maxLiftIds } from '../src/lib/training';
import type { TrainingData, WorkoutLog } from '../src/lib/types';

const log = (...ids: string[]): WorkoutLog => ({
  id: ids.join('-'),
  date: '2026-12-20',
  planId: null,
  dayId: null,
  title: 'T',
  createdAt: '2026-12-20T10:00:00.000Z',
  exercises: ids.map((id) => ({ id: `e-${id}`, exerciseId: id, sets: [{ reps: 1, kg: 60, done: true }] })),
});
const data = (d: Partial<TrainingData>): TrainingData => ({
  version: 1,
  plans: [],
  logs: [],
  maxes: {},
  customExercises: [],
  updatedAt: '2026-12-20T00:00:00.000Z',
  ...d,
});

describe('cviky v grafu vývoje maxim', () => {
  test('cvik z tréninku, který není v Moje maxima, se v pokroku neukáže', () => {
    const d = data({ logs: [log('clean_deadlift', 'knee_snatch', 'clean_jerk', 'other')], maxes: { snatch: 80 } });
    expect(chartLifts(d)).toEqual(['snatch', 'clean_jerk']);
  });
  test('po přidání do Moje maxima se cvik ukáže i bez hodnoty, když je v deníku', () => {
    expect(chartLifts(data({ logs: [log('knee_snatch')], maxLifts: ['knee_snatch', 'hip_thrust'] }))).toEqual(['knee_snatch']);
  });
  test('vždy jen cviky z Moje maxima, ve stejném pořadí', () => {
    const d = data({
      logs: [log('bench_press', 'deadlift')],
      maxes: { bench_press: 90, back_squat: 120 },
      maxLifts: ['bench_press'],
    });
    expect(chartLifts(d)).toEqual(maxLiftIds(d).filter((id) => ['back_squat', 'deadlift', 'bench_press'].includes(id)));
  });
});
