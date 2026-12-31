import { exerciseName, getExercise } from '../data/exercises';
import {
  ageVolume,
  BLOCK,
  comebackWeeks,
  exerciseOf,
  extraFor,
  liftCap,
  type LoadKey,
  MEET,
  MEET_WEEK_MAX,
  meetPeak,
  type Pause,
  type Week,
} from '../data/loading';
import { ALL_NOTES, type NoteId } from '../data/planNotes';
import { fullProblemName, getProblem, type Problem, problemText } from '../data/problems';
import { drillName, WARMUP_DRILLS } from '../data/warmupDrills';
import { addDays, nextMonday, parseISODate, startOfWeek, toISODate, weekdayMon0 } from './date';
import type { Lang } from './i18n';
import { uid } from './id';
import type { Gender, LoadSpec, PlanDay, Routine, SchemeWeek, TrainingPlan } from './types';

export type { Pause } from '../data/loading';

/**
 * Trénink na míru: z odpovědí sestaví plán. Bez serveru a bez náhody, stejné odpovědi dají vždy stejný plán.
 * Odkud jsou čísla: docs/trenink-na-miru.md
 */
/** zaměření tréninku */
export type TailorGoal = 'basics' | 'casual' | 'comeback' | 'power' | 'total' | 'snatch' | 'cj' | 'technique' | 'strength' | 'competition';
export type TailorLevel = 'new' | 'mid' | 'pro';
export type Stage = 1 | 2 | 3;
export type SessionMinutes = 45 | 60 | 90 | 120;

export type TailorLoad = 'kg' | 'rpe' | 'none';
export interface TailorAnswers {
  goal: TailorGoal;
  level: TailorLevel;
  gender: Gender;
  age: number;
  /** jen do přehledu, plán nemění; 0 = nevyplněno */
  heightCm: number;
  weightKg: number;
  /** poznámky z konce průvodce, které plán upraví */
  notes?: NoteId[];
  /** vlastní text, uloží se k plánu */
  noteText?: string;
  /** jen u úplných základů: 1 = polohy, 2 = z visu, 3 = ze země */
  stage?: Stage;
  /** jen u návratu: jak dlouhá byla pauza */
  pause?: Pause;
  /** 0 = pondělí … 6 = neděle */
  weekdays: number[];
  minutes: SessionMinutes;
  /** jen u přípravy na závod: za kolik kalendářních týdnů se jede */
  weeksToMeet?: number;
  /** jen u přípravy na závod: den závodu, podle něj navazují další bloky */
  meetDate?: string;
  maxes: Record<string, number>;
  /** jak plán píše váhy: kila z maxim (výchozí), náročnost RPE, nebo vůbec */
  load?: TailorLoad;
  /** co brzdí: oblasti nebo konkrétní problémy z data/problems.ts */
  weak: string[];
}

export type ReasonIcon = 'flag' | 'time' | 'person' | 'barbell' | 'fitness' | 'trending-up' | 'options';
export interface Reason {
  icon: ReasonIcon;
  title: string;
  text: string;
}

export interface TailoredPlan {
  plan: Pick<TrainingPlan, 'name' | 'days' | 'lastDays' | 'weeks' | 'weeklyIncrementPct' | 'lastWeekMaxPct' | 'note' | 'block'>;
  /** odhad délky jednotlivých tréninků i s rozcvičením */
  minutes: number[];
  startDate: string;
  /** procenta hlavních cviků v jednotlivých týdnech; bez maxim prázdné */
  weekPcts: number[];
  reasons: Reason[];
  /** bloky až k závodu, když se do jednoho nevejdou */
  roadmap?: RoadBlock[];
}
export interface RoadBlock {
  goal: TailorGoal;
  weeks: number;
  start: string;
}

/** nejvíc a nejmíň tréninků týdně podle zkušeností */
const DAY_LIMIT: Record<TailorLevel, [min: number, max: number]> = { new: [2, 4], mid: [2, 5], pro: [2, 6] };
/** některá zaměření mají vlastní rozsah, ať je zkušenost jakákoli */
const GOAL_DAYS: Partial<Record<TailorGoal, [min: number, max: number]>> = { basics: [2, 3], casual: [1, 3], comeback: [2, 4], power: [1, 3] };
export const dayLimit = (g: TailorGoal, l: TailorLevel) => GOAL_DAYS[g] ?? DAY_LIMIT[l];
/** plány, kde se váha volí slovem: bez procent, RPE a délky bloku; po víc než roce už staré maximum neplatí */
const byWords = (a: Pick<TailorAnswers, 'goal' | 'level' | 'pause'>) =>
  a.level === 'new' || a.goal === 'basics' || a.goal === 'casual' || (a.goal === 'comeback' && a.pause === 'long');
/** na slabiny se neptáme tam, kde je člověk ještě nezná nebo je plán na jejich řešení moc malý */
export const asksWeak = (g: TailorGoal) => !GOAL_DAYS[g];
export const asksMaxes = (g: TailorGoal, l: TailorLevel, pause?: Pause) => !byWords({ goal: g, level: l, pause });
export const AGE_RANGE = [15, 90] as const;
export const HEIGHT_RANGE = [130, 220] as const;
export const WEIGHT_RANGE = [35, 200] as const;
export const MEET_WEEKS = [1, 24] as const;
/** běžný blok má čtyři týdny, od 55 let tři */
const blockWeeks = (age: number) => (age >= 55 ? 3 : 4);
/** nejdelší příprava i s týdnem závodu; delší dobu vyplní nejdřív jiné bloky */
const prepMost = (age: number) => 5 + blockWeeks(age);

const inRange = (v: number, [a, b]: readonly [number, number]) => Number.isFinite(v) && v >= a && v <= b;
export const validBody = (a: { age: number; heightCm: number; weightKg: number }) =>
  inRange(a.age, AGE_RANGE) && (!a.heightCm || inRange(a.heightCm, HEIGHT_RANGE)) && inRange(a.weightKg, WEIGHT_RANGE);

/**
 * Co podle poměru maxim nejvíc zaostává. Poměry jsou trenérská zkušenost, ne měření, proto mají širokou toleranci
 * a aplikace výsledek jen nabídne.
 */
export function suggestWeak(m: Record<string, number>, gender: Gender = 'M'): 'snatch' | 'clean' | 'legs' | 'body_speed' | null {
  const { snatch: sn, clean_jerk: cj, front_squat: fs, back_squat: bs } = m;
  if (!cj) return null;
  // ženy mívají trh k nadhozu asi o 2 body výš
  const f = gender === 'F' ? 0.02 : 0;
  if ((bs && bs / cj < 1.2) || (fs && cj / fs > 0.92)) return 'legs';
  if (sn && sn / cj < 0.75 + f) return 'snatch';
  if (sn && sn / cj > 0.85 + f) return 'clean';
  // silné nohy, které se do zdvihů nepřenesou: víc síly nepomůže, chybí rychlost a technika
  if (bs && bs / cj > 1.4) return 'body_speed';
  return null;
}

/* ---------------------------- stavba tréninku ---------------------------- */

type Hint = 'bar' | 'light' | 'medium';
type Kind = 'lift' | 'pull' | 'squat' | 'acc';
interface Slot {
  id: string;
  kind: Kind;
  load: LoadKey;
  /** [nástupy, opakování, o kolik bodů jinak než sloupec týdne] */
  sets: [number, number, number][];
  rpe: number;
  hint: Hint;
  /** co má přednost, když se všechno nevejde do času (menší = důležitější) */
  prio: number;
  /** člověk si o něj řekl: do krátkého tréninku se vejde i za cenu kratších ostatních cviků */
  must?: boolean;
  /** patří úplně na začátek (nácvik polohy před zdvihem) */
  first?: boolean;
  /** procenta z jiného maxima, než má cvik běžně */
  of?: string;
  /** nejvyšší procento bez ohledu na týden */
  max?: number;
  note?: [cs: string, en: string, sk: string];
}
type MainRole = 'snatch' | 'cj' | 'jerk' | 'full' | 'speed' | 'easy' | 'snatch2' | 'cj2';
type Role = MainRole | 'learnA' | 'learnB' | 'learnC' | 'joy' | 'joyA' | 'joyB' | 'joyC' | 'powA' | 'powB' | 'powC';

const ROLES: Record<number, Role[]> = {
  2: ['snatch', 'cj'],
  3: ['snatch', 'cj', 'full'],
  4: ['snatch', 'jerk', 'cj', 'full'],
  5: ['snatch', 'jerk', 'cj', 'speed', 'full'],
  6: ['snatch', 'jerk', 'cj', 'speed', 'full', 'easy'],
};
const GOAL_ROLES: Partial<Record<TailorGoal, Record<number, Role[]>>> = {
  basics: { 2: ['learnA', 'learnB'], 3: ['learnA', 'learnB', 'learnC'] },
  casual: { 1: ['joy'], 2: ['joyA', 'joyB'], 3: ['joyA', 'joyB', 'joyC'] },
  power: { 1: ['powA'], 2: ['powA', 'powB'], 3: ['powA', 'powB', 'powC'] },
  snatch: {
    2: ['snatch', 'full'],
    3: ['snatch', 'cj', 'snatch2'],
    4: ['snatch', 'cj', 'snatch2', 'full'],
    5: ['snatch', 'jerk', 'snatch2', 'cj', 'full'],
    6: ['snatch', 'jerk', 'snatch2', 'cj', 'full', 'easy'],
  },
  cj: {
    2: ['cj', 'full'],
    3: ['cj', 'snatch', 'cj2'],
    4: ['cj', 'snatch', 'cj2', 'full'],
    5: ['cj', 'snatch', 'cj2', 'speed', 'full'],
    6: ['cj', 'snatch', 'cj2', 'speed', 'full', 'easy'],
  },
};
function rolesFor(a: TailorAnswers, n: number): Role[] {
  // začátečník se dvěma dny se musí naučit oba zdvihy po částech, důraz dostane cvikem navíc
  if (a.level === 'new' && n === 2 && (a.goal === 'snatch' || a.goal === 'cj')) return ROLES[2];
  const table = GOAL_ROLES[a.goal] ?? ROLES;
  return table[n] ?? table[n < 2 ? 2 : Math.max(...Object.keys(table).map(Number))];
}

