import { describe, expect, test } from '@jest/globals';
import { CATALOG } from '../src/data/exercises';
import { TEMPLATES } from '../src/data/templates';
import { recommendTemplate } from '../src/lib/recommend';

const beginner = TEMPLATES.filter((t) => t.level === 'beginner');
const inLibrary = TEMPLATES.filter((t) => t.level !== 'advanced');

describe('Knihovna plánů', () => {
  test('začátečník má plány na 2, 3 a 4 tréninky týdně', () => {
    expect(beginner.map((t) => t.build('cs').days.length)).toEqual([2, 3, 4]);
  });

  test('začátečnické plány nepoužívají procenta, RPE ani délku bloku', () => {
    for (const t of beginner) {
      const p = t.build('cs');
      expect(p.weeks).toBeUndefined();
      for (const s of p.days.flatMap((d) => d.exercises.flatMap((e) => e.schemes))) expect(s.load.type).toBe('none');
    }
  });

  test('v názvech a popisech v knihovně nejsou délky bloků', () => {
    const length = /\d+[ -](týd|týž|week)|týdenní|týždňov/i;
    for (const t of inLibrary)
      for (const l of ['cs', 'en', 'sk'] as const) expect(`${t.build(l).name} ${t.desc(l)}`).not.toMatch(length);
  });

  test('všechny cviky jsou v aktuálním seznamu a dny v týdnu se neopakují', () => {
    const ids = new Set(CATALOG.map((e) => e.id));
    for (const t of TEMPLATES) {
      const { days } = t.build('cs');
      for (const e of days.flatMap((d) => d.exercises)) expect(ids).toContain(e.exerciseId);
      const wd = days.flatMap((d) => d.weekdays);
      expect(new Set(wd).size).toBe(wd.length);
    }
  });

  test('průvodce začátečníkovi doporučí plán podle počtu tréninků', () => {
    const rec = (perWeek: 2 | 3 | 4) => recommendTemplate({ exp: 'new', perWeek, goal: 'strength', knowsMaxes: false });
    expect([rec(2), rec(3), rec(4)]).toEqual(['beginner2', 'beginner3', 'beginner4']);
  });

  test('průvodce vždy doporučí existující plán', () => {
    for (const exp of ['new', 'mid', 'pro'] as const)
      for (const perWeek of [2, 3, 4, 5] as const)
        for (const goal of ['general', 'technique', 'strength', 'competition'] as const)
          for (const knowsMaxes of [true, false])
            expect(TEMPLATES.map((t) => t.id)).toContain(recommendTemplate({ exp, perWeek, goal, knowsMaxes }));
  });
});
