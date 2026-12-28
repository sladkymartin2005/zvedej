import { getExercise } from '../data/exercises';
import { nextMonday, toISODate, weekdayMon0 } from './date';
import type { Lang } from './i18n';
import { uid } from './id';
import type { Gender, LoadSpec, PlanDay, TrainingPlan } from './types';

/**
 * Trénink na míru: z odpovědí sestaví plán. Bez serveru a bez náhody, stejné odpovědi dají vždy stejný plán.
 * Odkud jsou čísla: docs/trenink-na-miru.md
 */
/** zaměření tréninku */
export type TailorGoal = 'basics' | 'casual' | 'comeback' | 'power' | 'total' | 'snatch' | 'cj' | 'technique' | 'strength' | 'competition';
export type TailorLevel = 'new' | 'mid' | 'pro';
export type WeakPoint = 'none' | 'snatch' | 'clean' | 'jerk' | 'legs' | 'pull' | 'overhead';
export type Sore = 'none' | 'shoulder' | 'knee' | 'back';
export type SessionMinutes = 45 | 60 | 90 | 120;

export interface TailorAnswers {
  goal: TailorGoal;
  level: TailorLevel;
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  /** 0 = pondělí … 6 = neděle */
  weekdays: number[];
  minutes: SessionMinutes;
  /** jen u přípravy na závod: za kolik kalendářních týdnů se jede */
  weeksToMeet?: number;
  maxes: Record<string, number>;
  weak: WeakPoint;
  sore: Sore;
}

export type ReasonIcon = 'flag' | 'time' | 'person' | 'barbell' | 'fitness' | 'trending-up' | 'medkit' | 'body';
export interface Reason {
  icon: ReasonIcon;
  title: string;
  text: string;
}

export interface TailoredPlan {
  plan: Pick<TrainingPlan, 'name' | 'days' | 'weeks' | 'weeklyIncrementPct' | 'lastWeekMaxPct' | 'lastWeekSets' | 'note'>;
  /** odhad délky jednotlivých tréninků i s rozcvičením */
  minutes: number[];
  startDate: string;
  /** procenta hlavních cviků v jednotlivých týdnech; bez maxim prázdné */
  weekPcts: number[];
  reasons: Reason[];
}

/** nejvíc a nejmíň tréninků týdně podle zkušeností */
const DAY_LIMIT: Record<TailorLevel, [min: number, max: number]> = { new: [2, 4], mid: [2, 5], pro: [2, 6] };
/** některá zaměření mají vlastní rozsah, ať je zkušenost jakákoli */
const GOAL_DAYS: Partial<Record<TailorGoal, [min: number, max: number]>> = { basics: [2, 3], casual: [1, 3], comeback: [2, 4], power: [2, 3] };
export const dayLimit = (g: TailorGoal, l: TailorLevel) => GOAL_DAYS[g] ?? DAY_LIMIT[l];
/** plány, kde se váha volí slovem: bez procent, RPE a délky bloku */
const byWords = (a: Pick<TailorAnswers, 'goal' | 'level'>) => a.level === 'new' || a.goal === 'basics' || a.goal === 'casual';
/** na slabší stránku se ptáme jen tam, kde má plán prostor ji řešit; u jednoho zdvihu bez toho, co už zaměření pokrývá */
export const weakOptions = (g: TailorGoal, l: TailorLevel): WeakPoint[] =>
  l === 'new' || GOAL_DAYS[g]
    ? []
    : g === 'snatch'
      ? ['none', 'legs', 'pull', 'overhead']
      : g === 'cj'
        ? ['none', 'clean', 'jerk', 'legs', 'pull']
        : ['none', 'snatch', 'clean', 'jerk', 'legs', 'pull', 'overhead'];
export const asksMaxes = (g: TailorGoal, l: TailorLevel) => !byWords({ goal: g, level: l });
export const AGE_RANGE = [15, 90] as const;
export const HEIGHT_RANGE = [130, 220] as const;
export const WEIGHT_RANGE = [35, 200] as const;
export const MEET_WEEKS = [1, 8] as const;

const inRange = (v: number, [a, b]: readonly [number, number]) => Number.isFinite(v) && v >= a && v <= b;
export const validBody = (a: { age: number; heightCm: number; weightKg: number }) =>
  inRange(a.age, AGE_RANGE) && inRange(a.heightCm, HEIGHT_RANGE) && inRange(a.weightKg, WEIGHT_RANGE);

/** vyšší postava: činka jede delší dráhu */
export const isTall = (g: Gender, cm: number) => cm >= (g === 'M' ? 188 : 175);

/**
 * Co podle poměru maxim nejvíc zaostává. Poměry jsou trenérská zkušenost, ne měření, proto mají širokou toleranci
 * a aplikace výsledek jen nabídne.
 */
export function suggestWeak(m: Record<string, number>): Exclude<WeakPoint, 'none' | 'jerk' | 'overhead'> | null {
  const { snatch: sn, clean_jerk: cj, front_squat: fs, back_squat: bs } = m;
  if (!cj) return null;
  if ((bs && bs / cj < 1.2) || (fs && cj / fs > 0.95)) return 'legs';
  if (sn && sn / cj < 0.75) return 'snatch';
  if (sn && sn / cj > 0.86) return 'clean';
  if (bs && bs / cj > 1.5) return 'pull';
  return null;
}