/** minuty na jeden nástup i s pauzou; s prázdnou osou stačí kratší */
const SET_MIN: Record<Kind, number> = { lift: 2.5, pull: 2.5, squat: 3.5, acc: 1.5 };
const BAR_MIN = 1.75;
const WARMUP: Record<SessionMinutes, number> = { 45: 8, 60: 10, 90: 12, 120: 15 };
const ORDER: Record<Kind, number> = { lift: 0, pull: 1, squat: 2, acc: 3 };
/** výskoky patří před dřepy, dokud jsou nohy čerstvé */
const orderOf = (s: Slot) => (s.first ? -1 : s.id === 'box_jump' ? 0.5 : ORDER[s.kind]);

/** Odhad času i s nástupy, než se člověk dostane na pracovní váhu: první zdvih jich potřebuje nejvíc. */
function timeOf(list: Slot[], words: boolean) {
  let first = true;
  return list.reduce((sum, s) => {
    const n = s.sets.reduce((x, [k]) => x + k, 0);
    if (words && s.hint === 'bar' && s.kind !== 'acc') return sum + n * BAR_MIN;
    let ramp = s.kind === 'pull' ? 1 : s.kind === 'squat' ? 4 : 0;
    if (s.kind === 'lift') {
      ramp = first ? 5 : 3;
      first = false;
    }
    // začátečník zvedá málo, na pracovní váhu se dostane rychle
    return sum + n * SET_MIN[s.kind] + (words ? ramp / 2 : ramp);
  }, 0);
}

function slotsFor(role: Role, a: TailorAnswers): Slot[] {
  const beginner = a.level === 'new';
  const strength = a.goal === 'strength';
  const technique = a.goal === 'technique';
  const meet = a.goal === 'competition' && !beginner;
  const more = a.level === 'pro' && !GOAL_DAYS[a.goal] ? 1 : 0;
  const easier = a.goal === 'comeback' ? 1 : 0;

  const lift = (id: string, sets: number, reps: number, d = 0, prio = 1, hint: Hint = 'light'): Slot => ({
    id,
    kind: 'lift',
    load: 'lift',
    sets: [[sets + more - (strength && !beginner ? 1 : 0), reps, d]],
    rpe: (d <= -6 ? 6 : 7) - easier,
    hint,
    prio,
  });
  /** těžký den: jedničky na nejvyšší váze týdne */
  const heavy = (id: 'snatch' | 'clean_jerk', prio = 1): Slot => ({
    id,
    kind: 'lift',
    load: id === 'snatch' ? 'heavySnatch' : 'heavyCj',
    // před závodem nácvik pokusů: dvě váhy po sobě
    sets: meet
      ? [
          [2, 1, -6],
          [2, 1, 0],
        ]
      : [[4 + more - (strength ? 1 : 0), 1, 0]],
    rpe: 8 - easier,
    hint: 'light',
    prio,
  });
  const back = (sets: number, prio = 2): Slot => ({
    id: 'back_squat',
    kind: 'squat',
    load: 'squat',
    sets: [[sets + more + (strength ? 1 : 0), 5, strength ? 2 : 0]],
    rpe: 7 - easier,
    hint: 'medium',
    prio,
  });
  const triple = (id: 'back_squat' | 'front_squat', sets: number, prio = 2, reps = 3): Slot => ({
    id,
    kind: 'squat',
    load: 'sq3',
    sets: [[sets + more + (strength ? 1 : 0), reps, strength ? 2 : 0]],
    rpe: 7 - easier,
    hint: 'medium',
    prio,
  });
  /** tahy: mrtvý tah v úchopu zdvihu; výtah je technicky těžší, dostanou ho jen zkušení */
  const pull = (g: 'snatch' | 'clean', prio = 3): Slot => {
    const high = a.level === 'pro' && !strength && !meet && g === 'snatch';
    return {
      id: `${g}_${high ? 'high_pull' : 'deadlift'}`,
      kind: 'pull',
      load: high ? 'hp' : 'dl',
      sets: [[3 + more, 3, strength ? 5 : 0]],
      rpe: 7 - easier,
      hint: strength ? 'medium' : 'light',
      prio,
    };
  };
  const press = (sets: number, reps: number, d: number, prio: number): Slot => ({
    id: 'strict_press',
    kind: 'pull',
    load: 'press',
    sets: [[sets + more, reps, d]],
    rpe: 7,
    hint: 'light',
    prio,
  });
  const acc = (id: string, reps: number, prio = 5, sets = 3): Slot => ({ id, kind: 'acc', load: 'none', sets: [[sets, reps, 0]], rpe: 0, hint: 'light', prio });
  /** základy: s prázdnou osou */
  const bar = (id: string, sets: number, reps: number, prio: number, first = false): Slot => ({ ...lift(id, sets, reps, 0, prio, 'bar'), first });
  const easy = (s: Slot): Slot => ({ ...s, hint: 'light' });
  const deadlift = (sets: number): Slot => ({ ...pull('clean', 1.6), id: 'deadlift', sets: [[sets, 5, 0]], hint: 'light' });

  const stage = a.stage ?? 1;
  switch (role) {
    // úplné základy: 1 = polohy, 2 = z visu, 3 = od kolen a ze země
    case 'learnA':
      return stage === 1
        ? [bar('overhead_squat', 3, 5, 1, true), bar('muscle_snatch', 3, 5, 1.1), bar('push_press', 3, 5, 1.8), easy(back(2)), acc('core', 15)]
        : stage === 2
          ? [bar('overhead_squat', 3, 5, 1, true), bar('muscle_snatch', 2, 5, 1.8), bar('hang_snatch', 4, 3, 1.1), easy(back(3)), acc('core', 15)]
          : [bar('overhead_squat', 2, 3, 1, true), lift('hang_snatch', 3, 3, 0, 1.2), lift('snatch', 5, 2, 0, 1.1), easy(back(3)), acc('core', 15)];
    case 'learnB':
      return stage === 1
        ? [
            { ...bar('front_squat', 3, 5, 1, true), kind: 'squat' },
            bar('push_press', 3, 5, 1.1),
            { ...bar('strict_press', 2, 5, 2.5), kind: 'pull', load: 'press' },
            deadlift(3),
            acc('back_ext', 10),
          ]
        : stage === 2
          ? [
              { ...bar('front_squat', 3, 5, 1, true), kind: 'squat' },
              bar('hang_clean', 4, 3, 1.1),
              bar('power_jerk', 3, 3, 1.2),
              deadlift(3),
              acc('back_ext', 10),
            ]
          : [
              { ...bar('front_squat', 2, 3, 1, true), kind: 'squat' },
              lift('clean_jerk', 5, 2, 0, 1.1),
              lift('hang_clean', 3, 3, 0, 1.7),
              deadlift(3),
              acc('back_ext', 10),
            ];
    case 'learnC':
      return stage === 1
        ? [
            bar('overhead_squat', 3, 5, 1, true),
            { ...bar('front_squat', 3, 5, 1.1, true), kind: 'squat' },
            bar('muscle_snatch', 3, 5, 1.2),
            acc('lunges', 8, 2),
            acc('core', 15),
          ]
        : stage === 2
          ? [bar('hang_snatch', 4, 3, 1), bar('hang_clean', 4, 3, 1.1), bar('split_jerk', 3, 3, 1.2), easy(back(3)), acc('core', 15)]
          : [
              lift('knee_snatch', 3, 2, 0, 1),
              lift('knee_clean', 3, 2, 0, 1.1),
              lift('split_jerk', 3, 3, 0, 1.2),
              easy(back(3)),
              acc('core', 15),
            ];
    // pro radost: každý trénink je celý sám o sobě, takže nevadí nějaký vynechat
    case 'joy':
      return [
        lift(beginner ? 'hang_snatch' : 'snatch', 5, 2),
        lift(beginner ? 'hang_clean' : 'clean_jerk', beginner ? 4 : 5, beginner ? 3 : 1, 0, 1.2),
        back(3),
        acc('row', 8, 1.7),
        ...(beginner ? [lift('push_press', 3, 5, 0, 4)] : []),
        acc('core', 15, 6),
      ];
    case 'joyA':
      return [
        lift(beginner ? 'hang_snatch' : 'snatch', 5, beginner ? 3 : 2),
        back(3),
        acc('row', 8, 1.7),
        lift('push_press', 3, 5, 0, 3),
        acc('core', 15, 6),
      ];
    case 'joyB':
      return [
        lift(beginner ? 'hang_clean' : 'clean_jerk', beginner ? 4 : 5, beginner ? 3 : 1),
        lift(beginner ? 'split_jerk' : 'power_snatch', 3, 2, 0, beginner ? 1.5 : 3),
        triple('front_squat', 3, 2, 5),
        acc('pullups', 6, 1.7),
        acc('back_ext', 12, 6),
      ];
    case 'joyC':
      return [
        lift(beginner ? 'hang_snatch' : 'power_snatch', 3, 2),
        lift(beginner ? 'hang_clean' : 'power_clean_jerk', 3, 2, 0, 1.2),
        press(3, 6, 0, 2.5),
        acc('lunges', 10, 1.7),
        acc('box_jump', 5, 4),
        acc('core', 15, 6),
      ];
    // výbušnost pro jiný sport: rychlé pohyby do polodřepu, ty se dají naučit dřív než celý trh
    case 'powA':
      return [
        lift(beginner ? 'hang_clean' : 'power_clean', 4, 3),
        acc('box_jump', 5, 1.5, 4),
        { ...triple('back_squat', 4), sets: [[4, 4, 0]] },
        acc('core', 15),
      ];
    case 'powB':
      return [
        beginner ? lift('push_press', 4, 4) : lift('power_snatch', 4, 2, -3),
        triple('front_squat', 3, 2, 4),
        ...(beginner ? [] : [lift('push_press', 3, 4, -10, 3)]),
        acc('box_jump', 5, 3.5, 4),
        acc('row', 8, 4),
        acc('back_ext', 12),
      ];
    case 'powC':
      return [
        lift(beginner ? 'push_press' : 'power_jerk', 3, 3, -8),
        pull('clean', 1.5),
        acc('lunges', 8, 2),
        acc('box_jump', 5, 3, 4),
        acc('core', 15),
      ];
    default:
  }

  if (beginner)
    switch (role) {
      case 'snatch':
        return [
          lift('hang_snatch', technique ? 5 : 4, 3),
          lift('snatch', 3, 2, 0, 3),
          ...(a.goal === 'cj' ? [lift('hang_clean', 3, 2, 0, 1.6)] : []),
          back(3),
          ...(technique ? [] : [pull('snatch', 4)]),
          bar('overhead_squat', 3, 5, technique ? 1.8 : 4.5, technique),
          acc('core', 15),
        ];
      case 'cj':
        return [
          ...(a.goal === 'snatch' ? [lift('hang_snatch', 3, 2, 0, 1.2)] : []),
          lift('hang_clean', technique ? 5 : 4, 3),
          // výraz musí zůstat i v krátkém tréninku, jinak by ho začátečník se dvěma dny netrénoval
          lift('split_jerk', 3, 2, 0, 1.5),
          triple('front_squat', 3, 2, 5),
          ...(technique ? [] : [pull('clean', 4)]),
          acc('back_ext', 12),
        ];
      case 'snatch2':
        return [
          bar('overhead_squat', 3, 5, 1.8, true),
          lift('hang_snatch', 4, 2),
          pull('snatch', 3),
          back(3),
          acc('core', 15),
        ];
      case 'cj2':
        return [lift('hang_clean', 4, 2), lift('push_press', 3, 4, 0, 1.8), pull('clean', 3), triple('front_squat', 3, 2, 5), acc('core', 15)];
      case 'jerk':
        return [
          bar('overhead_squat', 3, 5, 3, true),
          lift('push_press', 4, 4),
          lift('split_jerk', 4, 2, 0, 2),
          acc('core', 15),
          acc('pullups', 6, 6),
        ];
      default:
        return [lift('snatch', 5, 2), lift('clean_jerk', 5, 2, 0, 1.2), back(3), acc('back_ext', 12), acc('pullups', 6, 6)];
    }

  // delší trénink (90 minut a víc) dostane k hlavnímu pohybu ještě lehčí druhý
  switch (role) {
    case 'snatch':
      return [
        // zdvih, který se jen udržuje, má míň nástupů a žádné tahy navíc
        lift('snatch', a.goal === 'cj' ? 4 : 5, 2),
        ...(technique ? [lift('hang_snatch', 4, 2, -4, 3)] : a.goal === 'cj' ? [] : [pull('snatch')]),
        back(4),
        a.goal === 'snatch' ? lift('hang_snatch', 3, 2, -6, 2.5) : lift('power_clean', 4, 2, -8, 4),
        acc('core', 15),
      ];
    case 'cj':
      return [
        lift('clean_jerk', a.goal === 'snatch' ? 4 : 5, 1),
        ...(technique ? [lift('hang_clean', 4, 2, -4, 3)] : a.goal === 'snatch' ? [] : [pull('clean')]),
        triple('front_squat', 4),
        a.goal === 'cj' ? lift('hang_clean', 3, 2, -6, 2.5) : lift('power_snatch', 4, 2, -8, 4),
        acc('back_ext', 12),
      ];
    case 'jerk':
      return [
        lift('power_snatch', 4, 2, -8),
        lift('jerk_rack', 4, 2, -2, 2),
        lift('push_press', 3, 4, -14, 3),
        technique ? lift('snatch_balance', 3, 2, -5, 4) : acc('pullups', 6, 4),
        acc('core', 15),
      ];
    case 'snatch2':
      return [
        lift('power_snatch', 4, 2, -6),
        lift('snatch_balance', 3, 2, -5, 1.9),
        triple('front_squat', 3),
        pull('snatch'),
        acc('core', 15),
      ];
    case 'cj2':
      return [lift('power_clean', 4, 2, -6), lift('jerk_rack', 4, 2, -2, 1.9), triple('back_squat', 3), pull('clean'), acc('core', 15)];
    case 'full':
      return [
        heavy('snatch'),
        heavy('clean_jerk'),
        triple('back_squat', meet ? 2 : 3, strength ? 1.5 : 3),
        acc('pullups', 6),
        acc('back_ext', 12, 6),
      ];
    case 'speed':
      return [
        lift('hang_snatch', 4, 2, -8),
        lift('power_clean', 4, 2, -8, 2),
        press(3, 5, -6, 3),
        acc('row', 8, strength ? 3.5 : 5),
        ...(strength ? [acc('bulgarian', 8, 4)] : []),
      ];
    default:
      return [lift('snatch_balance', 3, 2, -14), lift('power_jerk', 3, 2, -12, 2), acc('core', 15), acc('back_ext', 12)];
  }
}

