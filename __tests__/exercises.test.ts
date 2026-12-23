import { describe, expect, test } from '@jest/globals';
import { CATALOG, EXERCISES, exerciseName, getExercise, maxName } from '../src/data/exercises';
import { matchExercise } from '../src/lib/quickLog';

const names = CATALOG.map((e) => e.name.cs);

describe('Seznam cviků', () => {
  test('nabízí nové a přejmenované cviky', () => {
    for (const n of [
      'Trh technický',
      'Trh od kolen',
      'Trh od bérců',
      'Spády',
      'Trhový výtah',
      'Nadhoz technický',
      'Nadhoz do polodřepu',
      'Nadhozový výtah',
      'Přemístění od kolen',
      'Výrazový tah',
      'Dřep do sedu',
      'Dřep s pauzou',
    ])
      expect(names).toContain(n);
  });

  test('odebrané cviky nenabízí, ale starší tréninky mají dál jejich název', () => {
    for (const n of ['Trhový tah', 'Nadhozový tah', 'Dřep s výdrží', 'Trhový vysoký tah']) expect(names).not.toContain(n);
    expect(exerciseName('snatch_pull', 'cs')).toBe('Trhový tah');
    expect(exerciseName('clean_pull', 'cs')).toBe('Nadhozový tah');
  });

  test('id ani názvy se neopakují a procenta vedou na existující cvik', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const l of ['cs', 'en', 'sk'] as const) expect(new Set(EXERCISES.map((e) => e.name[l])).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) expect(getExercise(e.pctOf)).toBeDefined();
  });

  test('maximum se jmenuje Trh a Nadhoz, i když cvik je technický', () => {
    expect([maxName('snatch', 'cs'), maxName('clean_jerk', 'cs')]).toEqual(['Trh', 'Nadhoz']);
    expect(maxName('back_squat', 'cs')).toBe('Dřep vzadu');
    expect(maxName('x', 'cs', [{ id: 'x', name: 'Můj cvik' }])).toBe('Můj cvik');
  });

  test('rychlý zápis zná krátké, nové i staré názvy', () => {
    const cases: [string, string][] = [
      ['Trh', 'snatch'],
      ['Trh technicky', 'snatch'],
      ['Nadhoz', 'clean_jerk'],
      ['Nadhoz technický', 'clean_jerk'],
      ['Nadhoz do polodřepu', 'power_clean_jerk'],
      ['Trh od kolen', 'knee_snatch'],
      ['Trh od bérců', 'shin_snatch'],
      ['Přemístění', 'clean'],
      ['Přemístění od kolen', 'knee_clean'],
      ['Spády', 'snatch_balance'],
      ['Snatch balance', 'snatch_balance'],
      ['Trhový výtah', 'snatch_high_pull'],
      ['Trhový vysoký tah', 'snatch_high_pull'],
      ['Nadhozový výtah', 'clean_high_pull'],
      ['Výraz', 'jerk'],
      ['Výrazový tah', 'jerk_drive'],
      ['Dřep', 'back_squat'],
      ['Dřep do sedu', 'box_squat'],
      ['Dřep s pauzou', 'pause_squat'],
      ['Dřep s výdrží', 'pause_squat'],
    ];
    expect(cases.map(([q]) => [q, matchExercise(q)])).toEqual(cases);
  });
});
