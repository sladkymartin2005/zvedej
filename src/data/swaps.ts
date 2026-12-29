/**
 * Náhrady cviků v tréninku: co má stejný účel a jak těžké to vůči sobě bývá. Poměry jsou trenérský odhad, ne měření,
 * člověk váhu před nástupem vidí a může ji změnit.
 */

/** náhrady podle účelu; nabízí se první tři, které v tréninku ještě nejsou */
const POOLS: [ids: string[], swaps: string[]][] = [
  [['snatch', 'power_snatch', 'hang_snatch', 'knee_snatch', 'shin_snatch', 'block_snatch', 'muscle_snatch'], ['power_snatch', 'hang_snatch', 'knee_snatch', 'snatch']],
  [['snatch_balance', 'overhead_squat'], ['overhead_squat', 'snatch_balance', 'front_squat']],
  [['clean_jerk', 'power_clean_jerk'], ['power_clean_jerk', 'clean', 'hang_clean', 'clean_jerk']],
  [['clean', 'power_clean', 'hang_clean', 'knee_clean', 'block_clean'], ['power_clean', 'hang_clean', 'knee_clean', 'clean']],
  [['jerk', 'split_jerk', 'power_jerk', 'jerk_rack', 'push_press', 'jerk_dip', 'jerk_drive'], ['split_jerk', 'power_jerk', 'push_press', 'jerk_rack']],
  [['back_squat', 'front_squat', 'pause_squat', 'box_squat'], ['front_squat', 'back_squat', 'pause_squat', 'lunges']],
  [['snatch_deadlift', 'snatch_high_pull', 'snatch_pull'], ['snatch_deadlift', 'snatch_high_pull', 'rdl']],
  [['clean_deadlift', 'clean_high_pull', 'clean_pull', 'deadlift'], ['clean_deadlift', 'clean_high_pull', 'deadlift', 'rdl']],
  [['strict_press', 'snatch_press', 'bench_press', 'db_press'], ['strict_press', 'push_press', 'db_press']],
  [['row', 'pullups', 'db_row', 'face_pull'], ['row', 'pullups', 'db_row']],
  [['back_ext', 'rdl', 'good_morning', 'glute_ham', 'reverse_hyper', 'hip_thrust'], ['back_ext', 'rdl', 'glute_ham', 'reverse_hyper']],
  [['core', 'ab_wheel'], ['core', 'ab_wheel']],
  [['lunges', 'bulgarian', 'step_up', 'box_jump'], ['lunges', 'bulgarian', 'step_up']],
  [['dips'], ['db_press', 'bench_press']],
];

export const swapsFor = (id: string, used: string[]) =>
  (POOLS.find(([ids]) => ids.includes(id))?.[1] ?? []).filter((x) => x !== id && !used.includes(x)).slice(0, 3);

/** z jakého maxima se cvik odvozuje a jakou jeho část na něm člověk zvedne */
export const LIFT_RATIO: Record<string, [base: string, ratio: number]> = {
  snatch: ['snatch', 1],
  power_snatch: ['snatch', 0.88],
  hang_snatch: ['snatch', 0.92],
  knee_snatch: ['snatch', 0.94],
  shin_snatch: ['snatch', 0.96],
  block_snatch: ['snatch', 0.95],
  muscle_snatch: ['snatch', 0.6],
  snatch_balance: ['snatch', 0.94],
  overhead_squat: ['snatch', 0.94],
  snatch_deadlift: ['snatch', 1.2],
  snatch_high_pull: ['snatch', 0.95],
  clean_jerk: ['clean_jerk', 1],
  power_clean_jerk: ['clean_jerk', 0.88],
  clean: ['clean_jerk', 1],
  power_clean: ['clean_jerk', 0.88],
  hang_clean: ['clean_jerk', 0.92],
  knee_clean: ['clean_jerk', 0.94],
  block_clean: ['clean_jerk', 0.95],
  clean_deadlift: ['clean_jerk', 1.2],
  clean_high_pull: ['clean_jerk', 0.95],
  jerk: ['clean_jerk', 1],
  split_jerk: ['clean_jerk', 0.95],
  power_jerk: ['clean_jerk', 0.9],
  jerk_rack: ['clean_jerk', 0.97],
  push_press: ['clean_jerk', 0.8],
  back_squat: ['back_squat', 1],
  pause_squat: ['back_squat', 0.88],
  box_squat: ['back_squat', 0.88],
  lunges: ['back_squat', 0.35],
  bulgarian: ['back_squat', 0.35],
  front_squat: ['front_squat', 1],
  deadlift: ['deadlift', 1],
  rdl: ['deadlift', 0.6],
  strict_press: ['strict_press', 1],
};
/** obvyklý poměr maxim k nadhozu, když některé maximum neznáme */
export const TYPICAL: Record<string, number> = { snatch: 0.8, clean_jerk: 1, front_squat: 1.12, back_squat: 1.32, deadlift: 1.5, strict_press: 0.5 };
/** cviky na jednu nohu a doplňky se nedělají po jednom až třech opakováních */
export const MIN_REPS: Record<string, number> = { lunges: 8, bulgarian: 8, step_up: 8, rdl: 6 };