/** cviky na problém podle zkušeností */
const picksOf = (p: Problem, a: Pick<TailorAnswers, 'level'>) => (a.level === 'new' && p.exNew ? p.exNew : p.ex);

/**
 * Rozdělí cviky na slabiny do týdne. Nejdřív dostane každá slabina svůj hlavní cvik, teprve pak druhý, a dny se plní
 * rovnoměrně. Mrtvý tah navíc nahradí běžný tah toho dne, obojí by na záda bylo moc.
 */
function addExtras(days: Slot[][], problems: Problem[], a: TailorAnswers): Slot[][] {
  const out = days.map((d) => [...d]);
  const added = days.map(() => 0);
  const given = new Set<string>();
  const squatDay = new Set<number>();
  const basePull = (s: Slot) => s.kind === 'pull' && s.prio >= 3 && s.id !== 'strict_press';
  for (const round of [0, 1])
    for (const p of problems) {
      const spec = picksOf(p, a)[round];
      // dva problémy se stejným cvikem: stačí ho dát jednou
      if (!spec || given.has(spec)) continue;
      const id = exerciseOf(spec);
      const x = extraFor(spec);
      const swaps = id.endsWith('_deadlift');
      const free = out
        .map((d, i) => ({ d, i }))
        .filter(({ d, i }) => added[i] < 2 && !d.some((s) => s.id === id && !(swaps && basePull(s))))
        // dva dřepy navíc v jednom dni už ne
        .filter(({ i }) => x.kind !== 'squat' || !squatDay.has(i));
      if (!free.length) continue;
      const { i } = free.reduce((m, y) => (added[y.i] < added[m.i] ? y : m));
      if (swaps) out[i] = out[i].filter((s) => !basePull(s));
      // dva dřepy po třech v jednom dni by na nohy byly moc, cvik na slabinu ten běžný nahradí
      if (x.kind === 'squat') {
        out[i] = out[i].filter((s) => s.load !== 'sq3');
        squatDay.add(i);
      }
      const d = x.d ?? 0;
      out[i].push({
        id,
        kind: x.kind,
        load: x.load,
        // když mrtvý tah nahradí běžný tah, musí ho být víc než bez zaškrtnutého problému
        sets: [[x.sets + (swaps ? 1 : 0), x.reps, d]],
        rpe: d <= -6 ? 6 : 7,
        hint: d <= -20 ? 'bar' : x.kind === 'squat' ? 'medium' : 'light',
        // první cvik má přednost před tahy i dřepem, druhý až po nich
        prio: added[i] === 0 ? 1.8 : 2.5,
        note: x.note,
      });
      added[i]++;
      given.add(spec);
    }
  return out;
}

/** které poznámky u tohohle zaměření něco mění */
export function notesFor(goal: TailorGoal, level: TailorLevel, pause?: Pause, load?: TailorAnswers['load']): NoteId[] {
  const words = byWords({ goal, level, pause });
  // bez předepsaných vah není co snižovat
  const weights = !words && load !== 'none';
  const basics = goal === 'basics';
  return ALL_NOTES.map((n) => n.id).filter((id) => {
    // bez procent a s lehkou vahou není co omezovat, před závodem jsou jedničky podstata přípravy
    if (id === 'no_heavy') return !words && goal !== 'competition';
    if (id === 'no_drop') return !words && goal !== 'competition';
    if (id === 'no_deadlift') return goal !== 'casual';
    if (id === 'lighter') return weights && goal !== 'competition';
    if (id === 'alone') return weights;
    // na závodech se zvedá do hlubokého dřepu a základy se bez něj nenaučíš
    if (id === 'only_power') return !basics && goal !== 'competition';
    if (id === 'no_front_squat' || id === 'have_blocks' || id === 'have_dumbbells' || id === 'more_sets' || id === 'more_bench') return !basics;
    // na začátek jsou moc těžké
    if (id === 'have_ghd' || id === 'have_wheel') return level !== 'new' && !basics && !(goal === 'comeback' && pause === 'long');
    if (id === 'other_sport') return goal !== 'power' && goal !== 'basics';
    return true;
  });
}

const FROM_FLOOR: [string, string, string] = ['Činku si přemísti ze země', 'Clean the bar from the floor first', 'Činku si premiestni zo zeme'];
const SNATCH_UP: [string, string, string] = ['Činku si vytrhni ze země', 'Snatch the bar from the floor first', 'Činku si vytrhni zo zeme'];

const POWER_NOTE: [string, string, string] = ['Výraz dělej do polodřepu', 'Jerk in the power position', 'Výraz rob do polodrepu'];

/** cviky navíc za „Čeho chci víc“ a za kladku */
const EXTRA_FOR: Partial<Record<NoteId, Pick<Slot, 'id' | 'sets'> & Partial<Slot>>> = {
  more_glutes: { id: 'hip_thrust', sets: [[3, 10, 0]] },
  more_back: { id: 'row', sets: [[3, 8, 0]] },
  more_shoulders: { id: 'strict_press', kind: 'pull', load: 'press', rpe: 7, sets: [[3, 6, 0]] },
  more_core: { id: 'core', sets: [[3, 15, 0]] },
  more_grip: { id: 'farmer_walk', sets: [[3, 30, 0]], note: ['Opakování jsou kroky', 'Reps are steps', 'Opakovania sú kroky'] },
  more_calves: { id: 'calf_raise', sets: [[3, 15, 0]] },
  more_jumps: { id: 'box_jump', sets: [[4, 4, 0]] },
  more_bench: { id: 'bench_press', kind: 'pull', load: 'press', rpe: 7, sets: [[3, 6, 0]] },
  have_cable: { id: 'face_pull', sets: [[3, 15, 0]] },
};
/** čím může cvik navíc v plánu být po dalších úpravách */
const EXTRA_AS: Record<string, string[]> = { row: ['row', 'db_row'], strict_press: ['strict_press', 'db_press'], core: ['core', 'ab_wheel'] };

