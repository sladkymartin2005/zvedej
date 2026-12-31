import { describe, expect, test } from '@jest/globals';
import { CATALOG } from '../src/data/exercises';
import { fullProblemName, MAX_PROBLEMS, PROBLEM_AREAS, toggleProblem } from '../src/data/problems';
import { exerciseOf, extraFor, MEET } from '../src/data/loading';
import { WARMUP_DRILLS } from '../src/data/warmupDrills';
import { parseISODate, weekdayMon0 } from '../src/lib/date';
import type { TrainingPlan } from '../src/lib/types';
import { asksMaxes, buildTailored, dayLimit, startFor, suggestWeak, type TailorAnswers, type TailorGoal } from '../src/lib/tailor';
import { continuedPlan, EMPTY_TRAINING, newPlan, schemeAt, dayForDate, workoutFromDay } from '../src/lib/training';

const monday = new Date('2026-11-02T12:00:00');
const maxes = { snatch: 80, clean_jerk: 100, back_squat: 140, front_squat: 120 };
const me: TailorAnswers = {
  goal: 'total', level: 'mid', gender: 'M', age: 28, heightCm: 178, weightKg: 80,
  weekdays: [0, 2, 4], minutes: 60, maxes, weak: [],
};
const build = (p: Partial<TailorAnswers> = {}) => buildTailored({ ...me, ...p }, 'cs', monday);
const exs = (b: ReturnType<typeof build>) => b.plan.days.flatMap((d) => d.exercises);
const ids = (b: ReturnType<typeof build>) => exs(b).map((e) => e.exerciseId);
const sets = (b: ReturnType<typeof build>) => exs(b).reduce((a, e) => a + e.schemes.reduce((x, s) => x + s.sets, 0), 0);
/** procenta prvního cviku s daným id po týdnech */
const pcts = (b: ReturnType<typeof build>, id: string) => {
  const p = newPlan(b.plan);
  const list = exs(b).find((e) => e.exerciseId === id)!.schemes;
  return Array.from({ length: p.weeks ?? 1 }, (_, i) => schemeAt(list[list.length - 1], p, i + 1).pct);
};
const GOALS: TailorGoal[] = ['basics', 'casual', 'comeback', 'power', 'total', 'snatch', 'cj', 'technique', 'strength', 'competition'];
const DAYS = [0, 1, 2, 3, 4, 5, 6];

const PROBLEMS = PROBLEM_AREAS.flatMap((a) => [a, ...a.items]);
/** nic a trojice napříč oblastmi (každý problém v nich je; zvlášť je má vlastní test) */
const WEAK: string[][] = [[], ...PROBLEMS.map((_, i) => [0, 7, 15].map((k) => PROBLEMS[(i + k) % PROBLEMS.length].id))];

/** všechny rozumné kombinace odpovědí */
function* all() {
  for (const goal of GOALS)
    for (const level of goal === 'basics' ? (['new'] as const) : (['new', 'mid', 'pro'] as const))
      for (const n of DAYS.slice(dayLimit(goal, level)[0], dayLimit(goal, level)[1] + 1))
        for (const minutes of [45, 60, 90, 120] as const)
          for (const age of [15, 28, 48, 70])
            for (const weak of WEAK)
              yield {
                ...me, goal, level, weekdays: DAYS.slice(0, n), minutes, age, weak,
                weeksToMeet: 1 + ((n + weak.length + age) % 8),
                stage: 1 + ((n + age) % 3),
                pause: (['weeks', 'month', 'half', 'year', 'long'] as const)[(n + minutes + age) % 5],
              } as TailorAnswers;
}

