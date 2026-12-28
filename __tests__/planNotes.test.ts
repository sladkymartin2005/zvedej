import { describe, expect, test } from '@jest/globals';
import { CATALOG } from '../src/data/exercises';
import { ALL_NOTES, readNote, toggleNote, type NoteId } from '../src/data/planNotes';
import { buildTailored, dayLimit, notesFor, type TailorAnswers, type TailorGoal } from '../src/lib/tailor';
import { newPlan, schemeAt } from '../src/lib/training';

const monday = new Date('2026-11-02T12:00:00');
const me: TailorAnswers = {
  goal: 'total', level: 'mid', gender: 'M', age: 28, heightCm: 0, weightKg: 80,
  weekdays: [0, 2, 4], minutes: 90, maxes: { snatch: 80, clean_jerk: 100, back_squat: 140, front_squat: 120 }, weak: [],
};
const build = (p: Partial<TailorAnswers> = {}) => buildTailored({ ...me, ...p }, 'cs', monday);
const exs = (b: ReturnType<typeof build>) => b.plan.days.flatMap((d) => d.exercises);
const ids = (b: ReturnType<typeof build>) => exs(b).map((e) => e.exerciseId);
const sets = (b: ReturnType<typeof build>, re = /./) => exs(b).filter((e) => re.test(e.exerciseId)).reduce((x, e) => x + e.schemes.reduce((y, s) => y + s.sets, 0), 0);
const every = ALL_NOTES.map((n) => n.id);
const GOALS: TailorGoal[] = ['basics', 'casual', 'comeback', 'power', 'total', 'snatch', 'cj', 'technique', 'strength', 'competition'];
const RACK = ['back_squat', 'pause_squat', 'box_squat', 'jerk_rack', 'jerk_dip', 'jerk_drive', 'snatch_balance', 'snatch_press', 'good_morning'];