/**
 * Rozdělí cviky navíc do týdne: každý nejvýš dvakrát, na den dva (víc, jen když by se jinak některý nedostal na řadu).
 * Jdou hned za dřep, takže ho z tréninku nevytlačí, a první z nich se vejde i do krátkého tréninku.
 */
function addWanted(days: Slot[][], notes: NoteId[]): Slot[][] {
  const wanted = notes.flatMap((n) => EXTRA_FOR[n] ?? []);
  const out = days.map((d) => [...d]);
  const got = days.map(() => 0);
  let at = 0;
  for (const round of [0, 1])
    for (const x of wanted) {
      const i = at++ % days.length;
      if (round && (got[i] >= 2 || days.length < 2)) continue;
      const main = Math.max(1.9, ...out[i].filter((s) => s.kind === 'squat' && !s.first).map((s) => s.prio));
      const prio = main + 0.05 * (got[i] + 1);
      const must = !got[i];
      got[i]++;
      const had = out[i].findIndex((s) => s.id === x.id);
      if (had < 0) out[i].push({ kind: 'acc', load: 'none', rpe: 0, hint: 'light', prio, must, ...x });
      else out[i][had] = { ...firstSets(out[i][had], out[i][had].sets[0][0] + 1), prio: Math.min(out[i][had].prio, prio), must };
    }
  return out;
}

/** Upraví cviky jednoho tréninku podle poznámek. Pořadí úprav je důležité: co se nesmí, má poslední slovo. Zástupný cvik převezme místo i důležitost toho původního. */
function applyNotes(slots: Slot[], notes: NoteId[]): Slot[] {
  const has = (id: NoteId) => notes.includes(id);
  const swap = (s: Slot, id: string, x: Partial<Slot> = {}): Slot => ({ ...s, note: undefined, ...x, id });
  const acc = (s: Slot, id: string, reps: number): Slot =>
    swap(s, id, { kind: 'acc', load: 'none', sets: [[3, reps, 0]], first: undefined });
  // s činkou ze země se dřepuje jen to, co člověk přemístí, proto procenta z nadhozu a víc opakování
  const floorSquat = (s: Slot): Slot =>
    swap(s, 'front_squat', {
      load: 'lift',
      of: 'clean_jerk',
      max: 82,
      sets: [[s.sets[0][0], s.hint === 'bar' ? s.sets[0][1] : 5, 0]],
      note: FROM_FLOOR,
    });
  const rackless = (s: Slot): Slot => {
    if (s.kind === 'squat') return floorSquat(s);
    if (s.id === 'jerk_rack') return swap(s, 'split_jerk', { note: FROM_FLOOR });
    if (s.id === 'jerk_dip' || s.id === 'jerk_drive') return swap(s, 'push_press', { kind: 'lift', load: 'lift', sets: [[s.sets[0][0], 4, -14]], note: FROM_FLOOR });
    if (['split_jerk', 'power_jerk', 'push_press', 'strict_press'].includes(s.id)) return { ...s, note: s.note ?? FROM_FLOOR };
    if (s.id === 'snatch_press') return swap(s, 'strict_press', { note: FROM_FLOOR });
    if (s.id === 'snatch_balance') return swap(s, 'overhead_squat', { max: 70, note: SNATCH_UP });
    if (s.id === 'overhead_squat') return { ...s, note: s.note ?? SNATCH_UP };
    if (s.id === 'good_morning') return acc(s, 'rdl', 8);
    return s;
  };
  /** co jde i s lehčí činkou */
  const lightPlates = (s: Slot): Slot => {
    if (s.id === 'snatch_deadlift') return swap(s, 'snatch_high_pull', { load: 'hp' });
    if (s.id === 'clean_deadlift' || s.id === 'deadlift') return swap(s, 'clean_high_pull', { load: 'hp', sets: [[s.sets[0][0], 3, 0]] });
    if (s.id === 'back_squat') return swap(s, 'pause_squat', { load: 'sq3', sets: [[s.sets[0][0], 3, -7]] });
    return s;
  };
  /** do polodřepu se zvedne asi 88 % maxima, proto lehčí činka */
  const powerOnly = (s: Slot): Slot => {
    const light = { max: Math.min(82, s.max ?? 100), sets: s.sets.map(([n, r, d]) => [n, r, d - 8] as [number, number, number]) };
    if (['snatch', 'hang_snatch', 'knee_snatch'].includes(s.id)) return swap(s, 'power_snatch', light);
    if (['clean', 'hang_clean', 'knee_clean'].includes(s.id)) return swap(s, 'power_clean', light);
    if (s.id === 'clean_jerk') return swap(s, 'power_clean_jerk', light);
    if (s.id === 'snatch_balance' || s.id === 'overhead_squat') return swap(s, 'muscle_snatch', { max: 55, first: undefined });
    return s;
  };
  let list = slots.map((s) => {
    let x = s;
    if (has('no_box')) {
      if (x.id === 'box_squat') x = swap(x, 'pause_squat');
      if (x.id === 'step_up') x = acc(x, 'bulgarian', 8);
    }
    if ((has('no_box') || has('no_jumps')) && x.id === 'box_jump') x = acc(x, 'lunges', 8);
    if (has('no_lunges') && ['lunges', 'bulgarian', 'step_up'].includes(x.id)) x = acc(x, 'hip_thrust', 10);
    if ((has('no_bar') || has('no_pullups')) && x.id === 'pullups') x = acc(x, 'row', 8);
    if (has('few_plates')) x = lightPlates(x);
    if (has('only_power')) x = powerOnly(x);
    if (has('have_blocks')) {
      if (x.id === 'hang_snatch' || x.id === 'knee_snatch') x = swap(x, 'block_snatch');
      if (x.id === 'hang_clean' || x.id === 'knee_clean') x = swap(x, 'block_clean');
    }
    if (has('no_front_squat') && x.id === 'front_squat') x = swap(x, 'back_squat');
    if (has('no_deadlift') && /deadlift$/.test(x.id)) x = acc(x, 'back_ext', 12);
    if (has('no_heavy') && (x.load === 'heavySnatch' || x.load === 'heavyCj'))
      x = { ...x, load: 'lift', sets: [[x.sets.reduce((n, [k]) => n + k, 0), 2, 0]] };
    if (has('no_heavy') && x.kind === 'lift') x = { ...x, max: Math.min(80, x.max ?? 100) };
    if (has('no_drop') && (x.kind === 'lift' || x.load === 'hp')) x = { ...x, max: Math.min(70, x.max ?? 100) };
    const squat = x.kind === 'squat';
    const change =
      (squat && has('more_squat') ? 1 : 0) -
      (squat && has('other_sport') ? 1 : 0) -
      (has('physical_job') && (squat || ['dl', 'hp'].includes(x.load)) ? 1 : 0) +
      (has('more_sets') && x.kind === 'lift' && x.prio < 2 ? 1 : 0);
    if (change) x = firstSets(x, Math.max(Math.min(2, x.sets[0][0]), x.sets[0][0] + change));
    if (has('no_rack')) x = rackless(x);
    if (squat && has('alone')) x = { ...x, max: Math.min(80, x.max ?? 100) };
    if (has('no_split')) {
      if (x.id === 'split_jerk') x = { ...x, id: 'power_jerk' };
      if (x.id === 'clean_jerk' || x.id === 'jerk_rack') x = { ...x, note: x.note ?? POWER_NOTE };
    }
    if (has('have_ghd') && x.id === 'back_ext') x = acc(x, 'glute_ham', 6);
    if (has('no_backext') && x.id === 'back_ext') x = has('no_rack') ? (has('no_deadlift') ? acc(x, 'hip_thrust', 10) : acc(x, 'rdl', 8)) : acc(x, 'good_morning', 8);
    if (has('have_wheel') && x.id === 'core') x = swap(x, 'ab_wheel', { sets: [[x.sets[0][0], 8, 0]] });
    if (has('have_dumbbells') && x.id === 'row') x = swap(x, 'db_row');
    if (has('have_dumbbells') && x.id === 'strict_press') x = acc(x, 'db_press', 8);
    const lower = (has('lighter') ? 5 : 0) + (has('tired') ? 3 : 0);
    return lower && x.load !== 'none' ? { ...x, rpe: x.rpe - lower / 10, sets: x.sets.map(([n, r, d]) => [n, r, d - lower] as [number, number, number]) } : x;
  });
  // náhrada se může potkat s cvikem, který v tréninku už je
  list = list.filter((s, i) => list.findIndex((x) => x.id === s.id) === i);
  // bez stojanů jsou dřepy lehčí, sílu nohou doplní cvik na jednu nohu
  const leg = has('no_lunges') ? 'hip_thrust' : 'bulgarian';
  const single = list.some((s) => s.id === 'lunges' || s.id === leg);
  if (has('no_rack') && !single && slots.some((s) => s.kind === 'squat'))
    list.push({ id: leg, kind: 'acc', load: 'none', sets: [[3, 8, 0]], rpe: 0, hint: 'light', prio: 2.2 });
  return list;
}

/** Mobilita patří do rozcvičky každého tréninku. */
function warmupFor(problems: Problem[], l: Lang): Routine | null {
  const ids = [...new Set(problems.flatMap((p) => p.drills ?? []))].slice(0, 6);
  if (!ids.length) return null;
  return {
    id: uid('rt'),
    kind: 'warmup',
    name: say(l, 'Rozcvička na míru', 'Your warm-up', 'Rozcvička na mieru'),
    items: ids.map((id) => {
      const d = WARMUP_DRILLS.find((x) => x.id === id)!;
      return { id: uid('ri'), text: drillName(d, l), sets: d.sets, reps: d.reps };
    }),
    updatedAt: new Date().toISOString(),
  };
}

const firstSets = (s: Slot, n: number): Slot => ({ ...s, sets: s.sets.map(([, r, d], i) => [i ? s.sets[i][0] : n, r, d]) });
const countSets = (s: Slot) => s.sets.reduce((x, [n]) => x + n, 0);

