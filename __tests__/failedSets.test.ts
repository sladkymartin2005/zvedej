import { describe, expect, test } from '@jest/globals';
import { adjustUndone } from '../src/lib/suggest';
import {
  bestKg,
  fillMissingWeights,
  isLogged,
  logAttempts,
  logSetCount,
  logTonnage,
  successRate,
  withResult,
} from '../src/lib/training';
import type { LoggedExercise, LoggedSet, WorkoutLog } from '../src/lib/types';

const set: LoggedSet = { reps: 2, kg: 80, done: false };
const ok = withResult(set, 'done');
const miss = withResult({ ...set, kg: 90 }, 'failed');
const ex: LoggedExercise = { id: 'e', exerciseId: 'snatch', sets: [ok, miss, set] };
const log: WorkoutLog = { id: 'l', date: '2026-12-25', planId: null, dayId: null, title: 'T', exercises: [ex], createdAt: '' };

describe('neúspěšné pokusy', () => {
  test('výsledek jde přepnout i zrušit', () => {
    expect(miss).toEqual({ reps: 2, kg: 90, done: false, failed: true });
    expect(withResult(miss, 'done')).toStrictEqual({ reps: 2, kg: 90, done: true });
    expect(withResult(miss, null)).toStrictEqual({ reps: 2, kg: 90, done: false });
    expect([ok, miss, set].map(isLogged)).toEqual([true, true, false]);
  });

  test('nepočítají se do tonáže, nástupů ani rekordu', () => {
    expect(logTonnage(log)).toBe(160);
    expect(logSetCount(log)).toBe(1);
    expect(bestKg(log, 'snatch')).toBe(80);
  });

  test('úspěšnost počítá jen nástupy s pokusem', () => {
    expect(logAttempts(log)).toEqual([true, false]);
    expect(successRate(logAttempts(log))).toBe(50);
    expect(successRate([])).toBeNull();
    expect(successRate([true, true])).toBe(100);
    expect(successRate([false])).toBe(0);
    // jeden nepovedený z tří set se nesmí zaokrouhlit na 100
    expect(successRate([false, ...Array<boolean>(299).fill(true)])).toBe(99);
  });

  test('hromadné úpravy vah je nechají být', () => {
    expect(adjustUndone(ex, (kg) => kg - 5).sets.map((s) => s.kg)).toEqual([80, 90, 75]);
    const empty = { ...ex, sets: [withResult({ ...set, kg: 0 }, 'failed'), { ...set, kg: 0 }] };
    expect(fillMissingWeights([empty], [ex])[0].sets.map((s) => s.kg)).toEqual([0, 90]);
  });
});
