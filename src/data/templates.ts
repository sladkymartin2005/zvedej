import { uid } from '../lib/id';
import type { PlanDay, PlanExercise, SetScheme, TrainingPlan } from '../lib/types';
import { todayISO } from '../lib/date';
import type { TKey } from '../lib/i18n';

type S = [sets: number, reps: number, pct?: number];

const ex = (exerciseId: string, schemes: S[], pctOf?: string): PlanExercise => ({
  id: uid('pe'),
  exerciseId,
  schemes: schemes.map(
    ([sets, reps, pct]): SetScheme => ({
      id: uid('ss'),
      sets,
      reps,
      load: pct ? { type: 'percent', value: pct, of: pctOf ?? exerciseId } : { type: 'none' },
    }),
  ),
});

const WEEKDAY_NAMES = [
  'Pondělí',
  'Úterý',
  'Středa',
  'Čtvrtek',
  'Pátek',
  'Sobota',
  'Neděle',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
  'Pondelok',
  'Utorok',
  'Streda',
  'Štvrtok',
  'Piatok',
  'Nedeľa',
];

/** Dny pojmenované podle dne v týdnu se automaticky přejmenují podle dne, kdy je otevřeš. */
const day = (name: string, weekdays: number[], exercises: PlanExercise[]): PlanDay => ({
  id: uid('pd'),
  name,
  weekdays,
  nameAuto: WEEKDAY_NAMES.includes(name),
  exercises,
});

export type TemplateLevel = 'beginner' | 'intermediate' | 'advanced';
export type TemplateGoal = 'technique' | 'general' | 'strength' | 'competition';

export interface PlanTemplate {
  id: string;
  label: TKey;
  level: TemplateLevel;
  goal: TemplateGoal;
  /** krátký popis pro knihovnu plánů */
  desc: (lang: 'cs' | 'en' | 'sk') => string;
  build: (lang: 'cs' | 'en' | 'sk') => Pick<TrainingPlan, 'name' | 'days' | 'weeks' | 'weeklyIncrementPct' | 'lastWeekMaxPct' | 'note'>;
}

/** Cvik s náročností RPE místo procent (pro ty, kdo nemají zadaná maxima). */
const exR = (exerciseId: string, schemes: [sets: number, reps: number, rpe?: number][]): PlanExercise => ({
  id: uid('pe'),
  exerciseId,
  schemes: schemes.map(
    ([sets, reps, rpe]): SetScheme => ({
      id: uid('ss'),
      sets,
      reps,
      load: rpe ? { type: 'rpe', value: rpe } : { type: 'none' },
    }),
  ),
});

const dn = (lang: string, cs: string, en: string, sk: string) => (lang === 'en' ? en : lang === 'sk' ? sk : cs);

/** Cvik pro začátečníky: místo procent nebo RPE jen slovní pokyn k váze (začátečník svá maxima nezná). */
const exB = (exerciseId: string, sets: number, reps: number, note?: string): PlanExercise => ({
  id: uid('pe'),
  exerciseId,
  schemes: [{ id: uid('ss'), sets, reps, load: { type: 'none' } }],
  ...(note ? { note } : {}),
});
const emptyBar = (l: string) => dn(l, 'Prázdná osa', 'Empty bar', 'Prázdna os');
const light = (l: string) => dn(l, 'Lehká váha', 'Light weight', 'Ľahká váha');
const medium = (l: string) => dn(l, 'Střední váha', 'Medium weight', 'Stredná váha');
const beginnerNote = (l: string) =>
  dn(
    l,
    'První týden začni radši lehčeji. Lehká váha: zvládneš ještě aspoň 5 opakování navíc. Střední: ještě asi 3. Když jsou všechna opakování čistá, příště přidej nejvýš 2,5 kg.',
    'Go easy in the first week. Light weight: you could do at least 5 more reps. Medium: about 3 more. When every rep is clean, add at most 2.5 kg next time.',
    'Prvý týždeň začni radšej ľahšie. Ľahká váha: zvládneš ešte aspoň 5 opakovaní navyše. Stredná: ešte asi 3. Keď sú všetky opakovania čisté, nabudúce pridaj najviac 2,5 kg.',
  );