/** Nechá v tréninku to nejdůležitější, co se vejde do času; pořadí je od nejrychlejších cviků po doplňky. */
function fit(slots: Slot[], minutes: SessionMinutes, volume: number, words: boolean, { most = 99, rest = 1, warmup = 0 } = {}) {
  const warm = WARMUP[minutes] + warmup;
  const budget = (minutes - warm) / rest;
  let out: Slot[] = [];
  const fits = (list: Slot[]) => timeOf(list, words) <= budget;
  for (const s of [...slots].sort((x, y) => x.prio - y.prio)) {
    if (out.length >= most) break;
    if (fits([...out, s]) || !out.length) {
      out.push(s);
      continue;
    }
    if (s.prio > 2 && !s.must) continue;
    // důležitý cvik se radši zkrátí, a když to nestačí, zkrátí se i ty před ním
    let list = [...out, s];
    for (let guard = 0; guard < 40 && !fits(list); guard++) {
      const last = list.length - 1;
      const at = list[last].sets[0][0] > 2 ? last : list.reduce((m, x, i) => (x.sets[0][0] > list[m].sets[0][0] ? i : m), 0);
      if (list[at].sets[0][0] <= 2) break;
      list = list.map((x, i) => (i === at ? firstSets(x, x.sets[0][0] - 1) : x));
    }
    if (fits(list)) out = list;
  }
  // věk ubírá z celého tréninku po jednom nástupu, vždy tam, kde jich je nejvíc
  for (let less = Math.round(out.reduce((x, s) => x + countSets(s), 0) * (1 - volume)); less > 0; less--) {
    const at = out.reduce((m, x, i) => (x.sets[0][0] >= out[m].sets[0][0] ? i : m), 0);
    if (out[at].sets[0][0] <= 2) break;
    out = out.map((x, i) => (i === at ? firstSets(x, x.sets[0][0] - 1) : x));
  }
  const list = out
    .map((s, i) => ({ s, i }))
    .sort((x, y) => orderOf(x.s) - orderOf(y.s) || x.i - y.i)
    .map(({ s }) => s);
  return { slots: list, minutes: Math.min(minutes, Math.round((timeOf(list, words) * rest + warm) / 5) * 5) };
}

/** Procenta a opakování jednoho předpisu v daném týdnu. */
function valueAt(week: Week, load: LoadKey, reps: number, d: number, max: number): { pct: number; reps: number } {
  const cap = (p: number) => Math.min(max, Math.max(40, p));
  switch (load) {
    case 'lift':
      return { pct: cap(week.dbl + (reps >= 3 ? -3 : reps === 1 ? 4 : 0) + d), reps };
    case 'heavySnatch':
      return { pct: cap(week.heavy[0] + d), reps };
    case 'heavyCj':
      return { pct: cap(week.heavy[1] + d), reps };
    case 'squat':
      return { pct: week.sq[0] + d, reps: week.sq[1] };
    case 'sq3':
      return { pct: week.sq3 + d, reps };
    case 'press':
      return { pct: Math.max(40, week.dbl - 3 + d), reps };
    case 'dl':
      return { pct: week.dl + d, reps };
    case 'hp':
      return { pct: cap(week.hp + d), reps };
    default:
      return { pct: 0, reps };
  }
}

/** Tabulka týdnů pro tenhle plán (čísla jsou v data/loading.ts). */
function weeksFor(a: TailorAnswers, later: boolean): Week[] {
  if (a.goal === 'comeback') return comebackWeeks((a.pause ?? 'month') as Exclude<Pause, 'long'>, a.age);
  const pro = a.level === 'pro';
  if (a.goal === 'competition') {
    const n = Math.min(MEET.length, Math.max(1, (a.weeksToMeet ?? 6) + (later ? 0 : 1)));
    const peak = meetPeak(a.age, pro, n);
    // nejtěžší jedničky se posunou podle vrcholu, který tenhle člověk snese
    const top = (p: number) => (p > 84 ? Math.min(peak, p + (pro ? 2 : 0)) : p);
    return MEET.slice(0, n)
      .reverse()
      .map((x) => ({ ...x, heavy: [top(x.heavy[0]), top(x.heavy[1])] as [number, number], dbl: a.age < 18 ? Math.min(80, x.dbl) : x.dbl }))
      // první týden nesmí začít na těžkých jedničkách jen proto, že na závod zbývá právě tolik týdnů
      .map((x, i) =>
        i === 0 && n > 1
          ? {
              ...x,
              heavy: [Math.min(86, x.heavy[0]), Math.min(86, x.heavy[1])] as [number, number],
              dbl: Math.min(78, x.dbl),
              sq: [Math.min(82, x.sq[0]), Math.max(3, x.sq[1])] as [number, number],
              dl: Math.min(92, x.dl),
            }
          : x,
      );
  }
  const rows = pro ? BLOCK.pro : BLOCK.mid;
  const block = a.age >= 55 ? [rows[0], rows[1], rows[3]] : rows;
  const less = a.goal === 'technique' ? 6 : a.age < 18 ? 2 : 0;
  return block.map((x) => ({ ...x, dbl: x.dbl - less, heavy: [x.heavy[0] - less, x.heavy[1] - less] }));
}

/* --------------------------------- texty --------------------------------- */

const say = (l: Lang, cs: string, en: string, sk: string) => (l === 'en' ? en : l === 'sk' ? sk : cs);

const hintText = (l: Lang, h: Hint) =>
  h === 'bar'
    ? say(l, 'Prázdná osa', 'Empty bar', 'Prázdna os')
    : h === 'light'
      ? say(l, 'Lehká váha', 'Light weight', 'Ľahká váha')
      : say(l, 'Střední váha', 'Medium weight', 'Stredná váha');

const roleName = (l: Lang, r: Role) => {
  const own = {
    learnA: say(l, 'Základy trhu', 'Snatch basics', 'Základy trhu'),
    learnB: say(l, 'Základy nadhozu', 'Clean & jerk basics', 'Základy nadhodu'),
    learnC: say(l, 'Všechno dohromady', 'Putting it together', 'Všetko dokopy'),
    joy: say(l, 'Celé tělo', 'Full body', 'Celé telo'),
    joyA: say(l, 'Trénink A', 'Workout A', 'Tréning A'),
    joyB: say(l, 'Trénink B', 'Workout B', 'Tréning B'),
    joyC: say(l, 'Trénink C', 'Workout C', 'Tréning C'),
    powA: say(l, 'Výbušnost', 'Power', 'Výbušnosť'),
    powB: say(l, 'Rychlost a síla', 'Speed and strength', 'Rýchlosť a sila'),
    powC: say(l, 'Lehčí den', 'Lighter day', 'Ľahší deň'),
    snatch2: say(l, 'Lehčí trh', 'Lighter snatch', 'Ľahší trh'),
    cj2: say(l, 'Lehčí nadhoz', 'Lighter clean & jerk', 'Ľahší nadhod'),
  };
  return {
    ...own,
    snatch: say(l, 'Trh', 'Snatch', 'Trh'),
    cj: say(l, 'Nadhoz', 'Clean & jerk', 'Nadhod'),
    jerk: say(l, 'Výraz', 'Jerk', 'Výraz'),
    full: say(l, 'Trh i nadhoz', 'Both lifts', 'Trh aj nadhod'),
    speed: say(l, 'Rychlost', 'Speed', 'Rýchlosť'),
    easy: say(l, 'Lehká technika', 'Easy technique', 'Ľahká technika'),
  }[r];
};

export const goalName = (l: Lang, g: TailorGoal) =>
  ({
    basics: say(l, 'Úplné základy', 'The very basics', 'Úplné základy'),
    casual: say(l, 'Vzpírání pro radost', 'Lifting for fun', 'Vzpieranie pre radosť'),
    comeback: say(l, 'Návrat po pauze', 'Back after a break', 'Návrat po pauze'),
    power: say(l, 'Výbušnost pro jiný sport', 'Power for another sport', 'Výbušnosť pre iný šport'),
    total: say(l, 'Trh i nadhoz', 'Snatch and C&J', 'Trh aj nadhod'),
    snatch: say(l, 'Trh', 'Snatch', 'Trh'),
    cj: say(l, 'Nadhoz', 'Clean & jerk', 'Nadhod'),
    technique: say(l, 'Technika', 'Technique', 'Technika'),
    strength: say(l, 'Síla', 'Strength', 'Sila'),
    competition: say(l, 'Příprava na závody', 'Competition prep', 'Príprava na preteky'),
  })[g];

/** osa, se kterou člověk začíná */
export const startBar = (a: Pick<TailorAnswers, 'gender' | 'weightKg'>) => (a.weightKg < 45 ? 10 : a.gender === 'F' ? 15 : 20);

/** Náročnost po týdnech ze stejné tabulky jako procenta. Míň opakování se stejnou váhou je lehčí, proto se s nimi počítá. */
export function rpeByWeek(at: { pct: number; reps: number }[], base: number, goal: TailorGoal) {
  if (!at.length) return [base];
  const back = goal === 'comeback';
  const effort = (v: { pct: number; reps: number }) => v.pct + v.reps * 2.5;
  const first = back ? Math.min(6, base) : base;
  const top = back ? 7.5 : goal === 'competition' ? 9 : 8.5;
  return at.map((v) => {
    const x = first + (effort(v) - effort(at[0])) / (back ? 8 : 4);
    return Math.round(Math.min(top, Math.max(Math.min(first, 6), x)) * 2) / 2;
  });
}

const mergeSets = (rows: Slot['sets']): Slot['sets'] =>
  rows.reduce<Slot['sets']>((out, [sets, reps, d]) => {
    const last = out[out.length - 1];
    if (last?.[1] !== reps) return [...out, [sets, reps, d]];
    return [...out.slice(0, -1), [last[0] + sets, reps, last[2]]];
  }, []);