/* ---------------------------- stavba tréninku ---------------------------- */

type Hint = 'bar' | 'light' | 'medium';
type Kind = 'lift' | 'pull' | 'squat' | 'acc';
interface Slot {
  id: string;
  kind: Kind;
  /** [nástupy, opakování, % maxima] */
  sets: [number, number, number][];
  rpe: number;
  hint: Hint;
  /** co má přednost, když se všechno nevejde do času (menší = důležitější) */
  prio: number;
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
  power: { 2: ['powA', 'powB'], 3: ['powA', 'powB', 'powC'] },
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

/** minuty na jeden nástup i s pauzou */
const SET_MIN: Record<Kind, number> = { lift: 2.5, pull: 2.5, squat: 3.5, acc: 1.5 };
/** nástupy, než se člověk dostane na pracovní váhu */
const RAMP_MIN: Record<Kind, number> = { lift: 3, pull: 0, squat: 2, acc: 0 };
const WARMUP: Record<SessionMinutes, number> = { 45: 8, 60: 10, 90: 12, 120: 15 };
const ORDER: Record<Kind, number> = { lift: 0, pull: 1, squat: 2, acc: 3 };
/** výskoky patří před dřepy, dokud jsou nohy čerstvé */
const orderOf = (s: Slot) => (s.id === 'box_jump' ? 0.5 : ORDER[s.kind]);

const slotMinutes = (s: Slot) => s.sets.reduce((a, [n]) => a + n * SET_MIN[s.kind], 0) + RAMP_MIN[s.kind];

/** o kolik ubrat nástupů podle věku */
const ageVolume = (age: number) => (age >= 65 ? 0.7 : age >= 55 ? 0.8 : age >= 45 ? 0.9 : 1);

function base(a: TailorAnswers) {
  const young = a.age < 18;
  const older = a.age >= 60 ? 4 : a.age >= 50 ? 2 : 0;
  const start = (a.level === 'pro' ? 75 : 72) - (a.goal === 'comeback' ? 12 : 0) - (young ? 2 : 0) - older;
  const lift = start - (a.goal === 'technique' ? 6 : 0);
  const squat = start;
  return { lift, squat };
}

function slotsFor(role: Role, a: TailorAnswers): Slot[] {
  const b = base(a);
  const beginner = a.level === 'new';
  const strength = a.goal === 'strength';
  const technique = a.goal === 'technique';
  const meet = a.goal === 'competition' && !beginner;
  const more = a.level === 'pro' && !GOAL_DAYS[a.goal] ? 1 : 0;
  const back = a.goal === 'comeback' ? 10 : 0;

  const lift = (id: string, sets: number, reps: number, d = 0, prio = 1, hint: Hint = 'light'): Slot => ({
    id,
    kind: 'lift',
    sets: [[sets + more - (strength && !beginner ? 1 : 0), reps, b.lift + d]],
    rpe: (d >= 5 ? 8 : d <= -6 ? 6 : 7) - (back ? 1 : 0),
    hint,
    prio,
  });
  const squat = (id: string, sets: number, reps: number, d = 0, prio = 2): Slot => ({
    id,
    kind: 'squat',
    sets: [[sets + more + (strength ? 1 : 0), reps, b.squat + d]],
    rpe: 7,
    hint: 'medium',
    prio,
  });
  const pull = (w: 'snatch' | 'clean', prio = 3): Slot => ({
    id: strength ? `${w}_deadlift` : `${w}_high_pull`,
    kind: 'pull',
    sets: [[3 + more, 3, (strength ? (w === 'snatch' ? 92 : 97) : 80) - back]],
    rpe: 7,
    hint: 'medium',
    prio,
  });
  const acc = (id: string, reps: number, prio = 5): Slot => ({ id, kind: 'acc', sets: [[3, reps, 0]], rpe: 0, hint: 'light', prio });
  /** nácvik závodních pokusů: dvě váhy po sobě */
  const attempts = (id: string): Slot => ({
    id,
    kind: 'lift',
    sets: [
      [2, 1, b.lift + 5],
      [2, 1, b.lift + 10],
    ],
    rpe: 8,
    hint: 'light',
    prio: 1,
  });

  switch (role) {
    // úplné základy: prázdná osa, pohyby po částech od nejjednodušších
    case 'learnA':
      return [
        lift('muscle_snatch', 3, 5, 0, 1, 'bar'),
        lift('hang_snatch', 4, 3, 0, 1.2, 'bar'),
        lift('overhead_squat', 3, 5, 0, 3, 'bar'),
        { ...squat('back_squat', 3, 6), hint: 'light' },
        acc('core', 15),
      ];
    case 'learnB':
      return [
        lift('hang_clean', 4, 3, 0, 1, 'bar'),
        lift('push_press', 3, 5, 0, 1.2, 'bar'),
        { ...squat('front_squat', 3, 5), hint: 'bar' },
        { ...squat('deadlift', 3, 5, 0, 3), kind: 'pull', hint: 'light' },
        acc('back_ext', 10),
      ];
    case 'learnC':
      return [
        lift('hang_snatch', 3, 3, 0, 1, 'bar'),
        lift('hang_clean', 3, 3, 0, 1.2, 'bar'),
        lift('split_jerk', 3, 3, 0, 1.4, 'bar'),
        { ...squat('back_squat', 3, 6), hint: 'light' },
        acc('core', 15),
      ];
    // pro radost: každý trénink je celý sám o sobě, takže nevadí nějaký vynechat
    case 'joy':
      return [
        lift(beginner ? 'hang_snatch' : 'snatch', 3, 2),
        lift(beginner ? 'hang_clean' : 'clean_jerk', 3, beginner ? 3 : 1, 0, 1.2),
        squat('back_squat', 3, 5),
        ...(beginner ? [lift('push_press', 3, 5, 0, 3)] : []),
        acc('row', 10),
        acc('core', 15, 6),
      ];
    case 'joyA':
      return [
        lift(beginner ? 'hang_snatch' : 'snatch', 4, beginner ? 3 : 2),
        squat('back_squat', 3, 5),
        lift('push_press', 3, 5, 0, 3),
        acc('row', 10),
        acc('core', 15, 6),
      ];
    case 'joyB':
      return [
        lift(beginner ? 'hang_clean' : 'clean_jerk', 4, beginner ? 3 : 1),
        ...(beginner ? [lift('split_jerk', 3, 2, 0, 1.5)] : []),
        squat('front_squat', 3, 5),
        acc('pullups', 6),
        acc('back_ext', 12, 6),
      ];
    case 'joyC':
      return [
        lift(beginner ? 'hang_clean' : 'power_clean', 4, 3),
        { ...squat('strict_press', 3, 6), kind: 'pull' },
        acc('lunges', 10, 3),
        acc('box_jump', 5, 4),
        acc('core', 15, 6),
      ];
    // výbušnost pro jiný sport: rychlé pohyby do polodřepu, ty se dají naučit dřív než celý trh
    case 'powA':
      return [
        lift(beginner ? 'hang_clean' : 'power_clean', 4, 3),
        acc('box_jump', 4, 1.5),
        squat('back_squat', 4, 4),
        acc('core', 15),
      ];
    case 'powB':
      return [
        beginner ? lift('push_press', 4, 4) : lift('power_snatch', 4, 2),
        squat('front_squat', 3, 4),
        ...(beginner ? [] : [lift('push_press', 3, 4, -10, 3)]),
        acc('row', 8, 4),
        acc('back_ext', 12),
      ];
    case 'powC':
      return [
        lift(beginner ? 'push_press' : 'power_jerk', 3, 3, -8),
        { ...pull('clean', 1.5), rpe: 7 },
        acc('lunges', 8, 2),
        acc('box_jump', 4, 3),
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
          squat('back_squat', 3, 5),
          ...(technique ? [] : [pull('snatch', 4)]),
          lift('overhead_squat', 3, 5, 0, 4.5, 'bar'),
          acc('core', 15),
        ];
      case 'cj':
        return [
          ...(a.goal === 'snatch' ? [lift('hang_snatch', 3, 2, 0, 1.2)] : []),
          lift('hang_clean', technique ? 5 : 4, 3),
          // výraz musí zůstat i v krátkém tréninku, jinak by ho začátečník se dvěma dny netrénoval
          lift('split_jerk', 3, 2, 0, 1.5),
          squat('front_squat', 3, 5),
          ...(technique ? [] : [pull('clean', 4)]),
          acc('back_ext', 12),
        ];
      case 'snatch2':
        return [
          lift('hang_snatch', 4, 2),
          lift('overhead_squat', 3, 5, 0, 1.8, 'bar'),
          pull('snatch', 3),
          squat('back_squat', 3, 5),
          acc('core', 15),
        ];
      case 'cj2':
        return [
          lift('hang_clean', 4, 2),
          lift('push_press', 3, 4, 0, 1.8),
          pull('clean', 3),
          squat('front_squat', 3, 5),
          acc('core', 15),
        ];
      case 'jerk':
        return [
          lift('push_press', 4, 4),
          lift('split_jerk', 4, 2, 0, 2),
          lift('overhead_squat', 3, 5, 0, 3, 'bar'),
          acc('core', 15),
          acc('pullups', 6, 6),
        ];
      default:
        return [lift('snatch', 4, 2), lift('clean_jerk', 4, 1), acc('back_ext', 12), acc('pullups', 6, 6)];
    }

  // delší trénink (90 minut a víc) dostane k hlavnímu pohybu ještě lehčí druhý
  switch (role) {
    case 'snatch':
      return [
        // zdvih, který se jen udržuje, má míň nástupů a žádné tahy navíc
        lift('snatch', a.goal === 'cj' ? 4 : 5, 2),
        ...(technique
          ? [lift(isTall(a.gender, a.heightCm) ? 'knee_snatch' : 'hang_snatch', 4, 2, -4, 3)]
          : a.goal === 'cj'
            ? []
            : [pull('snatch')]),
        squat('back_squat', 4, 5),
        a.goal === 'snatch' ? lift('hang_snatch', 3, 2, -6, 2.5) : lift('power_clean', 4, 2, -8, 4),
        acc('core', 15),
      ];
    case 'cj':
      return [
        lift('clean_jerk', a.goal === 'snatch' ? 4 : 5, 1),
        ...(technique
          ? [lift(isTall(a.gender, a.heightCm) ? 'knee_clean' : 'hang_clean', 4, 2, -4, 3)]
          : a.goal === 'snatch'
            ? []
            : [pull('clean')]),
        squat('front_squat', 4, 3),
        a.goal === 'cj' ? lift('hang_clean', 3, 2, -6, 2.5) : lift('power_snatch', 4, 2, -8, 4),
        acc('back_ext', 12),
      ];
    case 'jerk':
      return [
        lift('power_snatch', 4, 2, -8),
        lift('jerk_rack', 4, 2, -2, 2),
        lift('push_press', 3, 4, -14, 3),
        technique ? lift('snatch_balance', 3, 2, -14, 4) : acc('pullups', 6, 4),
        acc('core', 15),
      ];
    case 'snatch2':
      return [
        lift('power_snatch', 4, 2, -6),
        lift('snatch_balance', 3, 2, -14, 1.9),
        squat('front_squat', 3, 3),
        pull('snatch'),
        acc('core', 15),
      ];
    case 'cj2':
      return [
        lift('power_clean', 4, 2, -6),
        lift('jerk_rack', 4, 2, -2, 1.9),
        squat('back_squat', 3, 3, 5),
        pull('clean'),
        acc('core', 15),
      ];
    case 'full':
      return meet
        ? [attempts('snatch'), attempts('clean_jerk'), squat('back_squat', 2, 2, 5, 3), acc('back_ext', 12)]
        : [
            lift('snatch', 4, 1, a.age < 18 ? 2 : 5),
            lift('clean_jerk', 4, 1, a.age < 18 ? 2 : 5),
            squat('back_squat', 3, 3, 5, strength ? 1.5 : 3),
            acc('pullups', 6),
            acc('back_ext', 12, 6),
          ];
    case 'speed':
      return [
        lift('hang_snatch', 4, 2, -8),
        lift('power_clean', 4, 2, -8, 2),
        { ...squat('strict_press', 3, 5, -6, 3), kind: 'pull' },
        acc('row', 8, strength ? 3.5 : 5),
        ...(strength ? [acc('bulgarian', 8, 4)] : []),
      ];
    default:
      return [lift('snatch_balance', 3, 2, -14), lift('power_jerk', 3, 2, -12, 2), acc('core', 15), acc('back_ext', 12)];
  }
}

/** Slabší stránka: cviky navíc. Kam patří: první den z `on`, který v týdnu je. */
const FOCUS: Record<Exclude<WeakPoint, 'none'>, { on: Role[]; id: string; sets: number; reps: number; d: number; kind: Kind }[]> = {
  snatch: [
    { on: ['snatch'], id: 'hang_snatch', sets: 3, reps: 2, d: -6, kind: 'lift' },
    { on: ['jerk', 'cj'], id: 'snatch_balance', sets: 3, reps: 2, d: -14, kind: 'lift' },
  ],
  clean: [
    { on: ['cj'], id: 'hang_clean', sets: 3, reps: 2, d: -6, kind: 'lift' },
    { on: ['jerk', 'snatch'], id: 'power_clean', sets: 3, reps: 2, d: -8, kind: 'lift' },
  ],
  jerk: [
    { on: ['cj'], id: 'jerk_rack', sets: 3, reps: 2, d: -2, kind: 'lift' },
    { on: ['jerk', 'snatch'], id: 'power_jerk', sets: 3, reps: 2, d: -8, kind: 'lift' },
  ],
  legs: [
    { on: ['jerk', 'full', 'snatch'], id: 'pause_squat', sets: 3, reps: 3, d: -4, kind: 'squat' },
    { on: ['speed'], id: 'lunges', sets: 3, reps: 8, d: 0, kind: 'acc' },
  ],
  pull: [
    { on: ['cj'], id: 'clean_deadlift', sets: 3, reps: 3, d: 20, kind: 'pull' },
    { on: ['jerk', 'full', 'snatch'], id: 'snatch_deadlift', sets: 3, reps: 3, d: 18, kind: 'pull' },
  ],
  overhead: [
    { on: ['snatch'], id: 'overhead_squat', sets: 3, reps: 3, d: -14, kind: 'lift' },
    { on: ['jerk', 'cj'], id: 'snatch_balance', sets: 3, reps: 2, d: -14, kind: 'lift' },
  ],
};

/** Co cvičit místo cviků, které bolavé místo zatěžují nejvíc; null = vynechat. */
const SWAP: Record<Exclude<Sore, 'none'>, Record<string, string | null>> = {
  shoulder: {
    muscle_snatch: 'snatch_deadlift',
    snatch: 'power_clean',
    hang_snatch: 'hang_clean',
    knee_snatch: 'hang_clean',
    power_snatch: 'hang_clean',
    clean_jerk: 'clean',
    split_jerk: 'jerk_dip',
    jerk_rack: 'jerk_dip',
    power_jerk: 'jerk_dip',
    push_press: 'jerk_dip',
    overhead_squat: null,
    snatch_balance: null,
    snatch_high_pull: 'snatch_deadlift',
    clean_high_pull: 'clean_deadlift',
    strict_press: null,
    pullups: 'back_ext',
    back_squat: 'front_squat',
    pause_squat: 'front_squat',
  },
  knee: {
    snatch: 'power_snatch',
    clean_jerk: 'power_clean_jerk',
    hang_snatch: 'power_snatch',
    hang_clean: 'power_clean',
    knee_snatch: 'power_snatch',
    knee_clean: 'power_clean',
    split_jerk: 'push_press',
    jerk_rack: 'push_press',
    power_jerk: 'push_press',
    overhead_squat: null,
    snatch_balance: null,
    back_squat: 'box_squat',
    front_squat: 'box_squat',
    pause_squat: 'box_squat',
    lunges: 'hip_thrust',
    box_jump: null,
    bulgarian: 'hip_thrust',
  },
  back: {
    snatch: 'hang_snatch',
    power_snatch: 'hang_snatch',
    clean_jerk: 'hang_clean',
    power_clean: 'hang_clean',
    snatch_high_pull: null,
    clean_high_pull: null,
    snatch_deadlift: null,
    clean_deadlift: null,
    deadlift: null,
    muscle_snatch: 'hang_snatch',
    back_squat: 'front_squat',
    pause_squat: 'front_squat',
    row: 'db_row',
    back_ext: 'core',
  },
};

function applySore(slots: Slot[], sore: Sore): Slot[] {
  if (sore === 'none') return slots;
  const seen = new Set<string>();
  return slots.flatMap((s) => {
    const to = SWAP[sore][s.id];
    if (to === null) return [];
    const id = to ?? s.id;
    if (seen.has(id)) return [];
    seen.add(id);
    const acc = getExercise(id)?.group === 'accessory';
    return [
      {
        ...s,
        id,
        kind: acc ? ('acc' as const) : s.kind,
        rpe: s.rpe && Math.max(5, s.rpe - 1),
        hint: s.hint === 'medium' ? ('light' as const) : s.hint,
        sets: s.sets.map(([n, r, p]): Slot['sets'][number] => [n, acc ? Math.max(8, r) : r, Math.max(40, p - 8)]),
      },
    ];
  });
}

/** Nechá v tréninku to nejdůležitější, co se vejde do času; pořadí je od nejrychlejších cviků po doplňky. */
function fit(slots: Slot[], minutes: SessionMinutes, volume: number) {
  const budget = minutes - WARMUP[minutes];
  const out: Slot[] = [];
  let used = 0;
  for (const s of [...slots].sort((x, y) => x.prio - y.prio)) {
    let slot = s;
    // důležitý cvik se radši zkrátí, než aby vypadl
    while (used + slotMinutes(slot) > budget && slot.prio <= 2 && slot.sets[0][0] > 2)
      slot = { ...slot, sets: slot.sets.map(([n, r, p]) => [Math.max(2, n - 1), r, p]) };
    if (out.length && used + slotMinutes(slot) > budget) continue;
    out.push(slot);
    used += slotMinutes(slot);
  }
  const sorted = out.map((s, i) => ({ s, i })).sort((x, y) => orderOf(x.s) - orderOf(y.s) || x.i - y.i);
  // ubírá se až z vybraných cviků, jinak by se do ušetřeného času vešel další
  const list = sorted.map(({ s }) => ({
    ...s,
    sets: s.sets.map(([n, r, p]): Slot['sets'][number] => [volume < 1 ? Math.max(2, Math.ceil(n * volume - 0.5)) : n, r, p]),
  }));
  const total = list.reduce((sum, s) => sum + slotMinutes(s), WARMUP[minutes]);
  return { slots: list, minutes: Math.round(total / 5) * 5 };
}

/* --------------------------------- texty --------------------------------- */

const say = (l: Lang, cs: string, en: string, sk: string) => (l === 'en' ? en : l === 'sk' ? sk : cs);

const hintText = (l: Lang, h: Hint) =>
  h === 'bar'
    ? say(l, 'Prázdná osa', 'Empty bar', 'Prázdna os')
    : h === 'light'
      ? say(l, 'Lehká váha', 'Light weight', 'Ľahká váha')
      : say(l, 'Střední váha', 'Medium weight', 'Stredná váha');

const roleName = (l: Lang, r: Role, sore: Sore) => {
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
  // při bolavém rameni se nezvedá nad hlavu, názvy podle trhu a nadhozu by lhaly
  if (sore === 'shoulder')
    return {
      ...own,
      learnA: say(l, 'Tahy a dřep', 'Pulls and squat', 'Ťahy a drep'),
      learnB: say(l, 'Základy přemístění', 'Clean basics', 'Základy premiestnenia'),
      snatch2: say(l, 'Lehčí tahy a dřep', 'Lighter pulls and squat', 'Ľahšie ťahy a drep'),
      cj2: say(l, 'Lehčí přemístění', 'Lighter clean', 'Ľahšie premiestnenie'),
      snatch: say(l, 'Tahy a dřep', 'Pulls and squat', 'Ťahy a drep'),
      cj: say(l, 'Přemístění', 'Clean', 'Premiestnenie'),
      jerk: say(l, 'Lehčí den', 'Lighter day', 'Ľahší deň'),
      full: say(l, 'Přemístění a síla', 'Clean and strength', 'Premiestnenie a sila'),
      speed: say(l, 'Rychlost', 'Speed', 'Rýchlosť'),
      easy: say(l, 'Lehký den', 'Easy day', 'Ľahký deň'),
    }[r];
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
    snatch: say(l, 'Lepší trh', 'Better snatch', 'Lepší trh'),
    cj: say(l, 'Lepší nadhoz', 'Better clean & jerk', 'Lepší nadhod'),
    technique: say(l, 'Lepší technika', 'Better technique', 'Lepšia technika'),
    strength: say(l, 'Víc síly', 'More strength', 'Viac sily'),
    competition: say(l, 'Příprava na závody', 'Competition prep', 'Príprava na preteky'),
  })[g];

