import { describe, expect, test } from '@jest/globals';
import { exerciseName } from '../src/data/exercises';
import { logToText, matchExercise, parseQuickLog } from '../src/lib/quickLog';
import type { WorkoutLog } from '../src/lib/types';

const sets = (s: { reps: number; kg: number }[]) => s.map((x) => `${x.reps}x${x.kg}`).join(' ');

describe('Rychlý zápis tréninku', () => {
  test('váha x opakování x nástupy a další skupina za čárkou', () => {
    const [p] = parseQuickLog('Trh 70x2x3, 75x2');
    expect(p.exerciseId).toBe('snatch');
    expect(sets(p.sets)).toBe('2x70 2x70 2x70 2x75');
  });
  test('nástupy x opakování a váha zvlášť', () => {
    const [p] = parseQuickLog('Dřep 5x5 100');
    expect(p.exerciseId).toBe('back_squat');
    expect(p.sets).toHaveLength(5);
    expect(p.sets[0]).toEqual({ reps: 5, kg: 100, done: true });
  });
  test('procenta z maxima', () => {
    const [p] = parseQuickLog('Nadhoz 3x1@85%', [], { clean_jerk: 120 });
    expect(sets(p.sets)).toBe('1x102 1x102 1x102');
  });
  test('procenta z maxima jdou napsat i bez zavináče', () => {
    const [p] = parseQuickLog('Nadhoz 3x1 85%', [], { clean_jerk: 120 });
    expect(sets(p.sets)).toBe('1x102 1x102 1x102');
    expect(parseQuickLog('Nadhoz 3x1 85 %')[0].error).toBe('noMax');
  });
  test('procenta bez maxima = srozumitelná chyba', () => {
    expect(parseQuickLog('Nadhoz 3x1@85%')[0].error).toBe('noMax');
  });
  test('bez zátěže', () => {
    expect(sets(parseQuickLog('Shyby 3x10')[0].sets)).toBe('10x0 10x0 10x0');
  });
  test('víc než 20 opakování bez zátěže podle nápovědy', () => {
    expect(sets(parseQuickLog('Shyby 3x25 0 kg')[0].sets)).toBe('25x0 25x0 25x0');
  });
  test('kg kdekoli a desetinná čárka', () => {
    expect(sets(parseQuickLog('přední dřep 82,5 kg 2x3')[0].sets)).toBe('3x82.5 3x82.5');
  });
  test('skupiny oddělené mezerou', () => {
    expect(sets(parseQuickLog('Trhový tah 90x3 95x3 100x2')[0].sets)).toBe('3x90 3x95 2x100');
  });
  test('neznámý cvik = vlastní, řádek bez čísel = chyba', () => {
    const r = parseQuickLog('Kettlebell swing 3x15 24\nnějaký text');
    expect(r[0].exerciseId).toBeNull();
    expect(r[0].sets).toHaveLength(3);
    expect(r[1].error).toBe('noSets');
  });
  test('zkratky a hovorové názvy', () => {
    expect(matchExercise('benč')).toBe('bench_press');
    expect(matchExercise('mrtvák')).toBe('deadlift');
    expect(matchExercise('Trh z visu')).toBe('hang_snatch');
  });
  test('desetinná čárka bez „kg“ zůstane součástí váhy', () => {
    expect(sets(parseQuickLog('Trh 82,5x2x3')[0].sets)).toBe('2x82.5 2x82.5 2x82.5');
    expect(sets(parseQuickLog('Trh 82,5x2, 87,5x1')[0].sets)).toBe('2x82.5 1x87.5');
    // čárka mezi dvěma skupinami oddělovačem zůstává, i bez mezery
    expect(sets(parseQuickLog('Trh 70x2,75x2')[0].sets)).toBe('2x70 2x75');
  });
  test('v librách se čísla berou jako libry, napsané „kg“ jako kila', () => {
    const [p] = parseQuickLog('Snatch 154x2', [], {}, 'lb');
    expect(p.sets[0].kg).toBeCloseTo(69.85, 2);
    expect(parseQuickLog('Snatch 154 lb x2', [], {}, 'kg')[0].sets[0].kg).toBeCloseTo(69.85, 2);
    expect(parseQuickLog('Snatch 70 kg x2', [], {}, 'lb')[0].sets[0]).toEqual({ reps: 2, kg: 70, done: true });
    // procenta se počítají z maxima v kilech, na jednotce nezávisí
    expect(sets(parseQuickLog('Snatch 1x1@80%', [], { snatch: 100 }, 'lb')[0].sets)).toBe('1x80');
  });
  test.each(['kg', 'lb'] as const)('poslední trénink převedený na text a zpět je stejný (%s)', (unit) => {
    const ex = (exerciseId: string, list: [number, number, boolean?][]) => ({
      id: exerciseId,
      exerciseId,
      sets: list.map(([reps, kg, done = true]) => ({ reps, kg, done })),
    });
    const exercises = [
      ex('snatch', [[2, 70], [2, 70], [1, 82.5]]),
      ex('back_ext', [[25, 0], [25, 0], [25, 0]]), // víc než 20 opakování bez zátěže
      ex('strict_press', [[10, 15]]), // lehčí než prázdná osa
      ex('pullups', [[10, 0], [8, 0], [8, 5, false]]), // neodškrtnutá série se nepočítá
    ];
    const text = logToText({ exercises } as WorkoutLog, (e) => exerciseName(e.exerciseId, 'cs', []), unit);
    const back = parseQuickLog(text, [], {}, unit);
    expect(back.map((p) => p.exerciseId)).toEqual(exercises.map((e) => e.exerciseId));
    back.forEach((p, i) => {
      const want = exercises[i].sets.filter((s) => s.done);
      expect(p.sets.map((s) => s.reps)).toEqual(want.map((s) => s.reps));
      p.sets.forEach((s, k) => expect(s.kg).toBeCloseTo(want[k].kg, 1));
    });
  });
  test('vlastní cvik se jménem bez písmen nespolkne všechny neznámé', () => {
    expect(matchExercise('kotrmelce', [{ id: 'x', name: '!!!' }])).toBeNull();
  });
});