function planNote(a: TailorAnswers, l: Lang) {
  const parts: string[] = [];
  if (byWords(a))
    parts.push(
      say(
        l,
        'První týden začni radši lehčeji. S lehkou váhou je každé opakování rychlé a čisté. Se střední ti u dřepu zbyde síla ještě asi na 3 opakování. Přidej až po dvou čistých trénincích po sobě, nejvýš 2,5 kg, u trhu a nadhozu do 40 kg jen 1 kg.',
        'Go easy in the first week. With a light weight every rep is fast and clean. With a medium one you could squat about 3 more reps. Add weight only after two clean sessions in a row, 2.5 kg at most, and just 1 kg in the snatch and C&J below 40 kg.',
        'Prvý týždeň začni radšej ľahšie. S ľahkou váhou je každé opakovanie rýchle a čisté. So strednou ti pri drepe ostane sila ešte asi na 3 opakovania. Pridaj až po dvoch čistých tréningoch po sebe, najviac 2,5 kg, pri trhu a nadhode do 40 kg len 1 kg.',
      ),
    );
  if (a.goal === 'basics')
    parts.push(
      {
        1: say(
          l,
          'Další krok: až zvládneš 5 dřepů s osou nad hlavou a 5 vpředu s patami na zemi, sestav si další krok.',
          'Next step: once you can do 5 overhead squats and 5 front squats with your heels down, build the next step.',
          'Ďalší krok: keď zvládneš 5 drepov s osou nad hlavou a 5 vpredu s pätami na zemi, zostav si ďalší krok.',
        ),
        2: say(
          l,
          'Další krok: až budou ve dvou trénincích po sobě aspoň 4 z 5 nástupů čisté, sestav si další krok.',
          'Next step: once at least 4 of 5 sets are clean in two sessions in a row, build the next step.',
          'Ďalší krok: keď budú v dvoch tréningoch po sebe aspoň 4 z 5 nástupov čisté, zostav si ďalší krok.',
        ),
        3: say(
          l,
          'Další krok: až dáš v jednom tréninku 5 čistých trhů a 5 čistých nadhozů ze země, základy máš hotové. Vyber si zaměření Trh i nadhoz.',
          'Next step: once you make 5 clean snatches and 5 clean C&Js from the floor in one session, the basics are done. Pick the Snatch and C&J focus.',
          'Ďalší krok: keď dáš v jednom tréningu 5 čistých trhov a 5 čistých nadhodov zo zeme, základy máš hotové. Vyber si zameranie Trh aj nadhod.',
        ),
      }[a.stage ?? 1],
    );
  if (a.goal === 'comeback')
    parts.push(
      say(
        l,
        'Během návratu nezkoušej maxima. Po nemoci nebo úrazu se nejdřív poraď s lékařem nebo fyzioterapeutem.',
        'Don’t test your maxes during the return. After an illness or injury, talk to a doctor or physio first.',
        'Počas návratu neskúšaj maximá. Po chorobe alebo úraze sa najprv poraď s lekárom alebo fyzioterapeutom.',
      ),
    );
  if (a.goal === 'comeback' && !byWords(a) && (a.load ?? 'kg') === 'kg' && (a.pause === 'half' || a.pause === 'year'))
    parts.push(
      say(
        l,
        'Kolem pátého týdne si maxima znovu odhadni, stará už nemusí platit.',
        'Around week five, estimate your maxes again. The old ones may no longer hold.',
        'Okolo piateho týždňa si maximá znova odhadni, staré už nemusia platiť.',
      ),
    );
  if (a.goal === 'competition')
    parts.push(
      say(
        l,
        'Když ti dvě jedničky po sobě nevyjdou, ten den s těžkými pokusy skonči.',
        'If you miss two singles in a row, stop the heavy attempts for that day.',
        'Keď ti dva jednotlivé pokusy po sebe nevyjdú, ten deň s ťažkými pokusmi skonči.',
      ),
    );
  if (a.age < 18)
    parts.push(
      say(
        l,
        'Trénuj pod dohledem trenéra a maxima bez něj nezkoušej.',
        'Train with a coach present and never test maxes alone.',
        'Trénuj pod dohľadom trénera a maximá bez neho neskúšaj.',
      ),
    );
  return parts.join(' ') || undefined;
}

/** proč je plán složený podle zvoleného zaměření */
function goalReason(a: TailorAnswers, l: Lang): string {
  const beginner = a.level === 'new';
  const learn = say(
    l,
    'Základem je technika. Pohyby se učíš po částech, s lehkou vahou a často.',
    'Technique comes first. You learn the lifts in parts, with light weights and often.',
    'Základom je technika. Pohyby sa učíš po častiach, s ľahkou váhou a často.',
  );
  switch (a.goal) {
    case 'basics':
      return say(
        l,
        ...({
          1: [
            'Nejdřív polohy: dřep s osou nad hlavou, dřep vpředu a rovný tlak. Bez nich se trh ani nadhoz naučit nedá.',
            'Positions first: the overhead squat, the front squat and a straight press. Without them you can’t learn the lifts.',
            'Najprv polohy: drep s osou nad hlavou, drep vpredu a rovný tlak. Bez nich sa trh ani nadhod naučiť nedá.',
          ],
          2: [
            'Teď trh a přemístění z visu, kde je pohyb nejkratší, a k tomu výraz.',
            'Now the snatch and clean from the hang, where the movement is shortest, plus the jerk.',
            'Teraz trh a premiestnenie z visu, kde je pohyb najkratší, a k tomu výraz.',
          ],
          3: [
            'Celý trh a nadhoz ze země, vedle toho dál kratší pohyb z visu a od kolen.',
            'The full lifts from the floor, alongside shorter work from the hang and the knees.',
            'Celý trh a nadhod zo zeme, popri tom ďalej kratší pohyb z visu a od kolien.',
          ],
        }[a.stage ?? 1] as [string, string, string]),
      );
    case 'casual':
      return say(
        l,
        'Trochu vzpírání, dřep a něco na celé tělo. Bez počítání procent a bez honění maxim.',
        'Some weightlifting, a squat and something for the whole body. No percentages, no chasing maxes.',
        'Trochu vzpierania, drep a niečo na celé telo. Bez počítania percent a bez naháňania maxím.',
      );
    case 'comeback':
      return byWords(a)
        ? say(
            l,
            'Pohyby si připomeneš po částech, s lehkou vahou a s míň nástupy, ať si tělo zase zvykne.',
            'You go back over the lifts in parts, with light weights and fewer sets, so your body can get used to it again.',
            'Pohyby si pripomenieš po častiach, s ľahkou váhou a s menej nástupmi, nech si telo zase zvykne.',
          )
        : say(
            l,
            'Začínáš s lehčími vahami a s míň nástupy. Síla se vrací rychle, šlachy a klouby potřebují víc času.',
            'You start with lighter weights and fewer sets. Strength returns fast, tendons and joints need longer.',
            'Začínaš s ľahšími váhami a s menej nástupmi. Sila sa vracia rýchlo, šľachy a kĺby potrebujú viac času.',
          );
    case 'power':
      return say(
        l,
        'Rychlé přemístění, výskoky a dřepy. Tréninků je málo, ať ti zbyde síla na tvůj hlavní sport.',
        'Fast cleans, jumps and squats. Few sessions, so you stay fresh for your main sport.',
        'Rýchle premiestnenie, výskoky a drepy. Tréningov je málo, nech ti ostane sila na tvoj hlavný šport.',
      );
    case 'snatch':
      return beginner
        ? `${say(l, 'Trh zkoušíš častěji než nadhoz.', 'You practise the snatch more often than the C&J.', 'Trh skúšaš častejšie ako nadhod.')} ${learn}`
        : say(
            l,
            'Trh je v týdnu nejčastější a dostává cviky navíc. Nadhoz jen udržuješ.',
            'The snatch comes up most often and gets extra exercises. The C&J is kept ticking over.',
            'Trh je v týždni najčastejší a dostáva cviky navyše. Nadhod len udržuješ.',
          );
    case 'cj':
      return beginner
        ? `${say(l, 'Nadhoz zkoušíš častěji než trh.', 'You practise the C&J more often than the snatch.', 'Nadhod skúšaš častejšie ako trh.')} ${learn}`
        : say(
            l,
            'Přemístění a výraz jsou v týdnu nejčastější a dostávají cviky navíc. Trh jen udržuješ.',
            'Cleans and jerks come up most often and get extra exercises. The snatch is kept ticking over.',
            'Premiestnenie a výraz sú v týždni najčastejšie a dostávajú cviky navyše. Trh len udržuješ.',
          );
    case 'total':
      return beginner
        ? learn
        : say(
            l,
            'Trh a nadhoz jsou v tréninku první, dokud máš nejvíc sil. Tahy a dřepy je doplňují.',
            'The snatch and C&J come first, while you are fresh. Pulls and squats support them.',
            'Trh a nadhod sú v tréningu prvé, kým máš najviac síl. Ťahy a drepy ich dopĺňajú.',
          );
    case 'technique':
      return beginner
        ? learn
        : say(
            l,
            'Váhy jsou o něco lehčí a cviků z visu je víc, aby byl čas na čistý pohyb.',
            'Weights are a little lighter with more hang work, so there is room for clean movement.',
            'Váhy sú o niečo ľahšie a cvikov z visu je viac, aby bol čas na čistý pohyb.',
          );
    case 'strength':
      return say(
        l,
        'Víc dřepů a mrtvých tahů. Trh a nadhoz zůstávají, aby technika neodešla.',
        'More squats and deadlifts. The snatch and C&J stay in to keep your technique.',
        'Viac drepov a mŕtvych ťahov. Trh a nadhod zostávajú, aby technika neodišla.',
      );
    case 'competition':
      return beginner
        ? learn
        : say(
            l,
            'Váhy rostou až k nácviku závodních pokusů. V týdnu závodu už je jen lehká technika.',
            'Weights build up to practising competition attempts. Competition week is light technique only.',
            'Váhy rastú až k nácviku pretekových pokusov. V týždni pretekov už je len ľahká technika.',
          );
  }
}