/** osa, se kterou člověk začíná */
export const startBar = (a: Pick<TailorAnswers, 'gender' | 'weightKg'>) => (a.weightKg < 45 ? 10 : a.gender === 'F' ? 15 : 20);

function planNote(a: TailorAnswers, l: Lang) {
  const parts: string[] = [];
  if (byWords(a))
    parts.push(
      say(
        l,
        'První týden začni radši lehčeji. Lehká váha: zvládneš ještě aspoň 5 opakování navíc. Střední: ještě asi 3. Když jsou všechna opakování čistá, příště přidej nejvýš 2,5 kg.',
        'Go easy in the first week. Light weight: you could do at least 5 more reps. Medium: about 3 more. When every rep is clean, add at most 2.5 kg next time.',
        'Prvý týždeň začni radšej ľahšie. Ľahká váha: zvládneš ešte aspoň 5 opakovaní navyše. Stredná: ešte asi 3. Keď sú všetky opakovania čisté, nabudúce pridaj najviac 2,5 kg.',
      ),
    );
  if (a.goal === 'basics')
    parts.push(
      say(
        l,
        'Až ti pohyby s osou půjdou jistě, sestav si nový trénink se zaměřením Trh i nadhoz.',
        'Once the lifts with the bar feel solid, build a new plan with the Snatch and C&J focus.',
        'Keď ti pohyby s osou pôjdu isto, zostav si nový tréning so zameraním Trh aj nadhod.',
      ),
    );
  if (a.goal === 'competition')
    parts.push(
      say(
        l,
        'V týdnu závodu trénuj jen lehce a poslední dva dny před závodem odpočívej.',
        'In competition week train lightly and rest for the last two days before the meet.',
        'V týždni pretekov trénuj len ľahko a posledné dva dni pred pretekmi oddychuj.',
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
  // s bolavým ramenem se nad hlavu nezvedá, slib lepšího trhu by lhal
  if (a.sore === 'shoulder')
    return say(
      l,
      'Než se rameno zklidní, trénuješ hlavně tahy, přemístění a nohy. Pak si sestav trénink znovu.',
      'Until the shoulder settles, you mostly train pulls, cleans and legs. Then build a new plan.',
      'Kým sa rameno upokojí, trénuješ hlavne ťahy, premiestnenie a nohy. Potom si zostav tréning znova.',
    );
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
        'Začínáš s prázdnou osou a z visu, kde je pohyb nejkratší. Trh a nadhoz se skládají krok za krokem.',
        'You start with an empty bar and from the hang, where the movement is shortest. The lifts come together step by step.',
        'Začínaš s prázdnou osou a z visu, kde je pohyb najkratší. Trh a nadhod sa skladajú krok za krokom.',
      );
    case 'casual':
      return say(
        l,
        'Trochu vzpírání, dřep a něco na celé tělo. Bez počítání procent a bez honění maxim.',
        'Some weightlifting, a squat and something for the whole body. No percentages, no chasing maxes.',
        'Trochu vzpierania, drep a niečo na celé telo. Bez počítania percent a bez naháňania maxím.',
      );
    case 'comeback':
      return beginner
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
            'Trh a nadhoz jsou v tréninku první, dokud máš nejvíc sil. Výtahy a dřepy je doplňují.',
            'The snatch and C&J come first, while you are fresh. High pulls and squats support them.',
            'Trh a nadhod sú v tréningu prvé, kým máš najviac síl. Výťahy a drepy ich dopĺňajú.',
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
            'Váhy rostou až k nácviku závodních pokusů. V týdnu závodu plán výrazně ubere.',
            'Weights build up to practising competition attempts. In competition week the plan backs off.',
            'Váhy rastú až k nácviku pretekových pokusov. V týždni pretekov plán výrazne uberie.',
          );
  }
}

