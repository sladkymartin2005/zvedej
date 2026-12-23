import type { Lang } from '../lib/i18n';

/**
 * Katalog cviků do rozcvičky: rozehřátí, mobilita, protažení a aktivace – žádné soutěžní disciplíny.
 * Výběr a dávkování podle obecné rozcvičky vzpěrače (Catalyst Athletics – Greg Everett: kardio,
 * dynamický rozsah pohybu 10–15 opakování, příprava ramen, kyčlí a trupu; Torokhtiy: mobilita
 * a dynamické protažení, statické výdrže nejvýš 30–60 s).
 * Do rozcvičky se ukládají jako textové položky v jazyce uživatele.
 */
export type DrillGroup = 'warm' | 'mobility' | 'stretch' | 'activation';
type T3 = { cs: string; en: string; sk: string };

export interface WarmupDrill {
  id: string;
  group: DrillGroup;
  name: T3;
  sets: number;
  reps: number;
}

export const DRILL_GROUP_LABEL: Record<DrillGroup, T3> = {
  warm: { cs: 'Rozehřátí', en: 'Raise temperature', sk: 'Zahriatie' },
  mobility: { cs: 'Mobilita', en: 'Mobility', sk: 'Mobilita' },
  stretch: { cs: 'Protažení', en: 'Stretching', sk: 'Natiahnutie' },
  activation: { cs: 'Aktivace a zpevnění', en: 'Activation and core', sk: 'Aktivácia a spevnenie' },
};

const d = (id: string, group: DrillGroup, cs: string, en: string, sk: string, sets = 1, reps = 1): WarmupDrill => ({
  id,
  group,
  name: { cs, en, sk },
  sets,
  reps,
});