function reasonsFor(a: TailorAnswers, l: Lang, x: { weeks: number | null; words: boolean; loose: boolean; problems: { p: Problem; ex: string[] }[]; notes: { id: NoteId; effect: 'done' | 'same' | 'time' }[] }): Reason[] {
  const r: Reason[] = [];
  const add = (icon: ReasonIcon, title: string, text: string) => r.push({ icon, title, text });

  add(
    'flag',
    goalName(l, a.goal),
    goalReason(a, l),
  );

  // u každé slabiny přesně to, co se do plánu opravdu dostalo
  for (const { p, ex } of x.problems) {
    const names = ex.map((id) => exerciseName(id, l));
    // poznámka (třeba bez stojanů i bez mrtvých tahů) může vyřadit všechny cviky na slabinu, ať se neztratí mlčky
    if (!names.length && !p.drills) {
      add(
        'fitness',
        fullProblemName(p, l),
        say(
          l,
          'Cviky na tohle nejdou dohromady s tvými poznámkami, proto v plánu nejsou.',
          'The exercises for this clash with your notes, so they are not in the plan.',
          'Cviky na toto nejdú dokopy s tvojimi poznámkami, preto v pláne nie sú.',
        ),
      );
      continue;
    }
    const parts = [
      problemText(p.why, l),
      names.length ? `${say(l, 'Navíc', 'Added', 'Navyše')}: ${names.join(', ')}.` : '',
    ];
    add('fitness', fullProblemName(p, l), parts.filter(Boolean).join(' '));
  }

  for (const { id, effect } of x.notes) {
    const n = ALL_NOTES.find((y) => y.id === id)!;
    add(
      'options',
      say(l, ...n.name),
      effect === 'done'
        ? say(l, ...n.done)
        : effect === 'time'
          ? say(l, 'Do tréninku se to už nevešlo. Pomůže víc času nebo míň zaškrtnutých věcí.', 'It didn’t fit into the session. More time or fewer picks would help.', 'Do tréningu sa to už nezmestilo. Pomôže viac času alebo menej zaškrtnutých vecí.')
          : say(l, 'Tenhle plán to nemění, vyhovuje ti už tak.', 'This plan already fits, so nothing had to change.', 'Tento plán to nemení, vyhovuje ti už tak.'),
    );
  }

  const apart = a.weekdays.every((w) => !a.weekdays.includes((w + 1) % 7));
  add(
    'time',
    say(l, `${a.weekdays.length}× týdně`, `${a.weekdays.length}× a week`, `${a.weekdays.length}× týždenne`),
    a.goal === 'casual'
      ? say(
          l,
          'Každý trénink stojí sám o sobě, takže nevadí, když nějaký vynecháš.',
          'Every session stands on its own, so missing one is fine.',
          'Každý tréning stojí sám o sebe, takže nevadí, keď nejaký vynecháš.',
        )
      : apart
      ? say(
          l,
          'Mezi tréninky máš vždycky den volna, proto je každý plnohodnotný.',
          'You always have a rest day in between, so every session is a full one.',
          'Medzi tréningami máš vždy deň voľna, preto je každý plnohodnotný.',
        )
      : a.weekdays.length >= 4 && a.level !== 'new'
        ? say(
            l,
            'Těžší dny se střídají s lehčími, ať se stihneš zotavit.',
            'Harder days alternate with lighter ones, so you can recover.',
            'Ťažšie dni sa striedajú s ľahšími, nech sa stihneš zotaviť.',
          )
        : say(
            l,
            'Každý den má jiný hlavní pohyb, ať neděláš dvakrát za sebou totéž.',
            'Each day has a different main lift, so you never repeat the same thing twice in a row.',
            'Každý deň má iný hlavný pohyb, nech nerobíš dvakrát za sebou to isté.',
          ),
  );

  const years = `${a.age} ${say(l, 'let', 'years', 'rokov')}`;
  if (a.age < 18)
    add(
      'person',
      years,
      say(
        l,
        'Váhy rostou opatrněji a maxima se nezkouší bez trenéra.',
        'Weights build more carefully and maxes are not tested without a coach.',
        'Váhy rastú opatrnejšie a maximá sa neskúšajú bez trénera.',
      ),
    );
  else if (a.age >= 55 && a.goal !== 'basics')
    add(
      'person',
      years,
      byWords(a) || a.goal === 'competition' || a.goal === 'comeback'
        ? say(l, 'Míň nástupů, ať stíháš regenerovat.', 'Fewer sets, so you can recover.', 'Menej nástupov, nech stíhaš regenerovať.')
        : say(
            l,
            'Míň nástupů a lehčí týden častěji, ať stíháš regenerovat.',
            'Fewer sets and an easier week more often, so you can recover.',
            'Menej nástupov a ľahší týždeň častejšie, nech stíhaš regenerovať.',
          ),
    );

  if (x.words && a.level !== 'new')
    add(
      'barbell',
      say(l, 'Váhy podle pocitu', 'Weights by feel', 'Váhy podľa pocitu'),
      say(
        l,
        'Zvol váhu, se kterou zvládneš všechna opakování čistě a ještě ti zbyde síla.',
        'Pick a weight you can lift cleanly for every rep with something left in the tank.',
        'Zvoľ váhu, s ktorou zvládneš všetky opakovania čisto a ešte ti ostane sila.',
      ),
    );
  else if (x.words)
    add(
      'barbell',
      say(l, `Začni s osou ${startBar(a)} kg`, `Start with a ${startBar(a)} kg bar`, `Začni s osou ${startBar(a)} kg`),
      say(
        l,
        'Váhu volíš podle pocitu. Přidávej až ve chvíli, kdy je každé opakování čisté.',
        'You choose the weight by feel. Add more only once every rep is clean.',
        'Váhu voliš podľa pocitu. Pridávaj až vtedy, keď je každé opakovanie čisté.',
      ),
    );
  else if (a.load === 'none')
    add(
      'barbell',
      say(l, 'Bez předepsaných vah', 'No set weights', 'Bez predpísaných váh'),
      say(
        l,
        'Plán ti řekne cviky, nástupy a opakování. Váhu volíš podle toho, jak ti to ten den jde.',
        'The plan gives you exercises, sets and reps. You pick the weight by how the day is going.',
        'Plán ti povie cviky, nástupy a opakovania. Váhu voliš podľa toho, ako ti to v ten deň ide.',
      ) +
        (x.weeks && x.weeks > 1 && a.goal !== 'comeback'
          ? a.goal === 'competition'
            ? say(
                l,
                ' Směrem k závodu přidávej.',
                ' Go heavier towards the meet.',
                ' Smerom k pretekom pridávaj.',
              )
            : say(
              l,
              ' V posledním týdnu je míň nástupů, uber i na váze.',
              ' The last week has fewer sets, so go lighter too.',
              ' V poslednom týždni je menej nástupov, uber aj na váhe.',
            )
          : ''),
    );
  else if (a.load === 'rpe')
    add(
      'barbell',
      say(l, 'Váhy podle RPE', 'Weights by RPE', 'Váhy podľa RPE'),
      say(
        l,
        'RPE 7 je u trhu a nadhozu rychlá a čistá činka, u dřepů a tahů by šla ještě 3 opakování. Náročnost se mění po týdnech, váhu volíš tak, aby seděla.',
        'RPE 7 is a fast, clean bar in the snatch and C&J, and 3 reps left in squats and pulls. The effort changes week by week and you pick the weight to match.',
        'RPE 7 je pri trhu a nadhode rýchla a čistá činka, pri drepoch a ťahoch by išli ešte 3 opakovania. Náročnosť sa mení po týždňoch, váhu voliš tak, aby sedela.',
      ),
    );
  else if (x.loose)
    add(
      'barbell',
      say(l, 'Váhy podle pocitu', 'Weights by feel', 'Váhy podľa pocitu'),
      say(
        l,
        'Kde neznáme maximum, řídíš se náročností RPE. RPE 7 je u trhu a nadhozu rychlá a čistá činka, u dřepů a tahů by šla ještě 3 opakování.',
        'Where we don’t know your max, go by RPE. RPE 7 is a fast, clean bar in the snatch and C&J, and 3 reps left in squats and pulls.',
        'Kde nepoznáme maximum, riadiš sa náročnosťou RPE. RPE 7 je pri trhu a nadhode rýchla a čistá činka, pri drepoch a ťahoch by išli ešte 3 opakovania.',
      ),
    );
  else if (x.weeks && x.weeks > 1 && a.goal !== 'competition')
    add(
      'trending-up',
      say(l, 'Váhy z tvých maxim', 'Weights from your maxes', 'Váhy z tvojich maxím'),
      say(
        l,
        ...((a.goal === 'comeback'
          ? [
              'Každý týden trochu přidají a přibudou i nástupy. Na konci si vyber další zaměření.',
              'They go up a little each week and so do the sets. At the end, pick your next focus.',
              'Každý týždeň trochu pridajú a pribudnú aj nástupy. Na konci si vyber ďalšie zameranie.',
            ]
          : [
              'Každý týden kousek přidají, poslední je lehčí. Když ti blok vyjde, uprav si maxima a sestav další.',
              'They go up a little each week and the last one is easier. If the block goes well, update your maxes and build the next one.',
              'Každý týždeň kúsok pridajú, posledný je ľahší. Keď ti blok vyjde, uprav si maximá a zostav ďalší.',
            ]) as [string, string, string]),
      ),
    );

  return r;
}

/* ------------------------------- celý plán ------------------------------- */

/** Kdy začít: dnes, nebo v pondělí, když už z týdne zbývá míň než polovina tréninků. */
export function startFor(weekdays: number[], now = new Date()) {
  const left = weekdays.filter((w) => w >= weekdayMon0(now)).length;
  return left * 2 >= weekdays.length ? now : nextMonday(now);
}

/**
 * Bloky před závodem: nakonec 6 až 9 týdnů i s týdnem závodu přípravy, před ní síla, před ní oba zdvihy, před nimi technika a znovu dokola.
 * Počítá se odzadu, takže po odtrénování prvního bloku vyjde zbytek stejně.
 */
export function blockRoadmap(weeks: number, age: number, start: Date): RoadBlock[] {
  const len = blockWeeks(age);
  const prep = 6 + ((weeks - 6) % len);
  const before: TailorGoal[] = ['strength', 'total', 'technique'];
  const n = (weeks - prep) / len;
  const list = [...Array.from({ length: n }, (_, i) => ({ goal: before[(n - 1 - i) % 3], weeks: len })), { goal: 'competition' as TailorGoal, weeks: prep }];
  let at = startOfWeek(start);
  return list.map((b, i) => {
    const from = toISODate(i ? at : start);
    at = addDays(at, b.weeks * 7);
    return { ...b, start: from };
  });
}