function reasonsFor(a: TailorAnswers, l: Lang, x: { weeks: number | null; words: boolean; loose: boolean; focus: boolean }): Reason[] {
  const r: Reason[] = [];
  const add = (icon: ReasonIcon, title: string, text: string) => r.push({ icon, title, text });

  add(
    'flag',
    goalName(l, a.goal),
    goalReason(a, l),
  );

  if (x.focus) {
    const [title, text] = {
      snatch: [
        say(l, 'Důraz na trh', 'Snatch focus', 'Dôraz na trh'),
        say(l, 'Trh z visu a spády navíc.', 'Extra hang snatches and snatch balances.', 'Trh z visu a spády navyše.'),
      ],
      clean: [
        say(l, 'Důraz na přemístění', 'Clean focus', 'Dôraz na premiestnenie'),
        say(l, 'Přemístění trénuješ ve víc dnech.', 'You clean on more days.', 'Premiestnenie trénuješ vo viacerých dňoch.'),
      ],
      jerk: [
        say(l, 'Důraz na výraz', 'Jerk focus', 'Dôraz na výraz'),
        say(l, 'Výraz trénuješ i samostatně ze stojanu.', 'You also jerk separately from the rack.', 'Výraz trénuješ aj samostatne zo stojana.'),
      ],
      legs: [
        say(l, 'Důraz na nohy', 'Leg focus', 'Dôraz na nohy'),
        say(l, 'Dřep s pauzou navíc.', 'Extra pause squats.', 'Drep s pauzou navyše.'),
      ],
      pull: [
        say(l, 'Důraz na tah', 'Pull focus', 'Dôraz na ťah'),
        say(l, 'Mrtvé tahy v trhovém i nadhozovém úchopu.', 'Deadlifts with both snatch and clean grip.', 'Mŕtve ťahy v trhovom aj nadhodovom úchope.'),
      ],
      overhead: [
        say(l, 'Jistota nad hlavou', 'Overhead stability', 'Istota nad hlavou'),
        say(l, 'Dřep s činkou nad hlavou a spády.', 'Overhead squats and snatch balances.', 'Drep s činkou nad hlavou a spády.'),
      ],
    }[a.weak as Exclude<WeakPoint, 'none'>];
    add('fitness', title, text);
  }

  if (a.sore !== 'none')
    add(
      'medkit',
      {
        shoulder: say(l, 'Šetříme rameno', 'Easy on the shoulder', 'Šetríme rameno'),
        knee: say(l, 'Šetříme koleno', 'Easy on the knee', 'Šetríme koleno'),
        back: say(l, 'Šetříme záda', 'Easy on the back', 'Šetríme chrbát'),
      }[a.sore],
      {
        shoulder: say(
          l,
          'Bez cviků nad hlavu a s nižší vahou. Když bolest nepřejde, zajdi k lékaři.',
          'No overhead work and lighter weights. If the pain does not go away, see a doctor.',
          'Bez cvikov nad hlavu a s nižšou váhou. Keď bolesť neprejde, zájdi k lekárovi.',
        ),
        knee: say(
          l,
          'Pohyby do polodřepu, dřep do sedu a nižší váha. Když bolest nepřejde, zajdi k lékaři.',
          'Power variations, box squats and lighter weights. If the pain does not go away, see a doctor.',
          'Pohyby do polodrepu, drep do sedu a nižšia váha. Keď bolesť neprejde, zájdi k lekárovi.',
        ),
        back: say(
          l,
          'Míň tahů ze země, dřep vpředu a nižší váha. Když bolest nepřejde, zajdi k lékaři.',
          'Less pulling from the floor, front squats and lighter weights. If the pain does not go away, see a doctor.',
          'Menej ťahov zo zeme, drep vpredu a nižšia váha. Keď bolesť neprejde, zájdi k lekárovi.',
        ),
      }[a.sore],
    );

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
  else if (a.age >= 45)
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
  else if (x.loose)
    add(
      'barbell',
      say(l, 'Váhy podle pocitu', 'Weights by feel', 'Váhy podľa pocitu'),
      say(
        l,
        'Kde neznáme maximum, řídíš se náročností RPE. RPE 7 znamená, že by šla ještě 3 opakování.',
        'Where we don’t know your max, go by RPE. RPE 7 means you could do 3 more reps.',
        'Kde nepoznáme maximum, riadiš sa náročnosťou RPE. RPE 7 znamená, že by išli ešte 3 opakovania.',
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
              'Každý týden přidají a po čtyřech týdnech jsi zpátky na běžném tréninku. Pak si vyber další zaměření.',
              'They go up each week and after four weeks you are back to normal training. Then pick your next focus.',
              'Každý týždeň pridajú a po štyroch týždňoch si späť na bežnom tréningu. Potom si vyber ďalšie zameranie.',
            ]
          : [
              'Každý týden kousek přidají, poslední je lehčí. Pak si sestavíš další blok.',
              'They go up a little each week and the last one is easier. Then you build the next block.',
              'Každý týždeň kúsok pridajú, posledný je ľahší. Potom si zostavíš ďalší blok.',
            ]) as [string, string, string]),
      ),
    );

  if (isTall(a.gender, a.heightCm) && a.goal === 'technique' && a.level !== 'new' && a.sore === 'none')
    add(
      'body',
      `${a.heightCm} cm`,
      say(
        l,
        'Činka u tebe jede delší dráhu, proto víc práce od kolen.',
        'The bar travels further for you, hence more work from the knees.',
        'Činka u teba ide dlhšiu dráhu, preto viac práce od kolien.',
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

export function buildTailored(a: TailorAnswers, lang: Lang, now = new Date()): TailoredPlan {
  const words = byWords(a);
  const comeback = a.goal === 'comeback' && !words;
  const weekdays = [...new Set(a.weekdays)].sort((x, y) => x - y);
  const roles = rolesFor(a, weekdays.length);
  const volume = ageVolume(a.age) * (a.goal === 'comeback' ? 0.8 : 1);
  const start = startFor(weekdays, now);
  const later = weekdayMon0(start) === 0 && toISODate(start) !== toISODate(now);

  const days = roles.slice(0, weekdays.length).map((role) => {
    let slots = slotsFor(role, a);
    // slabší stránka má přednost před doplňky a druhým lehkým pohybem; začátečník se učí všechno
    if (weakOptions(a.goal, a.level).includes(a.weak) && a.weak !== 'none')
      for (const f of FOCUS[a.weak]) {
        if (f.on.find((r) => roles.includes(r)) !== role) continue;
        const b = base(a);
        slots = [
          ...slots.filter((s) => s.id !== f.id),
          {
            id: f.id,
            kind: f.kind,
            sets: [[f.sets, f.reps, (f.kind === 'squat' ? b.squat : b.lift) + f.d]],
            rpe: f.d <= -6 ? 6 : 7,
            hint: 'light',
            prio: 1.8,
          },
        ];
      }
    return { role, ...fit(applySore(slots, a.sore), a.minutes, volume) };
  });

  let loose = false;
  let exact = false;
  const planDays: PlanDay[] = days.map(({ role, slots }, i) => ({
    id: uid('pd'),
    name: roleName(lang, role, a.sore),
    weekdays: [weekdays[i]],
    exercises: slots.map((s) => {
      const of = getExercise(s.id)?.pctOf ?? s.id;
      const known = !words && s.kind !== 'acc' && !!a.maxes[of];
      if (known) exact = true;
      else if (!words && s.kind !== 'acc' && of !== 'strict_press') loose = true;
      const load = (pct: number): LoadSpec =>
        s.kind === 'acc' || words ? { type: 'none' } : known ? { type: 'percent', value: pct, of } : { type: 'rpe', value: s.rpe };
      return {
        id: uid('pe'),
        exerciseId: s.id,
        schemes: s.sets.map(([sets, reps, pct]) => ({ id: uid('ss'), sets, reps, load: load(pct) })),
        ...(words && s.kind !== 'acc' ? { note: hintText(lang, s.hint) } : {}),
      };
    }),
  }));

  const meet = a.goal === 'competition';
  const weeks = meet ? Math.max(1, (a.weeksToMeet ?? 6) + (later ? 0 : 1)) : words ? null : a.age >= 45 && !comeback ? 3 : 4;
  // před závodem se přidá celkem nejvýš 10 %, ať je příprava jakkoli dlouhá
  const inc = words || !weeks ? 0 : meet ? (weeks > 2 ? Math.min(3, Math.floor(20 / (weeks - 2)) / 2) : 0) : comeback ? 4 : a.goal === 'technique' || a.goal === 'power' || a.age < 18 ? 2 : a.level === 'pro' ? 2.5 : 3;
  const main = base(a).lift - (a.sore === 'none' ? 0 : 8);
  // odlehčený týden je lehčí než ten první, v týdnu závodu se váhy vrátí na začátek přípravy
  // návrat po pauze naopak končí nejvýš, na běžných vahách
  const cap = comeback ? main + inc * 3 : meet ? main : main - 4;
  const focus = weakOptions(a.goal, a.level).includes(a.weak) && a.weak !== 'none' && days.some((d) => d.slots.some((s) => FOCUS[a.weak as Exclude<WeakPoint, 'none'>].some((f) => f.id === s.id)));
  return {
    plan: {
      name: goalName(lang, a.goal),
      days: planDays,
      weeks,
      weeklyIncrementPct: inc,
      ...(weeks && weeks > 0 && !comeback ? { ...(words ? {} : { lastWeekMaxPct: cap }), lastWeekSets: 0.6 } : {}),
      note: planNote(a, lang),
    },
    minutes: days.map((d) => d.minutes),
    startDate: toISODate(later ? start : now),
    weekPcts: weeks && exact ? Array.from({ length: weeks }, (_, i) => (i === weeks - 1 ? Math.min(cap, main + inc * i) : main + inc * i)) : [],
    reasons: reasonsFor(a, lang, { weeks, words: words, loose, focus }),
  };
}
