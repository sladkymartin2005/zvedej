import type { Lang } from '../lib/i18n';
import { uid } from '../lib/id';
import type { Routine, RoutineItem } from '../lib/types';

/** Předlohy rozcviček a doplňků – uživatel si je přidá do svých a upraví. */
type T3 = [cs: string, en: string, sk: string];
const pick = (l: Lang, t: T3) => (l === 'en' ? t[1] : l === 'sk' ? t[2] : t[0]);

const txt = (l: Lang, t: T3, sets = 1, reps = 1): RoutineItem => ({ id: uid('ri'), text: pick(l, t), sets, reps });
const exr = (exerciseId: string, sets: number, reps: number, kg: number | null = null): RoutineItem => ({
  id: uid('ri'),
  exerciseId,
  sets,
  reps,
  kg,
});

export interface RoutinePreset {
  id: string;
  kind: Routine['kind'];
  build: (l: Lang) => Pick<Routine, 'name' | 'items'>;
}

export const ROUTINE_PRESETS: RoutinePreset[] = [
  {
    // vzorová rozcvička: kardio → dynamická mobilita (10–15 opakování) → ramena, kyčle, trup
    // (podle obecné rozcvičky Catalyst Athletics a Torokhtiy), bez soutěžních disciplín
    id: 'wu-sample',
    kind: 'warmup',
    build: (l) => ({
      name: pick(l, ['Vzorová rozcvička', 'Sample warm-up', 'Vzorová rozcvička']),
      items: [
        txt(l, ['Veslo 5 min', 'Rower 5 min', 'Veslo 5 min']),
        txt(l, ['Švihy nohou vpřed a vzad (na nohu)', 'Front-to-back leg swings (per leg)', 'Švihy nôh vpred a vzad (na nohu)'], 1, 12),
        txt(l, ['Kotník ke zdi – koleno přes špičku (na nohu)', 'Knee-to-wall ankle rocks (per leg)', 'Členok k stene – koleno cez špičku (na nohu)'], 1, 12),
        txt(l, ['Kyčle 90/90 – přetáčení', '90/90 hip switches', 'Bedrá 90/90 – pretáčanie'], 1, 10),
        txt(l, ['Výpad s rotací a loktem k zemi (na stranu)', "World's greatest stretch (per side)", 'Výpad s rotáciou a lakťom k zemi (na stranu)'], 1, 5),
        txt(l, ['Hrudní páteř na válci, ruce nad hlavu', 'Thoracic foam roll, arms overhead', 'Hrudná chrbtica na valci, ruky nad hlavu'], 1, 10),
        txt(l, ['Přetahy s gumou nebo tyčí za hlavu', 'Band or PVC pass-throughs', 'Pretiahnutia s gumou alebo tyčou za hlavu'], 2, 10),
        txt(l, ['Roztahování gumy před tělem', 'Band pull-aparts', 'Rozťahovanie gumy pred telom'], 2, 15),
        txt(l, ['Most na jedné noze (na nohu)', 'Single-leg glute bridge (per leg)', 'Most na jednej nohe (na nohu)'], 2, 10),
        txt(l, ['Loďka (hollow) 20 s', 'Hollow hold 20 s', 'Loďka (hollow) 20 s'], 3),
        txt(l, ['Výdrž v hlubokém dřepu 30 s', 'Deep squat hold 30 s', 'Výdrž v hlbokom drepe 30 s'], 2),
      ],
    }),
  },
  {
    id: 'acc-back',
    kind: 'accessory',
    build: (l) => ({
      name: pick(l, ['Záda a střed těla', 'Back and core', 'Chrbát a stred tela']),
      items: [exr('back_ext', 3, 12), exr('pullups', 3, 8), exr('core', 3, 15)],
    }),
  },
  {
    id: 'acc-legs',
    kind: 'accessory',
    build: (l) => ({
      name: pick(l, ['Nohy', 'Legs', 'Nohy']),
      items: [exr('bulgarian', 3, 8), exr('rdl', 3, 8), txt(l, ['Lýtka ve stoji', 'Standing calf raises', 'Lýtka v stoji'], 3, 15)],
    }),
  },
  {
    id: 'acc-upper',
    kind: 'accessory',
    build: (l) => ({
      name: pick(l, ['Horní polovina těla', 'Upper body', 'Horná polovica tela']),
      items: [exr('strict_press', 3, 8), exr('row', 3, 10), txt(l, ['Face pull s gumou', 'Band face pulls', 'Face pull s gumou'], 3, 15)],
    }),
  },
];

/** Kopie dřívějších předloh (s trhem a dřepem), které se ve výběru už nenabízejí. */
const LEGACY_NAMES = [
  'Rozcvička – vzpírání',
  'Warm-up – weightlifting',
  'Rozcvička – vzpieranie',
  'Rozcvička – dřep a síla',
  'Warm-up – squat and strength',
  'Rozcvička – drep a sila',
];
export const isLegacyRoutine = (r: Pick<Routine, 'name'>) => LEGACY_NAMES.includes(r.name);

export function routineFromPreset(p: RoutinePreset, lang: Lang): Routine {
  return { id: uid('rt'), kind: p.kind, ...p.build(lang), updatedAt: new Date().toISOString() };
}