// Výtahy (high pull) jedou do větší výšky než tahy, proto nejvýš kolem 85–90 % i s týdenním přírůstkem.
export const TEMPLATES: PlanTemplate[] = [
  {
    id: 'beginner2',
    label: 'tr.template.beginner2',
    level: 'beginner',
    goal: 'general',
    desc: (l) =>
      dn(
        l,
        'Dva tréninky týdně na naučení základů: jeden den trh, druhý nadhoz, k tomu dřepy. Maxima znát nepotřebuješ.',
        'Two sessions a week to learn the basics: one snatch day, one clean & jerk day, plus squats. No maxes needed.',
        'Dva tréningy týždenne na naučenie základov: jeden deň trh, druhý nadhod, k tomu drepy. Maximá poznať nepotrebuješ.',
      ),
    build: (l) => ({
      name: dn(l, 'Začátečník 2× týdně', 'Beginner 2× a week', 'Začiatočník 2× týždenne'),
      note: beginnerNote(l),
      days: [
        day(
          dn(l, 'Den A – trh', 'Day A – snatch', 'Deň A – trh'),
          [0],
          [
            exB('overhead_squat', 3, 5, emptyBar(l)),
            exB('hang_snatch', 5, 3, light(l)),
            exB('back_squat', 3, 5, medium(l)),
            exB('core', 3, 15),
          ],
        ),
        day(
          dn(l, 'Den B – nadhoz', 'Day B – clean & jerk', 'Deň B – nadhod'),
          [3],
          [
            exB('hang_clean', 5, 3, light(l)),
            exB('split_jerk', 4, 2, light(l)),
            exB('front_squat', 3, 5, medium(l)),
            exB('back_ext', 3, 12),
          ],
        ),
      ],
    }),
  },
  {
    id: 'beginner3',
    label: 'tr.template.beginner3',
    level: 'beginner',
    goal: 'general',
    desc: (l) =>
      dn(
        l,
        'Tři tréninky týdně: trh, výraz a nadhoz, k tomu výtahy a dřepy. Lehké váhy a hodně techniky, maxima znát nepotřebuješ.',
        'Three sessions a week: snatch, jerk and clean & jerk, plus high pulls and squats. Light weights and lots of technique, no maxes needed.',
        'Tri tréningy týždenne: trh, výraz a nadhod, k tomu výťahy a drepy. Ľahké váhy a veľa techniky, maximá poznať nepotrebuješ.',
      ),
    build: (l) => ({
      name: dn(l, 'Začátečník 3× týdně', 'Beginner 3× a week', 'Začiatočník 3× týždenne'),
      note: beginnerNote(l),
      days: [
        day(
          dn(l, 'Den A – trh', 'Day A – snatch', 'Deň A – trh'),
          [0],
          [
            exB('hang_snatch', 3, 3, light(l)),
            exB('snatch', 4, 2, light(l)),
            exB('snatch_high_pull', 3, 4, medium(l)),
            exB('front_squat', 3, 5, medium(l)),
          ],
        ),
        day(
          dn(l, 'Den B – výraz', 'Day B – jerk', 'Deň B – výraz'),
          [2],
          [
            exB('push_press', 4, 4, light(l)),
            exB('split_jerk', 4, 2, light(l)),
            exB('overhead_squat', 3, 5, emptyBar(l)),
            exB('core', 3, 15),
          ],
        ),
        day(
          dn(l, 'Den C – nadhoz', 'Day C – clean & jerk', 'Deň C – nadhod'),
          [4],
          [
            exB('hang_clean', 3, 3, light(l)),
            exB('clean_jerk', 4, 1, light(l)),
            exB('clean_high_pull', 3, 4, medium(l)),
            exB('back_squat', 3, 5, medium(l)),
          ],
        ),
      ],
    }),
  },
  {
    id: 'beginner4',
    label: 'tr.template.beginner4',
    level: 'beginner',
    goal: 'general',
    desc: (l) =>
      dn(
        l,
        'Čtyři kratší tréninky týdně: trh, lehčí den s výrazem, nadhoz a celé pohyby. Pro začátečníky, kteří chtějí chodit častěji. Maxima znát nepotřebuješ.',
        'Four shorter sessions a week: snatch, a lighter jerk day, clean & jerk and full lifts. For beginners who want to train more often. No maxes needed.',
        'Štyri kratšie tréningy týždenne: trh, ľahší deň s výrazom, nadhod a celé pohyby. Pre začiatočníkov, ktorí chcú chodiť častejšie. Maximá poznať nepotrebuješ.',
      ),
    build: (l) => ({
      name: dn(l, 'Začátečník 4× týdně', 'Beginner 4× a week', 'Začiatočník 4× týždenne'),
      note: beginnerNote(l),
      days: [
        day(
          dn(l, 'Den A – trh', 'Day A – snatch', 'Deň A – trh'),
          [0],
          [exB('hang_snatch', 5, 3, light(l)), exB('snatch_high_pull', 3, 4, medium(l)), exB('back_squat', 3, 5, medium(l))],
        ),
        day(
          dn(l, 'Den B – výraz', 'Day B – jerk', 'Deň B – výraz'),
          [1],
          [
            exB('push_press', 4, 4, light(l)),
            exB('split_jerk', 4, 2, light(l)),
            exB('overhead_squat', 3, 5, emptyBar(l)),
            exB('core', 3, 15),
          ],
        ),
        day(
          dn(l, 'Den C – nadhoz', 'Day C – clean & jerk', 'Deň C – nadhod'),
          [3],
          [
            exB('hang_clean', 5, 3, light(l)),
            exB('clean_high_pull', 3, 4, medium(l)),
            exB('front_squat', 3, 5, medium(l)),
            exB('pullups', 3, 6),
          ],
        ),
        day(
          dn(l, 'Den D – celé pohyby', 'Day D – full lifts', 'Deň D – celé pohyby'),
          [5],
          [exB('snatch', 5, 2, light(l)), exB('clean_jerk', 5, 1, light(l)), exB('back_ext', 3, 12)],
        ),
      ],
    }),
  },
  {
    id: '3day',
    label: 'tr.template.3day',
    level: 'intermediate',
    goal: 'general',
    desc: (l) =>
      dn(
        l,
        'Vyvážený plán: den trhu, den nadhozu a kombinovaný den. Postupně přidává 2,5 % týdně.',
        'A balanced plan: a snatch day, a clean & jerk day and a combo day. Adds 2.5% each week.',
        'Vyvážený plán: deň trhu, deň nadhodu a kombinovaný deň. Postupne pridáva 2,5 % týždenne.',
      ),
    build: (l) => ({
      name: dn(l, 'Klasika 3× týdně', 'Classic 3× a week', 'Klasika 3× týždenne'),
      weeks: 4,
      weeklyIncrementPct: 2.5,
      days: [
        day(
          dn(l, 'Den A – trh', 'Day A – snatch', 'Deň A – trh'),
          [0],
          [
            ex('snatch', [[5, 2, 70]]),
            ex('snatch_high_pull', [[4, 3, 80]], 'snatch'),
            ex('back_squat', [[4, 5, 70]]),
            ex('core', [[3, 15]]),
          ],
        ),
        day(
          dn(l, 'Den B – nadhoz', 'Day B – clean & jerk', 'Deň B – nadhod'),
          [2],
          [
            ex('clean_jerk', [[5, 1, 70]]),
            ex('clean_high_pull', [[4, 3, 80]], 'clean_jerk'),
            ex('front_squat', [[4, 3, 70]]),
            ex('strict_press', [[3, 6, 65]]),
          ],
        ),
        day(
          dn(l, 'Den C – kombinace', 'Day C – combo', 'Deň C – kombinácia'),
          [4],
          [
            ex('power_snatch', [[4, 2, 65]], 'snatch'),
            ex('power_clean', [[4, 2, 65]], 'clean_jerk'),
            ex('jerk_rack', [[4, 2, 70]], 'clean_jerk'),
            ex('back_squat', [[3, 3, 78]]),
          ],
        ),
      ],
    }),
  },
  {
    id: '4day',
    label: 'tr.template.4day',
    level: 'intermediate',
    goal: 'general',
    desc: (l) =>
      dn(
        l,
        'Čtyři tréninky týdně s těžším sobotním dnem. Pro ty, kdo už trénují pravidelně aspoň rok.',
        'Four sessions a week with a heavier Saturday. For lifters who have trained regularly for at least a year.',
        'Štyri tréningy týždenne s ťažším sobotným dňom. Pre tých, čo už trénujú pravidelne aspoň rok.',
      ),
    build: (l) => ({
      name: dn(l, 'Vzpírání 4× týdně', 'Weightlifting 4× a week', 'Vzpieranie 4× týždenne'),
      weeks: 4,
      weeklyIncrementPct: 2.5,
      days: [
        day(
          dn(l, 'Pondělí', 'Monday', 'Pondelok'),
          [0],
          [
            ex('snatch', [
              [3, 2, 70],
              [3, 2, 75],
            ]),
            ex('clean_jerk', [
              [3, 1, 70],
              [2, 1, 75],
            ]),
            ex('back_squat', [[5, 3, 75]]),
          ],
        ),
        day(
          dn(l, 'Úterý', 'Tuesday', 'Utorok'),
          [1],
          [
            ex('hang_snatch', [[4, 2, 65]], 'snatch'),
            ex('snatch_high_pull', [[4, 3, 80]], 'snatch'),
            ex('strict_press', [[4, 5, 65]]),
            ex('back_ext', [[3, 12]]),
          ],
        ),
        day(
          dn(l, 'Čtvrtek', 'Thursday', 'Štvrtok'),
          [3],
          [ex('power_snatch', [[5, 2, 65]], 'snatch'), ex('clean', [[4, 2, 75]], 'clean_jerk'), ex('front_squat', [[5, 2, 75]])],
        ),
        day(
          dn(l, 'Sobota', 'Saturday', 'Sobota'),
          [5],
          [
            ex('snatch', [
              [1, 1, 80],
              [1, 1, 85],
              [3, 1, 80],
            ]),
            ex('clean_jerk', [
              [1, 1, 80],
              [1, 1, 85],
              [3, 1, 80],
            ]),
            ex('clean_high_pull', [[3, 3, 82]], 'clean_jerk'),
          ],
        ),
      ],
    }),
  },
  {
    id: '5day',
    label: 'tr.template.5day',
    level: 'advanced',
    goal: 'general',
    desc: (l) =>
      dn(
        l,
        'Šest týdnů po pěti trénincích: objem na začátku týdne, technika ve středu a těžká sobota.',
        'Six weeks of five sessions: volume early in the week, technique on Wednesday and a heavy Saturday.',
        'Šesť týždňov po piatich tréningoch: objem na začiatku týždňa, technika v stredu a ťažká sobota.',
      ),
    build: (l) => ({
      name: dn(l, 'Pokročilý 5× týdně', 'Advanced 5× a week', 'Pokročilý 5× týždenne'),
      weeks: 6,
      weeklyIncrementPct: 2,
      days: [
        day(
          dn(l, 'Po – trh + dřep', 'Mon – snatch + squat', 'Po – trh + drep'),
          [0],
          [ex('snatch', [[6, 2, 75]]), ex('snatch_high_pull', [[4, 3, 82]], 'snatch'), ex('back_squat', [[5, 4, 75]])],
        ),
        day(
          dn(l, 'Út – nadhoz', 'Tue – C&J', 'Ut – nadhod'),
          [1],
          [ex('clean_jerk', [[6, 1, 75]]), ex('jerk_rack', [[4, 2, 80]], 'clean_jerk'), ex('row', [[4, 8]])],
        ),
        day(
          dn(l, 'St – technika', 'Wed – technique', 'St – technika'),
          [2],
          [
            ex('hang_snatch', [[5, 2, 65]], 'snatch'),
            ex('hang_clean', [[5, 2, 65]], 'clean_jerk'),
            ex('front_squat', [[4, 3, 75]]),
          ],
        ),
        day(
          dn(l, 'Pá – síla', 'Fri – strength', 'Pi – sila'),
          [4],
          [
            ex('power_snatch', [[4, 2, 70]], 'snatch'),
            ex('clean_high_pull', [[5, 3, 82]], 'clean_jerk'),
            ex('back_squat', [[4, 3, 82]]),
            ex('strict_press', [[4, 5, 70]]),
          ],
        ),
        day(
          dn(l, 'So – max', 'Sat – heavy', 'So – max'),
          [5],
          [
            ex('snatch', [
              [1, 1, 85],
              [1, 1, 90],
              [2, 1, 85],
            ]),
            ex('clean_jerk', [
              [1, 1, 85],
              [1, 1, 90],
              [2, 1, 85],
            ]),
            ex('front_squat', [[3, 2, 80]]),
          ],
        ),
      ],
    }),
  },
  {
    id: 'comp6',
    label: 'tr.template.comp6',
    level: 'advanced',
    goal: 'competition',
    desc: (l) =>
      dn(
        l,
        'Šest týdnů před závodem: méně opakování, vyšší intenzita a nácvik závodních pokusů. Plán začni 6 týdnů před závodem, v posledním týdnu jen lehké rozcvičení.',
        'Six weeks before a competition: fewer reps, higher intensity and practising competition attempts. Start 6 weeks out; keep the final week light.',
        'Šesť týždňov pred pretekmi: menej opakovaní, vyššia intenzita a nácvik pretekových pokusov. Plán začni 6 týždňov pred pretekmi, v poslednom týždni len ľahké rozcvičenie.',
      ),
    build: (l) => ({
      name: dn(l, 'Příprava na závod 6 týdnů', 'Competition prep 6 weeks', 'Príprava na preteky 6 týždňov'),
      weeks: 6,
      weeklyIncrementPct: 1,
      lastWeekMaxPct: 75,
      note: dn(
        l,
        'Poslední týden před závodem: váhy se samy sníží nejvýš na 75 %. Odtrénuj jen první 2 tréninky a pak odpočívej.',
        'Final week before the meet: weights drop to 75% at most. Do only the first 2 sessions, then rest.',
        'Posledný týždeň pred pretekmi: váhy sa samy znížia najviac na 75 %. Odtrénuj len prvé 2 tréningy a potom oddychuj.',
      ),
      days: [
        day(
          dn(l, 'Po – trh těžce', 'Mon – heavy snatch', 'Po – trh ťažko'),
          [0],
          [
            ex('snatch', [
              [2, 1, 80],
              [2, 1, 85],
              [2, 1, 80],
            ]),
            ex('snatch_high_pull', [[3, 2, 85]], 'snatch'),
            ex('back_squat', [[4, 2, 82]]),
          ],
        ),
        day(
          dn(l, 'St – nadhoz těžce', 'Wed – heavy C&J', 'St – nadhod ťažko'),
          [2],
          [
            ex('clean_jerk', [
              [2, 1, 80],
              [2, 1, 85],
              [2, 1, 80],
            ]),
            ex('jerk_rack', [[3, 2, 85]], 'clean_jerk'),
            ex('front_squat', [[3, 2, 82]]),
          ],
        ),
        day(
          dn(l, 'Pá – rychlost', 'Fri – speed', 'Pi – rýchlosť'),
          [4],
          [
            ex('power_snatch', [[4, 2, 70]], 'snatch'),
            ex('power_clean', [[4, 2, 70]], 'clean_jerk'),
            ex('clean_high_pull', [[3, 3, 82]], 'clean_jerk'),
          ],
        ),
        day(
          dn(l, 'So – závodní pokusy', 'Sat – competition attempts', 'So – pretekové pokusy'),
          [5],
          [
            ex('snatch', [
              [1, 1, 85],
              [1, 1, 90],
              [1, 1, 93],
            ]),
            ex('clean_jerk', [
              [1, 1, 85],
              [1, 1, 90],
              [1, 1, 93],
            ]),
          ],
        ),
      ],
    }),
  },
  {
    id: 'strength4',
    label: 'tr.template.strength4',
    level: 'intermediate',
    goal: 'strength',
    desc: (l) =>
      dn(
        l,
        'Silový blok mimo závodní sezónu: hodně dřepů, tahů a tlaků, trh a nadhoz jen pro udržení techniky.',
        'An off-season strength block: lots of squats, pulls and presses, with the snatch and C&J just to keep technique sharp.',
        'Silový blok mimo pretekovej sezóny: veľa drepov, ťahov a tlakov, trh a nadhod len na udržanie techniky.',
      ),
    build: (l) => ({
      name: dn(l, 'Silový blok', 'Strength block', 'Silový blok'),
      weeks: 4,
      weeklyIncrementPct: 2.5,
      days: [
        day(
          dn(l, 'Den A – dřep + tah', 'Day A – squat + pull', 'Deň A – drep + ťah'),
          [0],
          [
            ex('power_snatch', [[4, 2, 65]], 'snatch'),
            ex('back_squat', [[5, 5, 75]]),
            ex('snatch_deadlift', [[4, 4, 95]], 'snatch'),
            ex('row', [[4, 8]]),
          ],
        ),
        day(
          dn(l, 'Den B – tlaky', 'Day B – presses', 'Deň B – tlaky'),
          [2],
          [
            ex('power_clean', [[4, 2, 65]], 'clean_jerk'),
            ex('push_press', [[5, 3, 75]], 'clean_jerk'),
            ex('strict_press', [[4, 5, 72]]),
            ex('bulgarian', [[3, 8]]),
          ],
        ),
        day(
          dn(l, 'Den C – přední dřep + tah', 'Day C – front squat + pull', 'Deň C – predný drep + ťah'),
          [4],
          [
            ex('front_squat', [[5, 3, 78]]),
            ex('clean_deadlift', [[4, 4, 100]], 'clean_jerk'),
            ex('rdl', [[3, 6]]),
            ex('core', [[3, 15]]),
          ],
        ),
      ],
    }),
  },
  {
    id: 'technique',
    label: 'tr.template.technique',
    level: 'intermediate',
    goal: 'technique',
    desc: (l) =>
      dn(
        l,
        'Technický plán s variantami z visu a z bloků. Hodí se po pauze, po zranění nebo k opravě chyb, na které upozornil trenér.',
        'A technique-focused plan with hang and block variations. Good after a break, after an injury or to fix faults your coach pointed out.',
        'Technický plán s variantmi z visu a z blokov. Hodí sa po pauze, po zranení alebo na opravu chýb, na ktoré upozornil tréner.',
      ),
    build: (l) => ({
      name: dn(l, 'Technika trhu a nadhozu', 'Snatch & C&J technique', 'Technika trhu a nadhodu'),
      weeks: 3,
      weeklyIncrementPct: 0,
      days: [
        day(
          dn(l, 'Den A – trh', 'Day A – snatch', 'Deň A – trh'),
          [0],
          [
            ex('snatch_balance', [[4, 3, 55]], 'snatch'),
            ex('hang_snatch', [[5, 2, 60]], 'snatch'),
            ex('block_snatch', [[4, 2, 65]], 'snatch'),
            ex('overhead_squat', [[3, 3, 60]], 'snatch'),
          ],
        ),
        day(
          dn(l, 'Den B – nadhoz', 'Day B – clean & jerk', 'Deň B – nadhod'),
          [2],
          [
            ex('hang_clean', [[5, 2, 60]], 'clean_jerk'),
            ex('block_clean', [[4, 2, 65]], 'clean_jerk'),
            ex('jerk_dip', [[3, 3, 70]], 'clean_jerk'),
            ex('split_jerk', [[4, 2, 60]], 'clean_jerk'),
          ],
        ),
        day(
          dn(l, 'Den C – celé pohyby', 'Day C – full lifts', 'Deň C – celé pohyby'),
          [4],
          [ex('snatch', [[6, 1, 65]]), ex('clean_jerk', [[6, 1, 65]]), ex('front_squat', [[3, 3, 70]])],
        ),
      ],
    }),
  },
  {
    id: 'rpe3',
    label: 'tr.template.rpe3',
    level: 'intermediate',
    goal: 'general',
    desc: (l) =>
      dn(
        l,
        'Plán bez procent – nepotřebuješ znát svá maxima. Váhu volíš podle náročnosti RPE (10 = nic víc už nezvedneš, 7 = ještě by šly 3 opakování).',
        "A plan without percentages – you don't need to know your maxes. Pick the weight by RPE (10 = nothing left, 7 = three more reps possible).",
        'Plán bez percent – nepotrebuješ poznať svoje maximá. Váhu voliš podľa náročnosti RPE (10 = viac už nezdvihneš, 7 = ešte by išli 3 opakovania).',
      ),
    build: (l) => ({
      name: dn(l, 'Podle pocitu (RPE) 3× týdně', 'By feel (RPE) 3× a week', 'Podľa pocitu (RPE) 3× týždenne'),
      weeks: 4,
      weeklyIncrementPct: 0,
      days: [
        day(
          dn(l, 'Den A', 'Day A', 'Deň A'),
          [0],
          [exR('snatch', [[5, 2, 7]]), exR('back_squat', [[4, 5, 7]]), exR('pullups', [[3, 8]])],
        ),
        day(
          dn(l, 'Den B', 'Day B', 'Deň B'),
          [2],
          [exR('clean_jerk', [[5, 1, 7]]), exR('front_squat', [[4, 3, 7]]), exR('strict_press', [[3, 6, 7]])],
        ),
        day(
          dn(l, 'Den C', 'Day C', 'Deň C'),
          [4],
          [
            exR('snatch', [[3, 1, 8]]),
            exR('clean_jerk', [[3, 1, 8]]),
            exR('snatch_high_pull', [[3, 3, 8]]),
            exR('back_ext', [[3, 12]]),
          ],
        ),
      ],
    }),
  },
];

export function newPlan(partial?: Partial<TrainingPlan>): TrainingPlan {
  const now = new Date().toISOString();
  return {
    id: uid('pl'),
    name: '',
    startDate: todayISO(),
    endDate: null,
    status: 'draft',
    days: [],
    weeks: null,
    weeklyIncrementPct: 0,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}
