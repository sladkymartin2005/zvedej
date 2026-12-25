import { describe, expect, test } from '@jest/globals';
import { setGroups } from '../src/lib/training';

const set = (reps: number, kg: number, more = {}) => ({ reps, kg, done: true, ...more });

describe('Souhrn nástupů cviku', () => {
  test('stejné nástupy za sebou spojí a drží pořadí', () => {
    expect(setGroups([set(2, 70), set(2, 70), set(1, 80), set(2, 70)])).toEqual([
      { count: 2, reps: 2, kg: 70, failed: false },
      { count: 1, reps: 1, kg: 80, failed: false },
      { count: 1, reps: 2, kg: 70, failed: false },
    ]);
  });

  test('neúspěšný pokus zůstane zvlášť, nástup bez pokusu se vynechá', () => {
    expect(setGroups([set(1, 90), set(1, 90, { done: false, failed: true }), set(1, 90, { done: false })])).toEqual([
      { count: 1, reps: 1, kg: 90, failed: false },
      { count: 1, reps: 1, kg: 90, failed: true },
    ]);
  });
});