describe('Trénink na míru', () => {
  test('každá kombinace odpovědí dá použitelný plán, který se vejde do času', () => {
    const catalog = new Set(CATALOG.map((e) => e.id));
    const bad: string[] = [];
    for (const a of all()) {
      const b = buildTailored(a, 'cs', monday);
      const p = newPlan(b.plan);
      const fail = (why: string) => bad.push(`${why}: ${[a.goal, a.level, a.weekdays.length, a.minutes, a.age, a.weak].join(' ')}`);
      if (p.days.length !== a.weekdays.length) fail('dny');
      if (b.minutes.some((m) => m > a.minutes)) fail('čas');
      for (const d of p.days) {
        const list = d.exercises.map((e) => e.exerciseId);
        if (list.length < 2) fail('málo cviků');
        if (list.some((x) => !catalog.has(x))) fail('neznámý cvik');
        if (new Set(list).size !== list.length) fail('cvik dvakrát');
        for (const e of d.exercises)
          for (const s of e.schemes) {
            if (s.sets < 1 || s.sets > 8 || !Number.isInteger(s.sets)) fail('nástupy');
            for (let w = 1; w <= (p.weeks ?? 1); w++) {
              const at = schemeAt(s, p, w);
              if (at.sets < 1 || at.reps < 1) fail('prázdný týden');
              if (at.pct === null) continue;
              const top = /_deadlift$|jerk_dip|jerk_drive/.test(e.exerciseId) ? 107 : e.exerciseId.endsWith('high_pull') ? 82 : 97;
              if (at.pct > top || at.pct < 40) fail(`${e.exerciseId} ${at.pct} %`);
              // pět dřepů nad 80 % nebo tři zdvihy nad 82 % už nejdou odcvičit čistě
              if (/squat/.test(e.exerciseId) && at.reps >= 5 && at.pct > 82) fail(`${at.reps} dřepů s ${at.pct} %`);
              if (!/squat|deadlift|high_pull|jerk_d|press/.test(e.exerciseId) && at.reps >= 3 && at.pct > 82) fail(`${at.reps} zdvihy s ${at.pct} %`);
            }
          }
      }
    }
    expect([...new Set(bad)].slice(0, 20)).toEqual([]);
  });

  test('začátečník: bez procent, RPE i délky bloku, váha slovem', () => {
    const b = build({ level: 'new' });
    expect(b.plan.weeks).toBeNull();
    for (const s of exs(b).flatMap((e) => e.schemes)) expect(s.load.type).toBe('none');
    expect(exs(b)[0].note).toBe('Lehká váha');
  });
  test('začátečník se dvěma tréninky zkouší trh, přemístění i výraz', () => {
    expect(ids(build({ level: 'new', weekdays: [1, 4], minutes: 45 }))).toEqual(
      expect.arrayContaining(['hang_snatch', 'hang_clean', 'split_jerk']),
    );
  });

  test('každé zaměření dá jiný plán', () => {
    for (const level of ['new', 'mid', 'pro'] as const) {
      const shape = (goal: TailorGoal) => {
        const b = build({ goal, level, minutes: 90 });
        return JSON.stringify([b.plan.weeks, exs(b).map((e) => [e.exerciseId, e.note, e.schemes.map((s) => [s.sets, s.reps, s.load])])]);
      };
      expect(new Set(GOALS.map(shape)).size).toBe(GOALS.length);
    }
  });
  test('trh a nadhoz: vybraný zdvih je v týdnu častěji', () => {
    const count = (goal: TailorGoal, level: 'new' | 'mid', re: RegExp, weekdays: number[]) =>
      ids(build({ goal, level, weekdays, minutes: 90 })).filter((x) => re.test(x)).length;
    for (const level of ['new', 'mid'] as const)
      for (const days of [[0, 3], [0, 2, 4], [0, 1, 3, 5]]) {
        expect(count('snatch', level, /snatch/, days)).toBeGreaterThan(count('cj', level, /snatch/, days));
        expect(count('cj', level, /clean|jerk/, days)).toBeGreaterThan(count('snatch', level, /clean|jerk/, days));
      }
  });
  test('úplné základy a pro radost: jen slova, žádná procenta ani délka bloku', () => {
    for (const p of [{ goal: 'basics', level: 'new' }, { goal: 'casual', level: 'pro' }] as const) {
      const b = build(p);
      expect(asksMaxes(p.goal, p.level)).toBe(false);
      expect([b.plan.weeks, b.weekPcts]).toEqual([null, []]);
      expect(exs(b).flatMap((e) => e.schemes).every((s) => s.load.type === 'none')).toBe(true);
    }
    expect(exs(build({ goal: 'basics', level: 'new' }))[0].note).toBe('Prázdná osa');
    expect(build({ goal: 'casual', weekdays: [5] }).plan.days).toHaveLength(1);
  });
  test('základy: tři kroky, od poloh přes vis až na zem', () => {
    const step = (stage: 1 | 2 | 3, minutes: 45 | 60 = 60) => ids(build({ goal: 'basics', level: 'new', stage, minutes }));
    expect(step(1)).toContain('overhead_squat');
    expect(step(1).filter((x) => ['hang_snatch', 'snatch', 'hang_clean', 'clean_jerk'].includes(x))).toEqual([]);
    expect(step(2)).toEqual(expect.arrayContaining(['overhead_squat', 'hang_snatch', 'hang_clean']));
    expect(step(2)).not.toContain('snatch');
    expect(step(3)).toEqual(expect.arrayContaining(['snatch', 'clean_jerk']));
    // mrtvý tah nevypadne ani v krátkém tréninku
    for (const n of [1, 2, 3] as const) expect(step(n, 45)).toContain('deadlift');
    // nácvik polohy jde před zdvihy
    expect(step(2)[0]).toBe('overhead_squat');
  });
  test('návrat po pauze: čím delší pauza, tím níž a déle', () => {
    const weeks = (pause: TailorAnswers['pause']) => pcts(build({ goal: 'comeback', pause }), 'snatch');
    expect(weeks('weeks')).toEqual([64, 68, 72]);
    expect(weeks('month')).toEqual([60, 64, 68, 72]);
    expect(weeks('half')).toHaveLength(6);
    expect(weeks('year')[0]).toBe(48);
    const long = build({ goal: 'comeback', pause: 'long', level: 'pro' });
    expect(long.plan.weeks).toBeNull();
    expect(asksMaxes('comeback', 'pro', 'long')).toBe(false);
    expect(exs(long).flatMap((e) => e.schemes).every((x) => x.load.type === 'none')).toBe(true);
    // první týden má i míň nástupů
    const b = build({ goal: 'comeback', pause: 'half' });
    const p = newPlan(b.plan);
    const all = (w: number) => exs(b).reduce((x, e) => x + schemeAt(e.schemes[0], p, w).sets, 0);
    expect(all(1)).toBeLessThan(all(6));
  });
  test('procenta závisí na opakováních a na týdnu', () => {
    const b = build({ minutes: 90 });
    expect(pcts(b, 'snatch')).toEqual([75, 78, 81, 68]);
    const p = newPlan(b.plan);
    const sq = exs(b).find((e) => e.exerciseId === 'back_squat')!.schemes[0];
    expect([1, 2, 3, 4].map((w) => [schemeAt(sq, p, w).pct, schemeAt(sq, p, w).reps])).toEqual([[72, 5], [77, 4], [82, 3], [66, 3]]);
    // po konci bloku zůstává poslední týden
    expect(schemeAt(sq, p, 9)).toEqual(schemeAt(sq, p, 4));
  });
  test('uložený a znovu puštěný plán pokračuje týdnem, kde skončil', () => {
    const p = { ...newPlan({ ...build().plan, startDate: '2026-11-02' }), status: 'active' as const };
    const next = continuedPlan(p, '2026-11-16');
    const s = (x: TrainingPlan, w: number) => schemeAt(x.days[0].exercises[0].schemes[0], x, w);
    expect(next.weeks).toBe(2);
    expect(s(next, 1)).toEqual(s(p, 3));
    expect(s(next, 2)).toEqual(s(p, 4));
  });

  test('chybějící maximum nahradí RPE jen u svých cviků', () => {
    const b = build({ maxes: { snatch: 80 } });
    const load = (id: string) => exs(b).find((e) => e.exerciseId === id)!.schemes[0].load.type;
    expect(load('snatch')).toBe('percent');
    expect(load('clean_jerk')).toBe('rpe');
    expect(b.reasons.map((r) => r.title)).toContain('Váhy podle pocitu');
  });

  test('váhy v RPE: ani jedno procento, náročnost jde po týdnech nahoru a poslední týden dolů', () => {
    const b = build({ load: 'rpe' });
    const p = newPlan(b.plan);
    const lifts = exs(b).filter((e) => e.schemes[0].load.type !== 'none');
    expect(new Set(lifts.map((e) => e.schemes[0].load.type))).toEqual(new Set(['rpe']));
    expect(b.weekPcts).toEqual([]);
    const at = [1, 2, 3, 4].map((w) => schemeAt(lifts[0].schemes[0], p, w).rpe!);
    expect(at[2]).toBeGreaterThan(at[0]);
    expect(at[3]).toBeLessThan(at[2]);
    expect(b.reasons.map((r) => r.title)).toContain('Váhy podle RPE');
    // v samotném tréninku je náročnost v poznámce u cviku
    const day = p.days.find((d) => d.exercises.some((e) => e.id === lifts[0].id))!;
    const logged = workoutFromDay(day, { ...p, startDate: '2026-11-02' }, EMPTY_TRAINING, 2.5, monday);
    expect(logged.find((e) => e.exerciseId === lifts[0].exerciseId)!.note).toMatch(/RPE \d/);
    // pokračování bloku od třetího týdne drží stejnou náročnost
    const next = continuedPlan({ ...p, startDate: '2026-11-02' }, '2026-11-16');
    const same = next.days.flatMap((d) => d.exercises).find((e) => e.exerciseId === lifts[0].exerciseId)!;
    expect(schemeAt(same.schemes[0], next, 1).rpe).toBe(at[2]);
  });

  test('RPE zůstává v rozumných mezích u všech zaměření', () => {
    for (const a of all()) {
      const b = buildTailored({ ...a, load: 'rpe' }, 'cs', monday);
      const p = newPlan(b.plan);
      for (const s of exs(b).flatMap((e) => e.schemes))
        for (let w = 1; w <= (p.weeks ?? 1); w++) {
          const { rpe } = schemeAt(s, p, w);
          if (rpe !== null && (rpe < 5 || rpe > (a.goal === 'competition' ? 9 : a.goal === 'comeback' ? 7.5 : 8.5)))
            throw new Error(`${a.goal} ${a.level} ${a.age}: RPE ${rpe} v ${w}. týdnu`);
        }
    }
  });

  test('bez vah: jen cviky, nástupy a opakování', () => {
    const b = build({ load: 'none' });
    expect(exs(b).every((e) => e.schemes.every((s) => s.load.type === 'none'))).toBe(true);
    expect(b.reasons.map((r) => r.title)).toContain('Bez předepsaných vah');
    expect(sets(b)).toBe(sets(build()));
  });

  test('věk ubírá nástupy, pohlaví samo o sobě plán nemění', () => {
    expect(sets(build({ age: 66 }))).toBeLessThan(sets(build()));
    expect(sets(build({ age: 48 }))).toBe(sets(build()));
    expect(build({ age: 58 }).plan.weeks).toBe(3);
    expect(ids(build({ heightCm: 0 }))).toEqual(ids(build({ heightCm: 200 })));
    expect(ids(build({ gender: 'F' }))).toEqual(ids(build()));
    expect(sets(build({ gender: 'F' }))).toBe(sets(build()));
  });
  test('osa pro začátek podle pohlaví a váhy', () => {
    const bar = (p: Partial<TailorAnswers>) => build({ level: 'new', ...p }).reasons.map((r) => r.title).find((x) => x.startsWith('Začni'));
    expect(bar({})).toBe('Začni s osou 20 kg');
    expect(bar({ gender: 'F', weightKg: 60 })).toBe('Začni s osou 15 kg');
    expect(bar({ gender: 'F', weightKg: 42 })).toBe('Začni s osou 10 kg');
  });

  test('každý problém dostane do plánu svůj cvik nebo rozcvičku, i v krátkém tréninku', () => {
    const drills = new Set(WARMUP_DRILLS.map((d) => d.id));
    const bad: string[] = [];
    for (const p of PROBLEMS) {
      expect((p.drills ?? []).every((d) => drills.has(d))).toBe(true);
      for (const level of ['new', 'mid', 'pro'] as const)
        for (const weekdays of [[0, 3], [0, 2, 4], [0, 1, 3, 5]])
          for (const minutes of [45, 90] as const) {
            const b = build({ level, weekdays, minutes, weak: [p.id] });
            const plain = build({ level, weekdays, minutes });
            // cvik navíc, nebo stejný cvik v jiném provedení
            const spec = (level === 'new' && p.exNew ? p.exNew : p.ex).map((x) => [exerciseOf(x), extraFor(x).note?.[0] ?? ''] as const);
            const count = (x: typeof b) => exs(x).filter((e) => spec.some(([id, note]) => e.exerciseId === id && (e.note ?? '').includes(note))).length;
            if (count(b) <= count(plain)) bad.push(`${p.id} ${level} ${weekdays.length} ${minutes}`);
            if (p.drills && !b.plan.days.every((d) => d.warmup?.items.length)) bad.push(`${p.id} rozcvička`);
            if (!b.reasons.some((r) => r.title === fullProblemName(p, 'cs'))) bad.push(`${p.id} důvod`);
          }
    }
    expect(bad).toEqual([]);
  });
  test('zadek jde brzo od země: mrtvý tah s pauzou u kolen a dřep s pauzou', () => {
    const b = build({ weak: ['snatch_hips'], minutes: 90 });
    expect(ids(b)).toEqual(expect.arrayContaining(['snatch_deadlift', 'pause_squat']));
    expect(exs(b).some((e) => e.exerciseId === 'snatch_deadlift' && e.note?.startsWith('Pauza 2 až 3 sekundy u kolen'))).toBe(true);
    expect(b.reasons.find((r) => r.title === 'Trh: zadek mi jde od země moc brzo')!.text).toContain('Trhový mrtvý tah');
  });
  test('výběr: celá oblast a její části se vylučují, nejvýš tři', () => {
    expect(toggleProblem(['snatch'], 'snatch_hips')).toEqual(['snatch_hips']);
    expect(toggleProblem(['snatch_hips', 'snatch_arms'], 'snatch')).toEqual(['snatch']);
    expect(toggleProblem(['snatch_hips', 'jerk'], 'jerk')).toEqual(['snatch_hips']);
    const full = ['snatch_hips', 'jerk', 'legs'];
    expect(full).toHaveLength(MAX_PROBLEMS);
    expect(toggleProblem(full, 'pull')).toBe(full);
    expect(toggleProblem(full, 'snatch')).toEqual(['jerk', 'legs', 'snatch']);
  });

  test('poslední týden je lehčí a kratší', () => {
    const p = newPlan({ ...build().plan, startDate: '2026-11-02' });
    const at = (iso: string) => workoutFromDay(p.days[0], p, { ...EMPTY_TRAINING, maxes }, 1, parseISODate(iso))[0].sets;
    expect(at('2026-11-23').length).toBeLessThan(at('2026-11-16').length);
    expect(at('2026-11-23')[0].kg).toBeLessThan(at('2026-11-16')[0].kg);
  });
  test('v týdnu závodu jsou váhy lehčí než týden předtím', () => {
    const w = build({ goal: 'competition', weeksToMeet: 5 }).weekPcts;
    expect(w.at(-1)!).toBeLessThan(w.at(-2)! - 5);
  });
  test('před závodem se vrchol nesnižuje délkou přípravy a řídí se věkem', () => {
    const top = (p: Partial<TailorAnswers>) => Math.max(...build({ goal: 'competition', minutes: 90, weeksToMeet: 8, ...p }).weekPcts);
    expect(MEET).toHaveLength(9);
    expect(top({})).toBe(95);
    expect(top({ level: 'pro' })).toBe(97);
    expect(top({ age: 16 })).toBe(90);
    expect(top({ age: 66, weeksToMeet: 6 })).toBe(90);
    expect(top({ weeksToMeet: 2 })).toBe(92);
    expect(top({ weeksToMeet: 8 })).toBeGreaterThanOrEqual(top({ weeksToMeet: 4 }));
  });
  test('příprava na závod nezačíná těžkými jedničkami, ať zbývá kolik chce', () => {
    for (let n = 1; n <= 8; n++) {
      expect(build({ goal: 'competition', level: 'pro', weeksToMeet: n }).weekPcts[0]).toBeLessThanOrEqual(86);
    }
  });
  test('týden závodu: jen technika do 60 %, naposled ve čtvrtek a aspoň dva dny před závodem', () => {
    for (const weekdays of [[0, 2, 4], [1, 3, 5], [4, 5, 6], [0, 1, 2, 3, 4]])
      for (const load of ['kg', 'rpe', 'none'] as const)
        for (const [meetDate, limit] of [['2026-12-19', 3], ['2026-12-20', 3], ['2026-12-18', 2], [undefined, 3]] as const) {
          const { plan } = build({ goal: 'competition', weeksToMeet: 5, weekdays, load, meetDate });
          expect(plan.note).not.toContain('poslední dva dny');
          expect(plan.lastDays!.length).toBeGreaterThan(0);
          for (const d of plan.lastDays!) {
            expect(d.weekdays[0]).toBeLessThanOrEqual(limit);
            expect(d.exercises.map((e) => e.exerciseId)).toEqual(['snatch', 'clean_jerk']);
            for (const s of d.exercises.flatMap((e) => e.schemes)) {
              expect(s.load.type).toBe({ kg: 'percent', rpe: 'rpe', none: 'none' }[load]);
              if (s.load.type === 'percent') expect(s.load.value).toBeLessThanOrEqual(60);
              if (s.load.type === 'rpe') expect(s.load.value).toBeLessThanOrEqual(6);
            }
          }
        }
    expect(build({ goal: 'competition', weeksToMeet: 5, meetDate: '2026-12-15' }).plan.lastDays).toEqual([]);
    expect(build({ goal: 'total' }).plan.lastDays).toBeUndefined();
  });
  test('v týdnu závodu platí jeho tréninky, po závodě už žádné', () => {
    const p = newPlan({ ...build({ goal: 'competition', weeksToMeet: 5, weekdays: [0, 2, 4] }).plan, startDate: '2026-11-02', status: 'active' });
    const at = (iso: string) => dayForDate(p, parseISODate(iso));
    expect(at('2026-12-04')?.id).toBe(p.days[2].id);
    expect(at('2026-12-07')?.id).toBe(p.lastDays![0].id);
    expect(at('2026-12-11')).toBeNull();
    expect(at('2026-12-14')).toBeNull();
  });
  test('příprava na závod končí v týdnu závodu', () => {
    expect(build({ goal: 'competition', weeksToMeet: 5 }).plan.weeks).toBe(6);
    // začátek až příští pondělí: o týden kratší
    const late = buildTailored({ ...me, goal: 'competition', weeksToMeet: 5 }, 'cs', new Date('2026-11-07T12:00:00'));
    expect([late.startDate, late.plan.weeks]).toEqual(['2026-11-09', 5]);
  });
  test('začíná se dnes, nebo v pondělí, když už týden skoro utekl', () => {
    expect(startFor([0, 2, 4], monday)).toBe(monday);
    expect(weekdayMon0(startFor([0, 2, 4], new Date('2026-11-06T12:00:00')))).toBe(0);
  });

  test('odhad slabší stránky z maxim', () => {
    expect(suggestWeak({ snatch: 80, clean_jerk: 100, back_squat: 130 })).toBeNull();
    expect(suggestWeak({ snatch: 80, clean_jerk: 100, back_squat: 110 })).toBe('legs');
    expect(suggestWeak({ snatch: 70, clean_jerk: 100 })).toBe('snatch');
    expect(suggestWeak({ snatch: 80, clean_jerk: 100, back_squat: 150 })).toBe('body_speed');
    expect(suggestWeak({ snatch: 76, clean_jerk: 100 }, 'M')).toBeNull();
    expect(suggestWeak({ snatch: 76, clean_jerk: 100 }, 'F')).toBe('snatch');
    expect(suggestWeak({})).toBeNull();
  });
});
