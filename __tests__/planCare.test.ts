import { describe, expect, test } from '@jest/globals';
import { CATALOG } from '../src/data/exercises';
import { LIFT_RATIO, swapsFor } from '../src/data/swaps';
import { canShorten, nextAnswers, planCare, resumed, reviewBlock, shortened, swapKg, swapped, tuned } from '../src/lib/planCare';
import { blockRoadmap, buildTailored, type TailorAnswers } from '../src/lib/tailor';
import { EMPTY_TRAINING, newPlan, planToShare, planWeek, schemeAt, workoutFromDay } from '../src/lib/training';
import { parseISODate } from '../src/lib/date';
import type { TrainingData, TrainingPlan, WorkoutLog } from '../src/lib/types';

// pondělí 2. 11. 2026, tréninky v pondělí, středu a pátek
const START = '2026-11-02';
const maxes = { snatch: 80, clean_jerk: 100, back_squat: 140, front_squat: 120 };
const me: TailorAnswers = { goal: 'total', level: 'mid', gender: 'M', age: 28, heightCm: 0, weightKg: 80, weekdays: [0, 2, 4], minutes: 60, maxes, weak: [] };
const make = (a: Partial<TailorAnswers> = {}): TrainingPlan => {
  const answers = { ...me, ...a };
  const b = buildTailored(answers, 'cs', parseISODate(START));
  return newPlan({ ...b.plan, tailor: answers, startDate: START, status: 'active' });
};
const log = (p: TrainingPlan, date: string, x: { failed?: number; feeling?: WorkoutLog['feeling'] } = {}): WorkoutLog => {
  const day = p.days.find((d) => d.weekdays.includes((parseISODate(date).getDay() + 6) % 7)) ?? p.days[0];
  let left = x.failed ?? 0;
  return {
    id: `l${date}`, date, planId: p.id, dayId: day.id, title: day.name, createdAt: `${date}T10:00:00Z`, feeling: x.feeling ?? null,
    exercises: workoutFromDay(day, p, { ...EMPTY_TRAINING, maxes }, 1, parseISODate(date)).map((e) => ({
      ...e,
      sets: e.sets.map((s) => (left-- > 0 ? { ...s, failed: true } : { ...s, done: true })),
    })),
  };
};
const data = (p: TrainingPlan, logs: WorkoutLog[]): TrainingData => ({ ...EMPTY_TRAINING, maxes, plans: [p], logs });
const pct = (p: TrainingPlan, week: number) => schemeAt(p.days[0].exercises[0].schemes[0], p, week).pct!;

