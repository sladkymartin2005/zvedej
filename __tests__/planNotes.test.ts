import { describe, expect, test } from '@jest/globals';
import { CATALOG } from '../src/data/exercises';
import { ALL_NOTES, PLAN_NOTES, readNote, toggleNote, type NoteId } from '../src/data/planNotes';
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
const DEEP = ['snatch', 'hang_snatch', 'knee_snatch', 'clean_jerk', 'hang_clean', 'knee_clean', 'snatch_balance', 'overhead_squat'];
const RACK = ['back_squat', 'pause_squat', 'box_squat', 'jerk_rack', 'jerk_dip', 'jerk_drive', 'snatch_balance', 'snatch_press', 'good_morning'];

describe('Poznámky k tréninku na míru', () => {
  test('každá poznámka i všechny dvojice dají použitelný plán v čase', () => {
    const catalog = new Set(CATALOG.map((e) => e.id));
    const pick = (list: NoteId[]) => list.reduce<NoteId[]>((x, id) => toggleNote(x, id), []);
    const pairs = every.flatMap((x, i) => every.slice(i + 1).map((y) => pick([x, y])));
    const many = [pick(every), pick([...every].reverse()), ...PLAN_NOTES.map((g) => pick(g.items.map((n) => n.id)))];
    // každá poznámka sama a velké kombinace všude, dvojice se střídají (všech se všemi by byly statisíce plánů)
    const base = [...every.map((x) => [x]), ...many];
    let turn = 0;
    const bad = new Set<string>();
    for (const goal of GOALS)
      for (const level of goal === 'basics' ? (['new'] as const) : (['new', 'mid', 'pro'] as const))
        for (const n of dayLimit(goal, level))
          for (const minutes of [45, 90] as const)
            for (const notes of [...base, ...pairs.filter((_, i) => i % 97 === turn % 97)])
              for (const weak of [[], ['snatch_hips', 'jerk_dip', 'legs_middle']]) {
                turn++;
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
                  if ((notes.includes('no_bar') || notes.includes('no_pullups')) && list.includes('pullups')) fail('hrazda');
                  if (notes.includes('no_lunges') && list.some((x) => ['lunges', 'bulgarian', 'step_up'].includes(x))) fail('výpady');
                  if (notes.includes('no_jumps') && list.includes('box_jump')) fail('skákání');
                  if (notes.includes('no_split') && list.includes('split_jerk')) fail('nůžky');
                  if (notes.includes('no_backext') && list.includes('back_ext')) fail('hyperextenze');
                  if (notes.includes('no_front_squat') && goal !== 'basics' && list.includes('front_squat')) fail('dřep vpředu');
                  if (notes.includes('only_power') && !['basics', 'competition'].includes(goal) && list.some((x) => DEEP.includes(x))) fail('hluboký dřep');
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

  test('co člověk chce navíc, se do plánu dostane', () => {
    const wanted: [NoteId, string][] = [
      ['more_glutes', 'hip_thrust'], ['more_back', 'row'], ['more_shoulders', 'strict_press'], ['more_core', 'core'], ['more_grip', 'farmer_walk'],
      ['more_calves', 'calf_raise'], ['more_jumps', 'box_jump'], ['more_bench', 'bench_press'], ['have_cable', 'face_pull'],
    ];
    for (const minutes of [45, 60, 90] as const)
      for (const [note, id] of wanted) {
        const re = new RegExp(`^${id}$`);
        expect([note, minutes, sets(build({ notes: [note], minutes }), re) > sets(build({ minutes }), re)]).toEqual([note, minutes, true]);
      }
  });
  test('když se všechno nevejde do času, plán to řekne', () => {
    const b = build({ minutes: 45, weekdays: [0, 3], notes: ALL_NOTES.map((n) => n.id).filter((x) => x.startsWith('more_')) });
    expect(b.reasons.some((r) => r.text.includes('nevešlo'))).toBe(true);
  });
  test('dvě poznámky, které chtějí totéž, platí obě', () => {
    const b = build({ notes: ['no_bar', 'no_pullups'] });
    for (const title of ['Nemám hrazdu', 'Neudělám shyb']) expect(b.reasons.find((r) => r.title === title)!.text).toContain('přítahy');
  });
  test('lehčí začátek, dřepy bez dopomoci a delší rozcvička', () => {
    const squatTop = (notes: NoteId[]) => {
      const p = newPlan(build({ notes, level: 'pro' }).plan);
      return Math.max(...p.days.flatMap((d) => d.exercises).filter((e) => /squat/.test(e.exerciseId)).flatMap((e) => e.schemes.flatMap((s) => [1, 2, 3, 4].map((w) => schemeAt(s, p, w).pct!))));
    };
    expect(squatTop([])).toBeGreaterThan(80);
    expect(squatTop(['alone'])).toBeLessThanOrEqual(80);
    expect(Math.max(...build({ notes: ['lighter'] }).weekPcts)).toBe(Math.max(...build().weekPcts) - 5);
    expect(sets(build({ notes: ['long_warmup'], minutes: 60 }))).toBeLessThan(sets(build({ minutes: 60 })));
    expect(notesFor('total', 'mid', undefined, 'none')).not.toContain('lighter');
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
      ['neudělám shyb', ['no_pullups']],
      ['mám doma jednoručky a kladku', ['have_dumbbells', 'have_cable']],
      ['mám málo kotoučů', ['few_plates']],
      ['nechci výpady ani výraz do nůžek', ['no_lunges', 'no_split']],
      ['nechci skákat', ['no_jumps']],
      ['chci silnější záda', ['more_back']],
      ['chci silnější ramena, silnější úchop', ['more_shoulders', 'more_grip']],
      ['chci i bench', ['more_bench']],
      ['potřebuju delší pauzy', ['long_rest']],
      ['cvičím sama', ['alone']],
      ['mám těžkou práci', ['physical_job']],
      ['málo spím', ['tired']],
      ['chcem začať ľahšie', ['lighter']],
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
