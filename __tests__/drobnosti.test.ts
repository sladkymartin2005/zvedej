import { describe, expect, test } from '@jest/globals';
import { formatSet } from '../src/components/training/format';
import { startsDay } from '../src/lib/chatMessages';
import { chatDay } from '../src/lib/date';
import { daysAgo, DICTS } from '../src/lib/i18n';
import { exerciseSuggestion } from '../src/lib/suggest';
import { defaultScheme, firstSet, labelWeek } from '../src/lib/training';
import type { Message, TrainingData, TrainingPlan, WorkoutLog } from '../src/lib/types';
import { editedKg } from '../src/lib/units';

const empty: TrainingData = { version: 1, plans: [], logs: [], maxes: {}, customExercises: [], updatedAt: '' };
const log = (exerciseId: string, kg: number, over: Partial<WorkoutLog> = {}): WorkoutLog => ({
  id: 'l',
  date: '2026-11-20',
  planId: null,
  dayId: null,
  title: '',
  createdAt: '2026-11-20T10:00:00Z',
  exercises: [{ id: 'x', exerciseId, sets: [{ reps: 2, kg, done: true }] }],
  ...over,
});

describe('úprava nástupu', () => {
  test('nezměněná váha zůstane přesná, i když ji kolečko ukazuje v celých číslech', () => {
    expect(editedKg(62.5, 63, 'kg')).toBe(62.5);
    expect(editedKg(82.5, 182, 'lb')).toBe(82.5);
    expect(editedKg(62.5, 64, 'kg')).toBe(64);
  });
  test('bez zátěže se nepíše 0 kg', () => {
    expect(formatSet(10, 0, 'kg')).toBe('10×');
    expect(formatSet(3, 80, 'kg')).toBe('3 × 80 kg');
  });
});

describe('výchozí hodnoty nového cviku', () => {
  test('cvik s vlastní vahou začíná bez zátěže, činka s prázdnou osou', () => {
    expect(firstSet(empty, 'pullups')).toMatchObject({ reps: 10, kg: 0 });
    expect(firstSet(empty, 'snatch')).toMatchObject({ reps: 3, kg: 20 });
    expect(firstSet({ ...empty, logs: [log('pullups', 10)] }, 'pullups').kg).toBe(10);
  });
  test('do plánu se cvik s vlastní vahou nepřidá v procentech', () => {
    expect(defaultScheme('pullups').load).toEqual({ type: 'none' });
    expect(defaultScheme('snatch').load).toEqual({ type: 'percent', value: 70, of: 'snatch' });
  });
});

test('procenta v konceptu a archivu ukazují první týden, v běžícím plánu ten dnešní', () => {
  const p = { status: 'active', startDate: '2026-12-14', endDate: null } as TrainingPlan;
  const now = new Date(2026, 11, 28);
  expect(labelWeek(p, now)).toBe(3);
  expect(labelWeek({ ...p, status: 'draft' }, now)).toBe(1);
  expect(labelWeek({ ...p, status: 'archived' }, now)).toBe(1);
});

test('trénink označený „tak akorát“ se nebere jako lehký, ani když má RPE 7', () => {
  const today = { id: 't', exerciseId: 'snatch', sets: [{ reps: 2, kg: 80, done: false }] };
  const at = (over: Partial<WorkoutLog>) => exerciseSuggestion({ ...empty, logs: [log('snatch', 80, over)] }, today, '2026-11-25');
  expect(at({ rpe: 7, feeling: 'ok' })).toBeNull();
  expect(at({ rpe: 7 })?.kind).toBe('up');
});

describe('dny ve zprávách', () => {
  const m = (createdAt: string) => ({ id: createdAt, createdAt }) as Message;
  test('den se píše nad první zprávou dne', () => {
    const a = m(new Date(2026, 11, 27, 23, 59).toISOString());
    const b = m(new Date(2026, 11, 28, 0, 1).toISOString());
    expect(startsDay(a)).toBe(true);
    expect(startsDay(b, a)).toBe(true);
    expect(startsDay(m(new Date(2026, 11, 28, 9).toISOString()), b)).toBe(false);
  });
  test('dnes, včera, letos bez roku, jindy s rokem', () => {
    const now = new Date(2026, 11, 28, 12);
    const words = { today: 'Dnes', yesterday: 'Včera' };
    const at = (...d: [number, number, number]) => chatDay(new Date(...d, 10).toISOString(), 'cs-CZ', words, now);
    expect(at(2026, 11, 28)).toBe('Dnes');
    expect(at(2026, 11, 27)).toBe('Včera');
    expect(at(2026, 11, 21)).toBe('Pondělí 21. prosince');
    expect(at(2025, 11, 21)).toMatch(/2025$/);
  });
});

test('před kolika dny se skloňuje', () => {
  expect([1, 2, 10].map((n) => daysAgo('cs', n))).toEqual(['včera', 'před 2 dny', 'před 10 dny']);
  expect([1, 10].map((n) => daysAgo('sk', n))).toEqual(['včera', 'pred 10 dňami']);
  expect([1, 10].map((n) => daysAgo('en', n))).toEqual(['yesterday', '10 days ago']);
});

test('texty nepoužívají tvary jako „nahlásil(a)“', () => {
  for (const lang of ['cs', 'sk'] as const)
    expect(Object.entries(DICTS[lang]).filter(([, v]) => /\p{L}\(a\)/u.test(v))).toEqual([]);
});