describe('Péče o plán', () => {
  test('první den a běžný týden nic nenabízí', () => {
    const p = make();
    expect(planCare(data(p, []), START)).toBeNull();
    expect(planCare(data(p, [log(p, START)]), '2026-11-04')).toBeNull();
  });

  test('vynechaný trénink se nabídne, dokud se o něm nerozhodne', () => {
    const p = make();
    const d = data(p, [log(p, START)]);
    expect(planCare(d, '2026-11-05')).toMatchObject({ kind: 'missed', day: { id: p.days[1].id } });
    expect(planCare(data({ ...p, caredAt: '2026-11-05' }, d.logs), '2026-11-05')).toBeNull();
  });

  test('prázdný týden: plán naváže tam, kde skončil, a na přání lehčeji', () => {
    const p = make();
    const d = data(p, [log(p, '2026-11-02'), log(p, '2026-11-04'), log(p, '2026-11-06')]);
    const today = '2026-11-16';
    const care = planCare(d, today);
    expect(care).toEqual({ kind: 'gap', weeks: 1, fixed: false });
    const gap = care as { weeks: number; fixed: boolean };
    const same = resumed(p, gap, false, today);
    expect(planWeek(same, parseISODate(today))).toBe(2);
    expect(pct(same, 2)).toBe(pct(p, 2));
    expect(planCare(data(same, d.logs), today)).toBeNull();
    const easy = resumed(p, gap, true, today);
    expect(pct(easy, 2)).toBe(pct(p, 2) - 10);
    expect(pct(easy, 3)).toBe(pct(p, 3) - 5);
    expect(pct(easy, 4)).toBe(pct(p, 4));
  });

  test('před závodem se plán neposouvá', () => {
    const p = make({ goal: 'competition', weeksToMeet: 6, meetDate: '2026-12-19' });
    const care = planCare(data(p, [log(p, START)]), '2026-11-16');
    expect(care).toEqual({ kind: 'gap', weeks: 1, fixed: true });
    expect(resumed(p, care as { weeks: number; fixed: boolean }, true, '2026-11-16').startDate).toBe(START);
  });

  test('opakované neúspěchy nabídnou ubrat od dalšího týdne, jednou rozhodnuté se neopakuje', () => {
    const p = make();
    const d = data(p, [log(p, '2026-11-02', { failed: 3 }), log(p, '2026-11-04', { failed: 3 })]);
    expect(planCare(d, '2026-11-05')).toEqual({ kind: 'tune', way: 'down', week: 2 });
    const next = tuned(p, 'down', 2, '2026-11-05');
    expect(pct(next, 1)).toBe(pct(p, 1));
    expect(pct(next, 2)).toBe(pct(p, 2) - 5);
    expect(planCare(data(next, d.logs), '2026-11-05')?.kind).not.toBe('tune');
  });

  test('lehké tréninky nabídnou přidat, ale ne mladým, při návratu a před závodem', () => {
    const easy = (a: Partial<TailorAnswers>) => {
      const p = make(a);
      const d = data(p, ['2026-11-02', '2026-11-04', '2026-11-06'].map((x) => log(p, x, { feeling: 'easy' })));
      return planCare(d, '2026-11-07');
    };
    expect(easy({})).toEqual({ kind: 'tune', way: 'up', week: 2 });
    expect(easy({ age: 16 })).toBeNull();
    expect(easy({ goal: 'comeback', pause: 'month' })).toBeNull();
    expect(easy({ goal: 'competition', weeksToMeet: 6 })).toBeNull();
  });

  test('konec bloku: hodnotí se po posledním týdnu a maxima jdou nahoru jen za dobrou práci', () => {
    const p = make();
    const dates = [2, 4, 6, 9, 11, 13, 16, 18, 20, 23, 25, 27].map((n) => `2026-11-${String(n).padStart(2, '0')}`);
    const good = data(p, dates.map((x) => log(p, x)));
    expect(planCare(good, '2026-11-28')).toEqual({ kind: 'review' });
    const r = reviewBlock(good, p, '2026-11-30');
    expect(r).toMatchObject({ done: 12, planned: 12, rate: 100 });
    expect(r.maxes.find((m) => m.id === 'snatch')).toEqual({ id: 'snatch', from: 80, to: 82 });
    const bad = reviewBlock(data(p, dates.map((x) => log(p, x, { failed: 5 }))), p, '2026-11-30');
    expect(bad.maxes.find((m) => m.id === 'snatch')!.to).toBeLessThan(80);
    const lazy = reviewBlock(data(p, [log(p, dates[0])]), p, '2026-11-30');
    expect(lazy.maxes.every((m) => m.to === m.from)).toBe(true);
  });

  test('další blok: základy postoupí o krok, návrat přejde na oba zdvihy', () => {
    const next = (a: Partial<TailorAnswers>) => nextAnswers(make(a), maxes, '2026-11-30')!;
    expect(next({ goal: 'basics', level: 'new', stage: 1 })).toMatchObject({ goal: 'basics', stage: 2 });
    expect(next({ goal: 'basics', level: 'new', stage: 3 })).toMatchObject({ goal: 'total', level: 'new' });
    expect(next({ goal: 'comeback', pause: 'month' }).goal).toBe('total');
    expect(next({ goal: 'strength' }).goal).toBe('strength');
    expect(next({ goal: 'competition', weeksToMeet: 3 }).goal).toBe('total');
  });

  test('bloky až k závodu na sebe navazují a příprava skončí v týdnu závodu', () => {
    for (const age of [28, 60])
      for (const level of ['new', 'mid', 'pro'] as const)
        for (let w = 1; w <= 24; w++) {
          let answers: TailorAnswers = { ...me, age, level, goal: 'competition', weeksToMeet: w, meetDate: '' };
          const at = parseISODate(START);
          at.setDate(at.getDate() + w * 7 + 5);
          answers.meetDate = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
          let from = parseISODate(START);
          const plannedGoals = w + 1 <= (age < 55 ? 9 : 8) ? ['competition'] : blockRoadmap(w + 1, age, from).map((b) => b.goal);
          const seen: string[] = [];
          let last: TrainingPlan;
          for (let i = 0; i < 10; i++) {
            const b = buildTailored(answers, 'cs', from);
            last = newPlan({ ...b.plan, tailor: answers, startDate: b.startDate, status: 'active' });
            seen.push(b.roadmap?.[0].goal ?? 'competition');
            from = parseISODate(b.startDate);
            from.setDate(from.getDate() + last.weeks! * 7);
            if (!b.roadmap) break;
            const iso = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')}`;
            answers = nextAnswers(last, maxes, iso)!;
          }
          expect(seen).toEqual(plannedGoals);
          // poslední blok končí v neděli týdne závodu
          expect(Math.round((from.getTime() - at.getTime()) / 86_400_000)).toBe(2);
        }
  });

  test('krátká verze má nejvýš půl hodiny a nechá zdvih i dřep', () => {
    for (const goal of ['total', 'snatch', 'strength', 'casual'] as const) {
      const p = make({ goal, minutes: 90 });
      for (const day of p.days) {
        const all = workoutFromDay(day, p, data(p, []), 1, parseISODate(START));
        const short = shortened(all);
        expect(canShorten(all)).toBe(true);
        expect(canShorten(short)).toBe(false);
        expect(short[0].exerciseId).toBe(all[0].exerciseId);
        expect(short.every((e) => e.sets.length <= 3 && e.sets.length > 0)).toBe(true);
      }
    }
  });

  test('náhrady: jen cviky z katalogu, váha podle poměru a skutečných maxim', () => {
    const ids = new Set(CATALOG.map((e) => e.id));
    for (const e of CATALOG) for (const id of swapsFor(e.id, [e.id])) expect(ids.has(id)).toBe(true);
    for (const id of Object.keys(LIFT_RATIO)) expect(ids.has(id)).toBe(true);
    expect(swapsFor('snatch', ['snatch', 'power_snatch'])).not.toContain('power_snatch');
    const d = { maxes, logs: [] };
    expect(swapKg(d, 'snatch', 'power_snatch', 60)).toBe(53);
    expect(swapKg(d, 'back_squat', 'front_squat', 100)).toBe(86);
    expect(swapKg(d, 'row', 'pullups', 50)).toBe(0);
    const e = { id: 'a', exerciseId: 'back_squat', note: 'RPE 7.5. Pauza dole', sets: [{ reps: 3, kg: 100, done: true }, { reps: 3, kg: 100, done: false }] };
    const [kept, next] = swapped(d, e, 'lunges', 'b');
    expect(kept.sets).toHaveLength(1);
    expect(next).toMatchObject({ exerciseId: 'lunges', note: 'RPE 7.5', sets: [{ reps: 8, kg: 35, done: false }] });
  });

  test('svěřenci se osobní odpovědi trenéra neposílají', () => {
    const p = planToShare(make({ noteText: 'soukromé' }));
    expect(p).not.toHaveProperty('tailor');
  });
});
