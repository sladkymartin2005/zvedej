/**
 * Čísla, podle kterých se skládá trénink na míru, oddělená od logiky, aby je mohl trenér projít a přepsat.
 * Odkud jsou: docs/trenink-na-miru.md. Procenta jsou z maxima trhu, nadhozu nebo dřepu.
 */
export interface Week {
  /** dvojky v trhu a nadhozu; trojky mají o 3 míň, jedničky o 4 víc */
  dbl: number;
  /** nejtěžší jedničky týdne: trh a nadhoz */
  heavy: [snatch: number, cj: number];
  /** hlavní dřep vzadu: procenta a opakování */
  sq: [pct: number, reps: number];
  /** dřepy po třech (vpředu, s pauzou) */
  sq3: number;
  /** mrtvé tahy v trhovém a nadhozovém úchopu */
  dl: number;
  /** výtahy */
  hp: number;
  /** jaká část nástupů */
  sets: number;
}
const w = (dbl: number, heavy: number | [number, number], sq: [number, number], sq3: number, dl: number, hp: number, sets = 1): Week => ({
  dbl,
  heavy: typeof heavy === 'number' ? [heavy, heavy] : heavy,
  sq,
  sq3,
  dl,
  hp,
  sets,
});

/** běžný blok: tři týdny nahoru, ve třetím o něco míň nástupů, čtvrtý lehčí */
export const BLOCK: Record<'mid' | 'pro', Week[]> = {
  mid: [w(75, 80, [72, 5], 76, 90, 72), w(78, 84, [77, 4], 79, 95, 75), w(81, 88, [82, 3], 82, 100, 78, 0.8), w(68, 68, [66, 3], 68, 80, 70, 0.6)],
  pro: [w(78, 82, [75, 5], 79, 92, 75), w(80, 86, [80, 4], 82, 97, 78), w(83, 90, [85, 3], 85, 102, 80, 0.8), w(71, 71, [69, 3], 71, 82, 72, 0.6)],
};

/** příprava na závody: index = kolik týdnů zbývá do týdne závodu (0 = závodí se tento týden) */
export const MEET: Week[] = [
  w(76, 84, [78, 2], 75, 80, 70, 0.45),
  w(80, [94, 91], [86, 2], 82, 90, 75, 0.7),
  w(83, [92, 95], [90, 2], 86, 95, 78, 0.85),
  w(81, 91, [88, 2], 85, 100, 78, 0.95),
  w(79, 88, [85, 3], 83, 95, 76),
  w(74, 81, [75, 3], 75, 85, 70, 0.6),
  w(79, 90, [85, 3], 82, 95, 76, 0.85),
  w(77, 85, [81, 4], 80, 90, 74, 0.95),
  w(74, 80, [79, 5], 78, 88, 72),
];
/** v týdnu závodu strop pro první, druhý a každý další trénink */
export const MEET_WEEK_CAP = [84, 75, 60];
/** nejtěžší jednička přípravy */
export const meetPeak = (age: number, pro: boolean, weeks: number) =>
  Math.min(age < 18 ? 90 : age >= 65 ? 90 : age >= 50 ? 92 : pro ? 97 : 95, weeks <= 4 ? 92 : 100);

/** do 18 let a od 55 let se mimo závody nejde až k těžkým jedničkám */
export const liftCap = (age: number) => (age < 18 ? 80 : age >= 65 ? 85 : age >= 55 ? 88 : 100);
/** kolik nástupů zbude podle věku */
export const ageVolume = (age: number) => (age >= 65 ? 0.8 : age >= 55 ? 0.9 : 1);

/** návrat po pauze: [první týden v %, kolik přidat týdně, část nástupů po týdnech] */
export type Pause = 'weeks' | 'month' | 'half' | 'year' | 'long';
export const COMEBACK: Record<Exclude<Pause, 'long'>, { start: number; step: number; sets: number[] }> = {
  weeks: { start: 64, step: 4, sets: [0.7, 0.85, 1] },
  month: { start: 60, step: 4, sets: [0.6, 0.7, 0.85, 1] },
  half: { start: 52, step: 4, sets: [0.5, 0.6, 0.7, 0.8, 0.9, 1] },
  year: { start: 48, step: 3, sets: [0.5, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1] },
};
export function comebackWeeks(pause: Exclude<Pause, 'long'>, age: number): Week[] {
  const { start, step, sets } = COMEBACK[pause];
  const rows = sets.map((x, i) => {
    const p = start + step * i;
    return w(p, p + 4, [p, 5], p + 3, p + 16, p + 8, x);
  });
  // nad 65 let o týden pozvolnější začátek
  return age >= 65 ? [rows[0], ...rows] : rows;
}