describe('Poznámky k tréninku na míru', () => {
  test('každá poznámka i všechny dvojice dají použitelný plán v čase', () => {
    const catalog = new Set(CATALOG.map((e) => e.id));
    const combos: NoteId[][] = [...every.map((x) => [x]), ...every.flatMap((x, i) => every.slice(i + 1).map((y) => [x, y])), every.filter((x) => x !== 'other_sport')];
    const bad = new Set<string>();
    for (const goal of GOALS)
      for (const level of goal === 'basics' ? (['new'] as const) : (['new', 'mid', 'pro'] as const))
        for (const n of dayLimit(goal, level))
          for (const minutes of [45, 90] as const)
            for (const notes of combos)
              for (const weak of [[], ['snatch_hips', 'jerk_dip', 'legs_middle']]) {
                const b = build({ goal, level, minutes, notes, weak, stage: 2, pause: 'half', weekdays: [0, 1, 2, 3, 4, 5].slice(0, n) });
                const p = newPlan(b.plan);
                const fail = (why: string) => bad.add(`${why}: ${goal} ${level} ${n} ${minutes} ${notes} ${weak.length}`);
                if (b.minutes.some((m) => m > minutes)) fail('čas');
                for (const d of p.days) {
                  const list = d.exercises.map((e) => e.exerciseId);
                  if (list.length < 2) fail('málo cviků');
                  if (list.some((x) => !catalog.has(x))) fail('neznámý cvik');
                  if (new Set(list).size !== list.length) fail('dvakrát');
                  if (notes.includes('no_rack') && list.some((x) => RACK.includes(x))) fail('stojany');
                  if (notes.includes('no_box') && list.some((x) => ['box_jump', 'box_squat', 'step_up'].includes(x))) fail('bedna');
                  if (notes.includes('no_bar') && list.includes('pullups')) fail('hrazda');
                  if (notes.includes('simple') && list.length > 4) fail('víc než čtyři');
                  if (notes.includes('no_deadlift') && goal !== 'casual' && list.some((x) => x.endsWith('deadlift'))) fail('mrtvý tah');
                }
              }
    expect([...bad].slice(0, 20)).toEqual([]);
  });

  test('bez stojanů se dřepuje jen s tím, co jde přemístit', () => {
    const b = build({ notes: ['no_rack'] });
    const p = newPlan(b.plan);
    const squats = exs(b).filter((e) => e.exerciseId === 'front_squat');
    expect(squats.length).toBeGreaterThan(0);
    for (const e of squats) {
      expect(e.note).toContain('přemísti ze země');
      for (const s of e.schemes) {
        expect(s.load).toMatchObject({ type: 'percent', of: 'clean_jerk' });
        for (let w = 1; w <= p.weeks!; w++) expect(schemeAt(s, p, w).pct!).toBeLessThanOrEqual(82);
      }
    }
    expect(b.reasons.map((r) => r.title)).toContain('Nemám stojany');
  });
  test('bez pouštění činky nejvýš 70 %, bez těžkých jedniček nejvýš 80 %', () => {
    const top = (notes: NoteId[]) => Math.max(...build({ notes, level: 'pro' }).weekPcts);
    expect(top(['no_drop'])).toBeLessThanOrEqual(70);
    expect(top(['no_heavy'])).toBeLessThanOrEqual(80);
    expect(top([])).toBeGreaterThan(80);
  });
  test('víc dřepů, míň nástupů', () => {
    expect(sets(build({ notes: ['more_squat'] }), /squat/)).toBeGreaterThan(sets(build(), /squat/));
    expect(sets(build({ notes: ['other_sport'] }), /squat/)).toBeLessThan(sets(build(), /squat/));
    expect(sets(build({ notes: ['less_sets'] }))).toBeLessThan(sets(build()) * 0.88);
    expect(toggleNote(['more_squat', 'no_bar'], 'other_sport')).toEqual(['no_bar', 'other_sport']);
  });
  test('poznámka, která nic nemění, to řekne; vlastní text zůstane u plánu', () => {
    const b = build({ notes: ['no_box'], noteText: 'v pátek končím dřív' });
    expect(b.reasons.find((r) => r.title === 'Nemám bednu')!.text).toContain('nemění');
    expect(b.plan.note).toContain('Tvoje poznámka: v pátek končím dřív');
    expect(notesFor('competition', 'mid')).not.toContain('no_heavy');
  });

  test('slabina, na kterou kvůli poznámkám nezbyl cvik, se neztratí mlčky', () => {
    const b = build({ notes: ['no_rack', 'no_deadlift'], weak: ['snatch_hips'] });
    expect(b.reasons.find((r) => r.title.startsWith('Trh: zadek'))!.text).toContain('nejdou dohromady');
  });

  test('vlastní text: co se pozná', () => {
    const cases: [string, NoteId[]][] = [
      ['nemám stojany', ['no_rack']],
      ['Nemam doma stojany', ['no_rack']],
      ['v posilovně nejsou stojany na dřep', ['no_rack']],
      ['nemám stojany ani hrazdu', ['no_rack', 'no_bar']],
      ['bez bedny', ['no_box']],
      ['neudělám shyb', ['no_bar']],
      ['nesmím házet s činkou', ['no_drop']],
      ['nemůžu pouštět činku, bydlím v paneláku', ['no_drop']],
      ['nechci mrtvý tah', ['no_deadlift']],
      ['nerada dělám mrtvé tahy', ['no_deadlift']],
      ['nechci těžké váhy', ['no_heavy']],
      ['chci víc dřepů a míň sérií', ['more_squat', 'less_sets']],
      ['míň cviků', ['simple']],
      ['ještě hraju fotbal', ['other_sport']],
      ["I don't have a squat rack", ['no_rack']],
      ['I don’t have a box', ['no_box']],
      ['no deadlifts please', ['no_deadlift']],
      ['nemám stojany ani debnu', ['no_rack', 'no_box']],
      ['chcem viac drepov', ['more_squat']],
    ];
    for (const [text, want] of cases) expect([text, readNote(text, every).found]).toEqual([text, want]);
  });
  test('vlastní text: čemu nerozumí nebo co znamená opak, plán nemění', () => {
    for (const text of ['mám stojany', 'mám hrazdu i bednu', 'mám rád mrtvé tahy', 'chci být nejlepší', 'v pátek končím dřív', 'chci těžké váhy', 'nemám čas'])
      expect([text, readNote(text, every).found]).toEqual([text, []]);
    expect(readNote('nemám stojany, v pátek končím dřív', every).rest).toEqual(['v pátek končím dřív']);
  });
});
