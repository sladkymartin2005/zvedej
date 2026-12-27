import { describe, expect, test } from '@jest/globals';
import { DICTS, goalDone } from '../src/lib/i18n';

describe('Překlady', () => {
  const cs = Object.keys(DICTS.cs).sort();
  test.each(['en', 'sk'] as const)('%s má všechny klíče jako čeština', (lang) => {
    const keys = Object.keys(DICTS[lang]);
    expect(cs.filter((k) => !keys.includes(k))).toEqual([]);
  });
  test('žádný prázdný text', () => {
    for (const lang of ['cs', 'en', 'sk'] as const)
      for (const [k, v] of Object.entries(DICTS[lang])) if (!String(v).trim()) throw new Error(`${lang}: ${k}`);
  });
  test('stejné proměnné {name} ve všech jazycích', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
    for (const k of cs) {
      const c = vars(String((DICTS.cs as Record<string, string>)[k]));
      for (const lang of ['en', 'sk'] as const) {
        const v = (DICTS[lang] as Record<string, string>)[k];
        if (v !== undefined && vars(String(v)) !== c) throw new Error(`${lang}: ${k} (${vars(String(v))} ≠ ${c})`);
      }
    }
  });
  test('splněný týdenní cíl', () => {
    expect(goalDone('cs', 3, 3)).toBe('3 tréninky ze 3');
    expect(goalDone('cs', 5, 5)).toBe('5 tréninků z 5');
    expect(goalDone('sk', 4, 4)).toBe('4 tréningy zo 4');
    expect(goalDone('en', 1, 1)).toBe('1 of 1 workout');
    expect(goalDone('cs', 4, 3)).toBe('4 tréninky');
  });
});
