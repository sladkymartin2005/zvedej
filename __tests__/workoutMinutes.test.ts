import { describe, expect, test } from '@jest/globals';
import { lastActivity, workoutMinutes } from '../src/lib/training';

const at = (hhmm: string, day = 24) => `2026-12-${day}T${hhmm}:00.000Z`;
const now = (hhmm: string, day = 24) => new Date(at(hhmm, day)).getTime();

describe('Délka tréninku', () => {
  test('běžný konec: počítá se až do dokončení', () => {
    expect(workoutMinutes({ startedAt: at('17:00'), lastAt: at('18:10') }, now('18:20'))).toBe(80);
  });
  test('zapomenutý trénink skončí poslední sérií, ne druhý den ráno', () => {
    expect(workoutMinutes({ startedAt: at('17:00'), lastAt: at('18:10') }, now('08:00', 25))).toBe(70);
  });
  test('úprava zapomenutého tréninku až druhý den ho neprodlouží', () => {
    const w = { startedAt: at('17:00'), lastAt: at('18:10') };
    expect(lastActivity(w, now('18:15'))).toBe(at('18:15'));
    expect(lastActivity(w, now('08:00', 25))).toBe(at('18:10'));
  });
  test('nejméně jedna minuta, i když se jen zapisuje zpětně', () => {
    expect(workoutMinutes({ startedAt: at('17:00'), lastAt: at('17:00') }, now('17:00'))).toBe(1);
    expect(workoutMinutes({ startedAt: at('17:00'), notStarted: true }, now('19:00'))).toBe(1);
  });
  test('trénink rozdělaný ve starší verzi aplikace se počítá jako dřív', () => {
    expect(workoutMinutes({ startedAt: at('17:00') }, now('18:30'))).toBe(90);
  });
});