/** z jakého sloupce týdne se počítají procenta */
export type LoadKey = 'lift' | 'heavySnatch' | 'heavyCj' | 'squat' | 'sq3' | 'dl' | 'hp' | 'press' | 'none';
type T3 = [cs: string, en: string, sk: string];
export interface Extra {
  kind: 'lift' | 'pull' | 'squat' | 'acc';
  load: LoadKey;
  sets: number;
  reps: number;
  /** o kolik bodů jinak než sloupec týdne */
  d?: number;
  note?: T3;
}
const HOLD: T3 = ['Dole vydrž 3 sekundy', 'Hold the bottom for 3 seconds', 'Dole vydrž 3 sekundy'];
const KNEE: T3 = ['Pauza 2 až 3 sekundy u kolen', 'Pause 2 to 3 seconds at the knees', 'Pauza 2 až 3 sekundy pri kolenách'];
const DEEP: T3 = ['Pauza 2 až 3 sekundy dole', 'Pause 2 to 3 seconds at the bottom', 'Pauza 2 až 3 sekundy dole'];

/** dávky cviků na konkrétní problémy; `:pauza` a `:vydrz` jsou stejný cvik jinak provedený */
export const EXTRA: Record<string, Extra> = {
  hang_snatch: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -6 },
  knee_snatch: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -4 },
  power_snatch: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -8 },
  muscle_snatch: { kind: 'lift', load: 'lift', sets: 3, reps: 4, d: -32 },
  snatch_balance: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -5 },
  'snatch_balance:vydrz': { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -5, note: HOLD },
  'overhead_squat:vydrz': { kind: 'lift', load: 'lift', sets: 3, reps: 3, d: -5, note: HOLD },
  'overhead_squat:lehce': { kind: 'lift', load: 'lift', sets: 3, reps: 5, d: -25, note: HOLD },
  hang_clean: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -6 },
  knee_clean: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -4 },
  power_clean: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -8 },
  jerk_rack: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -2 },
  split_jerk: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -6 },
  'split_jerk:vydrz': {
    kind: 'lift',
    load: 'lift',
    sets: 3,
    reps: 2,
    d: -8,
    note: ['V nůžkách vydrž 3 sekundy', 'Hold the split for 3 seconds', 'V nožniciach vydrž 3 sekundy'],
  },
  power_jerk: { kind: 'lift', load: 'lift', sets: 3, reps: 2, d: -8 },
  push_press: { kind: 'lift', load: 'lift', sets: 3, reps: 4, d: -14 },
  'jerk_dip:pauza': {
    kind: 'pull',
    load: 'dl',
    sets: 3,
    reps: 3,
    d: -7,
    note: ['Pauza 2 sekundy v podřepu', 'Pause 2 seconds in the dip', 'Pauza 2 sekundy v podrepe'],
  },
  jerk_drive: { kind: 'pull', load: 'dl', sets: 3, reps: 3, d: -2 },
  strict_press: { kind: 'pull', load: 'press', sets: 3, reps: 5, d: -4 },
  snatch_press: { kind: 'pull', load: 'press', sets: 3, reps: 5, d: -14 },
  snatch_high_pull: { kind: 'pull', load: 'hp', sets: 3, reps: 3 },
  clean_high_pull: { kind: 'pull', load: 'hp', sets: 3, reps: 3 },
  snatch_deadlift: { kind: 'pull', load: 'dl', sets: 3, reps: 3 },
  clean_deadlift: { kind: 'pull', load: 'dl', sets: 3, reps: 3 },
  'snatch_deadlift:pauza': { kind: 'pull', load: 'dl', sets: 3, reps: 3, d: -10, note: KNEE },
  'clean_deadlift:pauza': { kind: 'pull', load: 'dl', sets: 3, reps: 3, d: -10, note: KNEE },
  pause_squat: { kind: 'squat', load: 'sq3', sets: 3, reps: 3, d: -7, note: DEEP },
  front_squat: { kind: 'squat', load: 'sq3', sets: 3, reps: 3 },
  box_squat: { kind: 'squat', load: 'sq3', sets: 3, reps: 4, d: -7 },
  box_jump: { kind: 'acc', load: 'none', sets: 3, reps: 4 },
  back_ext: { kind: 'acc', load: 'none', sets: 3, reps: 12 },
  ab_wheel: { kind: 'acc', load: 'none', sets: 3, reps: 10 },
  good_morning: { kind: 'acc', load: 'none', sets: 3, reps: 6 },
};
/** ostatní doplňky: 3 × 8 */
export const extraFor = (spec: string): Extra => EXTRA[spec] ?? { kind: 'acc', load: 'none', sets: 3, reps: 8 };
/** cvik bez způsobu provedení */
export const exerciseOf = (spec: string) => spec.split(':')[0];