export function buildTailored(answers: TailorAnswers, lang: Lang, now = new Date()): TailoredPlan {
  const start = startFor(answers.weekdays, now);
  // i s týdnem, ve kterém se začíná
  const weeks = (answers.weeksToMeet ?? 0) + (toISODate(start) === toISODate(now) ? 1 : 0);
  if (answers.goal !== 'competition' || weeks <= prepMost(answers.age)) return buildBlock(answers, lang, now);
  const roadmap = blockRoadmap(weeks, answers.age, start);
  const first = buildBlock({ ...answers, goal: roadmap[0].goal }, lang, now);
  return {
    ...first,
    roadmap,
    plan: { ...first.plan, weeks: roadmap[0].weeks, block: true },
  };
}

/**
 * Týden závodu: jen technika trhu a nadhozu do 60 % maxima, naposled ve čtvrtek (závodí se většinou v sobotu)
 * a vždycky aspoň dva dny před závodem. Koho by to nechalo bez tréninku, ten má jeden v poslední možný den.
 */
function meetWeekDays(a: TailorAnswers, weekdays: number[], words: boolean, power: boolean, l: Lang): PlanDay[] {
  const last = Math.min(3, (a.meetDate ? weekdayMon0(parseISODate(a.meetDate)) : 5) - 2);
  if (last < 0) return [];
  const fits = weekdays.filter((w) => w <= last).slice(-3);
  const on = fits.length ? fits : [last];
  return on.map((w, i) => {
    const final = i === on.length - 1;
    const lift = (id: string, max: string, sets: [number, number, number][]) => {
      const known = !words && (a.load ?? 'kg') === 'kg' && !!a.maxes[max];
      const plain = words || a.load === 'none';
      const rows = plain ? ([[sets[0][0] + sets[1][0], sets[1][1], 0]] as typeof sets) : sets;
      return {
        id: uid('pe'),
        exerciseId: id,
        schemes: rows.map(([n, reps, pct]) => ({
          id: uid('ss'),
          sets: n,
          reps,
          load: (known ? { type: 'percent', value: pct, of: max } : plain ? { type: 'none' } : { type: 'rpe', value: pct > 55 ? 6 : 5 }) as LoadSpec,
        })),
        ...(known ? {} : { note: say(l, 'Lehká a rychlá činka', 'Light and fast bar', 'Ľahká a rýchla činka') }),
      };
    };
    return {
      id: uid('pd'),
      name: say(l, 'Technika před závodem', 'Pre-meet technique', 'Technika pred pretekmi'),
      weekdays: [w],
      exercises: [
        lift(power ? 'power_snatch' : 'snatch', 'snatch', final ? [[2, 2, 50], [2, 1, MEET_WEEK_MAX]] : [[2, 2, 50], [3, 2, MEET_WEEK_MAX]]),
        lift(power ? 'power_clean_jerk' : 'clean_jerk', 'clean_jerk', final ? [[2, 1, 50], [1, 1, MEET_WEEK_MAX]] : [[2, 1, 50], [3, 1, MEET_WEEK_MAX]]),
      ],
    };
  });
}

function buildBlock(answers: TailorAnswers, lang: Lang, now: Date): TailoredPlan {
  // po víc než roce se začíná znovu po částech, ať byla praxe jakákoli
  const a: TailorAnswers = answers.goal === 'comeback' && answers.pause === 'long' ? { ...answers, level: 'new' } : answers;
  const words = byWords(a);
  const meet = a.goal === 'competition';
  const weekdays = [...new Set(a.weekdays)].sort((x, y) => x - y);
  const roles = rolesFor(a, weekdays.length);
  // s prázdnou osou není z čeho ubírat, začátečník ji potřebuje co nejčastěji
  const allowed = notesFor(a.goal, a.level, a.pause, a.load);
  const notes = (a.notes ?? []).filter((id) => allowed.includes(id));
  const volume =
    (a.goal === 'basics' ? 1 : ageVolume(a.age) * (a.goal === 'comeback' && words ? 0.7 : 1)) * (notes.includes('less_sets') ? 0.8 : 1) *
    (notes.includes('tired') ? 0.9 : 1);
  const start = startFor(weekdays, now);
  const later = weekdayMon0(start) === 0 && toISODate(start) !== toISODate(now);

  const problems = asksWeak(a.goal) ? a.weak.flatMap((id) => getProblem(id) ?? []) : [];
  const raw = addExtras(roles.slice(0, weekdays.length).map((role) => slotsFor(role, a)), problems, a);
  const compose = (list: NoteId[]) =>
    addWanted(raw, list).map((slots, i) => ({
      role: roles[i],
      ...fit(list.length ? applyNotes(slots, list) : slots, a.minutes, volume, words, {
        most: list.includes('simple') ? 4 : undefined,
        rest: list.includes('long_rest') ? 1.2 : 1,
        warmup: list.includes('long_warmup') ? 10 : 0,
      }),
    }));
  const days = compose(notes);
  // o poznámce, která v tomhle plánu nemá co změnit nebo se nevešla, to řekneme na rovinu
  const same = (x: NoteId[], y: NoteId[]) => JSON.stringify(compose(x)) === JSON.stringify(compose(y));
  const plain = compose(notes.filter((n) => !EXTRA_FOR[n]));
  const setsOf = (list: typeof days, ids: string[]) => list.flatMap((d) => d.slots).reduce((n, s) => n + (ids.includes(s.id) ? countSets(s) : 0), 0);
  const effect = (id: NoteId): 'done' | 'same' | 'time' => {
    const extra = EXTRA_FOR[id];
    if (extra) {
      const as = EXTRA_AS[extra.id] ?? [extra.id];
      return setsOf(days, as) > setsOf(plain, as) ? 'done' : 'time';
    }
    if (id === 'less_sets' || id === 'tired' || !same(notes, notes.filter((x) => x !== id))) return 'done';
    // dvě poznámky mohou chtít totéž, pak platí obě
    if (!same([id], [])) return 'done';
    return id === 'more_sets' || id === 'more_squat' ? 'time' : 'same';
  };
  const applied = notes.map((id) => ({ id, effect: effect(id) }));
  const warmup = warmupFor(problems, lang);
  const table = words ? [] : weeksFor(a, later);
  const cap = meet ? (a.age < 18 ? 90 : 100) : liftCap(a.age);
  const isMeetWeek = (i: number) => meet && i === table.length - 1;

  let loose = false;
  const weekPcts: number[] = table.map(() => 0);
  const planDays: PlanDay[] = days.map(({ role, slots }, i) => ({
    id: uid('pd'),
    name: roleName(lang, role),
    weekdays: [weekdays[i]],
    ...(warmup ? { warmup } : {}),
    exercises: slots.map((s) => {
      const of = s.of ?? getExercise(s.id)?.pctOf ?? s.id;
      const weighted = !words && s.kind !== 'acc' && a.load !== 'none';
      const known = weighted && a.load !== 'rpe' && !!a.maxes[of];
      if (weighted && !known && of !== 'strict_press') loose = true;
      const note = [
        words && s.kind !== 'acc' ? hintText(lang, s.hint) : '',
        s.note ? say(lang, ...s.note) : '',
      ].filter(Boolean);
      return {
        id: uid('pe'),
        exerciseId: s.id,
        // bez vah se těžší a lehčí nástupy se stejnými opakováními neliší, tak jsou na jednom řádku
        schemes: (a.load === 'none' ? mergeSets(s.sets) : s.sets).map(([sets, reps, d]) => {
          const at = table.map((row, wi) => {
            const v = valueAt(row, s.load, reps, d, Math.min(cap, s.max ?? 100));
            // u dřepů platí strop jen z poznámky, věk hlídá jejich vlastní tabulka
            if (s.kind === 'squat' && s.max && s.load !== 'lift') v.pct = Math.min(v.pct, s.max);
            return isMeetWeek(wi) ? { ...v, pct: Math.min(v.pct, MEET_WEEK_MAX) } : v;
          });
          if (known && s.kind === 'lift') at.forEach((v, wi) => (weekPcts[wi] = Math.max(weekPcts[wi], v.pct)));
          const rpe = rpeByWeek(at, s.rpe, a.goal);
          const load: LoadSpec = !weighted
            ? { type: 'none' }
            : known
              ? { type: 'percent', value: at[0].pct, of }
              : { type: 'rpe', value: rpe[0] };
          const first = at[0]?.reps ?? reps;
          const byWeek: SchemeWeek[] = at.map((v, wi) => ({
            ...(known ? { pct: v.pct - at[0].pct } : weighted ? { rpe: rpe[wi] - rpe[0] } : {}),
            sets: table[wi].sets,
            ...(at.some((x) => x.reps !== first) ? { reps: v.reps } : {}),
          }));
          return { id: uid('ss'), sets, reps: first, load, ...(byWeek.length > 1 ? { byWeek } : {}) };
        }),
        ...(note.length ? { note: note.join('. ') } : {}),
      };
    }),
  }));

  const weeks = table.length || (meet ? Math.max(1, (a.weeksToMeet ?? 6) + (later ? 0 : 1)) : null);
  const lastDays = meet ? meetWeekDays(a, weekdays, words, notes.includes('only_power'), lang).map((d) => ({ ...d, ...(warmup ? { warmup } : {}) })) : undefined;
  // závod už tenhle týden: celý plán je týden závodu
  const only = weeks === 1 && !!lastDays?.length;
  // bez tréninku v týdnu závodu není co ukazovat
  if (lastDays && !lastDays.length) weekPcts.pop();
  const used = new Set(days.flatMap((d) => d.slots.map((s) => s.id)));
  const solved = problems
    .map((p) => ({ p, ex: picksOf(p, a).map(exerciseOf).filter((id) => used.has(id)) }))
    .filter(({ p, ex }) => ex.length || p.drills || notes.length);
  return {
    plan: {
      name: goalName(lang, a.goal),
      days: only ? lastDays! : planDays,
      ...(lastDays && !only ? { lastDays } : {}),
      weeks,
      weeklyIncrementPct: 0,
      note: [planNote(a, lang), a.noteText?.trim() ? `${say(lang, 'Tvoje poznámka', 'Your note', 'Tvoja poznámka')}: ${a.noteText.trim()}` : '']
        .filter(Boolean)
        .join('\n') || undefined,
    },
    minutes: only ? lastDays!.map(() => 30) : days.map((d) => d.minutes),
    startDate: toISODate(later ? start : now),
    weekPcts: weekPcts.some(Boolean) ? weekPcts : [],
    reasons: reasonsFor(a, lang, { weeks, words, loose, problems: solved, notes: applied }),
  };
}