export const WARMUP_DRILLS: WarmupDrill[] = [
  // rozehřátí
  d('row', 'warm', 'Veslo 5 min', 'Rower 5 min', 'Veslo 5 min'),
  d('bike', 'warm', 'Kolo 5 min', 'Bike 5 min', 'Bicykel 5 min'),
  d('rope', 'warm', 'Švihadlo 3 min', 'Jump rope 3 min', 'Švihadlo 3 min'),
  d('jacks', 'warm', 'Skákací panák', 'Jumping jacks', 'Skákací panák', 1, 30),
  d('skips', 'warm', 'Skipink na místě 30 s', 'High knees 30 s', 'Skipping na mieste 30 s', 2),
  // mobilita (dynamicky, rozsah postupně zvětšovat)
  d('leg_swing_f', 'mobility', 'Švihy nohou vpřed a vzad (na nohu)', 'Front-to-back leg swings (per leg)', 'Švihy nôh vpred a vzad (na nohu)', 1, 12),
  d('leg_swing_s', 'mobility', 'Švihy nohou do strany (na nohu)', 'Side-to-side leg swings (per leg)', 'Švihy nôh do strany (na nohu)', 1, 12),
  d('hip_circle', 'mobility', 'Kroužení v kyčlích (každým směrem)', 'Hip circles (each direction)', 'Krúženie v bedrách (každým smerom)', 1, 10),
  d('hip_9090', 'mobility', 'Kyčle 90/90 – přetáčení', '90/90 hip switches', 'Bedrá 90/90 – pretáčanie', 1, 10),
  d('ankle_rock', 'mobility', 'Kotník ke zdi – koleno přes špičku (na nohu)', 'Knee-to-wall ankle rocks (per leg)', 'Členok k stene – koleno cez špičku (na nohu)', 1, 12),
  d('cossack', 'mobility', 'Kozácký dřep (na stranu)', 'Cossack squat (per side)', 'Kozácky drep (na stranu)', 2, 6),
  d('wgs', 'mobility', 'Výpad s rotací a loktem k zemi (na stranu)', "World's greatest stretch (per side)", 'Výpad s rotáciou a lakťom k zemi (na stranu)', 1, 5),
  d('squat_pry', 'mobility', 'Hluboký dřep s rozpažením kolen', 'Deep squat pry', 'Hlboký drep s roztláčaním kolien', 1, 10),
  d('cat_cow', 'mobility', 'Kočka – kráva', 'Cat–cow', 'Mačka – krava', 1, 10),
  d('open_book', 'mobility', 'Otevírání knihy vleže (na stranu)', 'Open books (per side)', 'Otváranie knihy v ľahu (na stranu)', 1, 8),
  d('t_spine_roll', 'mobility', 'Hrudní páteř na válci, ruce nad hlavu', 'Thoracic foam roll, arms overhead', 'Hrudná chrbtica na valci, ruky nad hlavu', 1, 10),
  d('arm_circle', 'mobility', 'Kroužení pažemi (každým směrem)', 'Arm circles (each direction)', 'Krúženie pažami (každým smerom)', 1, 15),
  d('pass_through', 'mobility', 'Přetahy s gumou nebo tyčí za hlavu', 'Band or PVC pass-throughs', 'Pretiahnutia s gumou alebo tyčou za hlavu', 2, 10),
  d('wrist', 'mobility', 'Zápěstí – kroužení a opory na dlaních', 'Wrist circles and palm rocks', 'Zápästie – krúženie a opory na dlaniach', 1, 10),
  // protažení (krátké výdrže, delší až po tréninku)
  d('squat_hold', 'stretch', 'Výdrž v hlubokém dřepu 30 s', 'Deep squat hold 30 s', 'Výdrž v hlbokom drepe 30 s', 2),
  d('couch', 'stretch', 'Protažení přední strany kyčle u zdi 30 s (na nohu)', 'Couch stretch 30 s (per leg)', 'Natiahnutie prednej strany bedra pri stene 30 s (na nohu)'),
  d('pigeon', 'stretch', 'Holubí pozice 30 s (na nohu)', 'Pigeon stretch 30 s (per leg)', 'Holubia pozícia 30 s (na nohu)'),
  d('lat_wall', 'stretch', 'Protažení zádového svalu o lavičku 30 s', 'Bench lat stretch 30 s', 'Natiahnutie chrbtového svalu o lavičku 30 s'),
  d('calf_wall', 'stretch', 'Protažení lýtka u zdi 30 s (na nohu)', 'Wall calf stretch 30 s (per leg)', 'Natiahnutie lýtka pri stene 30 s (na nohu)'),
  d('ham_sweep', 'stretch', 'Dynamické protažení zadní strany stehen', 'Hamstring sweeps', 'Dynamické natiahnutie zadnej strany stehien', 1, 10),
  // aktivace a zpevnění
  d('pull_apart', 'activation', 'Roztahování gumy před tělem', 'Band pull-aparts', 'Rozťahovanie gumy pred telom', 2, 15),
  d('ext_rot', 'activation', 'Vnější rotace ramene s gumou (na ruku)', 'Band external rotations (per arm)', 'Vonkajšia rotácia ramena s gumou (na ruku)', 2, 12),
  d('iyt', 'activation', 'I-Y-T vleže na břiše', 'Prone I-Y-T raises', 'I-Y-T v ľahu na bruchu', 1, 8),
  d('glute_bridge', 'activation', 'Most na jedné noze (na nohu)', 'Single-leg glute bridge (per leg)', 'Most na jednej nohe (na nohu)', 2, 10),
  d('monster_walk', 'activation', 'Chůze s gumou nad koleny (kroků na stranu)', 'Banded monster walks (steps per side)', 'Chôdza s gumou nad kolenami (krokov na stranu)', 2, 10),
  d('hollow', 'activation', 'Loďka (hollow) 20 s', 'Hollow hold 20 s', 'Loďka (hollow) 20 s', 3),
  d('plank', 'activation', 'Prkno 30 s', 'Plank 30 s', 'Doska 30 s', 2),
  d('dead_bug', 'activation', 'Mrtvý brouk (na stranu)', 'Dead bug (per side)', 'Mŕtvy chrobák (na stranu)', 2, 8),
  d('back_ext', 'activation', 'Záklony na lavici (hyperextenze), lehce', 'Light back extensions', 'Ľahké hyperextenzie', 2, 10),
];

export const drillName = (dr: WarmupDrill, lang: Lang) => dr.name[lang] ?? dr.name.cs;

/** „2 × 10“, u výdrží a časových položek bez opakování jen „2 ×“. */
export const routineScheme = (sets: number, reps: number) =>
  reps > 1 ? `${sets} × ${reps}` : sets > 1 ? `${sets} ×` : '';
