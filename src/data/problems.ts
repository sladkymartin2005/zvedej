import type { Lang } from '../lib/i18n';

/**
 * Co člověka brzdí: oblasti a v nich konkrétní problémy. Ke každému patří cviky, které na něj trenéři běžně dávají
 * (Catalyst Athletics, Torokhtiy), a proč zrovna ony. Mobilita přidává cviky do rozcvičky.
 */
type T3 = [cs: string, en: string, sk: string];
export interface Problem {
  id: string;
  name: T3;
  why: T3;
  /** cviky navíc, první je nejdůležitější */
  ex: string[];
  /** cviky do rozcvičky (warmupDrills) */
  drills?: string[];
}
/** Oblast jde vybrat i celá, pak platí její vlastní `ex` a `why`. */
export interface ProblemArea extends Problem {
  items: Problem[];
}

const p = (id: string, name: T3, why: T3, ex: string[], drills?: string[]): Problem => ({ id, name, why, ex, drills });

const HIPS: T3 = ['Zadek mi jde od země moc brzo', 'My hips shoot up off the floor', 'Zadok mi ide od zeme priskoro'];
const HIPS_WHY: T3 = [
  'Posílíme hamstringy a záda, aby šel zadek a ramena nahoru najednou.',
  'We build hamstrings and back so your hips and shoulders rise together.',
  'Posilníme hamstringy a chrbát, aby zadok a ramená išli hore naraz.',
];

export const PROBLEM_AREAS: ProblemArea[] = [
  {
    ...p('snatch', ['Trh', 'Snatch', 'Trh'], ['Trh trénuješ častěji a po částech.', 'You snatch more often and in parts.', 'Trh trénuješ častejšie a po častiach.'], ['hang_snatch', 'snatch_balance']),
    items: [
      p('snatch_hips', HIPS, HIPS_WHY, ['snatch_deadlift', 'rdl']),
      p('snatch_forward', ['Činka mi utíká dopředu', 'The bar swings away from me', 'Činka mi uteká dopredu'], ['Od kolen se naučíš držet činku blízko těla.', 'Work from the knees teaches you to keep the bar close.', 'Od kolien sa naučíš držať činku blízko tela.'], ['knee_snatch', 'snatch_high_pull']),
      p('snatch_arms', ['Krčím ruce moc brzo', 'I bend my arms too early', 'Krčím ruky priskoro'], ['Mrtvý tah a trh od kolen učí tahat nohama, ruce zůstanou natažené.', 'Deadlifts and snatches from the knees teach you to pull with the legs and long arms.', 'Mŕtvy ťah a trh od kolien učia ťahať nohami, ruky ostanú natiahnuté.'], ['snatch_deadlift', 'knee_snatch']),
      p('snatch_under', ['Pomalu podlézám pod činku', 'I’m slow getting under the bar', 'Pomaly podliezam pod činku'], ['Spády a trh z visu nutí k rychlému podlezení.', 'Snatch balances and hang snatches force a fast drop under the bar.', 'Spády a trh z visu nútia k rýchlemu podlezeniu.'], ['snatch_balance', 'hang_snatch']),
      p('snatch_elbows', ['Nedopnu lokty', 'I don’t lock out my elbows', 'Nedopnem lakte'], ['Zpevníme ramena a tricepsy v širokém úchopu.', 'We strengthen shoulders and triceps in the wide grip.', 'Spevníme ramená a tricepsy v širokom úchope.'], ['snatch_press', 'snatch_balance']),
      p('snatch_catch', ['Neudržím činku v dřepu', 'I lose the bar in the bottom', 'Neudržím činku v drepe'], ['Nacvičíš jistotu dole, kde trh nejčastěji padá.', 'You practise staying solid in the bottom, where most snatches are lost.', 'Nacvičíš istotu dole, kde trh najčastejšie padá.'], ['overhead_squat', 'snatch_balance']),
    ],
  },
  {
    ...p('clean', ['Přemístění', 'Clean', 'Premiestnenie'], ['Přemístění trénuješ ve víc dnech a po částech.', 'You clean on more days and in parts.', 'Premiestnenie trénuješ vo viacerých dňoch a po častiach.'], ['hang_clean', 'power_clean']),
    items: [
      p('clean_hips', HIPS, HIPS_WHY, ['clean_deadlift', 'rdl']),
      p('clean_forward', ['Činka mi utíká dopředu', 'The bar swings away from me', 'Činka mi uteká dopredu'], ['Od kolen se naučíš držet činku blízko těla.', 'Work from the knees teaches you to keep the bar close.', 'Od kolien sa naučíš držať činku blízko tela.'], ['knee_clean', 'clean_high_pull']),
      p('clean_elbows', ['Pomalu protáčím lokty', 'My elbows are slow', 'Pomaly pretáčam lakte'], ['Z visu je na protočení míň času, takže se zrychlí.', 'From the hang there is less time to turn over, so the elbows get faster.', 'Z visu je na pretočenie menej času, takže sa zrýchli.'], ['hang_clean', 'front_squat']),
      p('clean_crash', ['Činka mi padá na ramena', 'The bar crashes on me', 'Činka mi padá na ramená'], ['Naučíš se činku potkat dřív a držet s ní kontakt.', 'You learn to meet the bar earlier and stay connected to it.', 'Naučíš sa činku stretnúť skôr a držať s ňou kontakt.'], ['power_clean', 'hang_clean']),
      p('clean_stand', ['Nevstanu z dřepu', 'I can’t stand up from the clean', 'Nevstanem z drepu'], ['Víc dřepů vpředu a s pauzou, ať máš dole rezervu.', 'More front and pause squats, so you have something left in the bottom.', 'Viac drepov vpredu a s pauzou, nech máš dole rezervu.'], ['front_squat', 'pause_squat']),
    ],
  },
  {
    ...p('jerk', ['Výraz', 'Jerk', 'Výraz'], ['Výraz trénuješ i samostatně, bez únavy z přemístění.', 'You also jerk on its own, without the fatigue of the clean.', 'Výraz trénuješ aj samostatne, bez únavy z premiestnenia.'], ['jerk_rack', 'power_jerk']),
    items: [
      p('jerk_elbows', ['Nedopnu lokty', 'I press out or don’t lock out', 'Nedopnem lakte'], ['Tlaky zpevní ramena a tricepsy, aby lokty zamkly hned.', 'Presses strengthen shoulders and triceps so the elbows lock at once.', 'Tlaky spevnia ramená a tricepsy, aby lakte zamkli hneď.'], ['push_press', 'strict_press']),
      p('jerk_forward', ['Činka mi letí dopředu', 'The bar drifts forward', 'Činka mi letí dopredu'], ['Nacvičíš rovný podřep, ze kterého jde činka přímo nahoru.', 'You practise a straight dip that sends the bar straight up.', 'Nacvičíš rovný podrep, z ktorého ide činka priamo hore.'], ['jerk_dip', 'power_jerk']),
      p('jerk_legs', ['Málo tlačím nohama', 'I don’t use my legs enough', 'Málo tlačím nohami'], ['Výrazový tah naučí nohy dotlačit činku co nejvýš.', 'Jerk drives teach your legs to push the bar as high as they can.', 'Výrazový ťah naučí nohy dotlačiť činku čo najvyššie.'], ['jerk_drive', 'push_press']),
      p('jerk_split', ['Nejistě stojím v nůžkách', 'My split is unstable', 'Neisto stojím v nožniciach'], ['Víc výrazů do nůžek a výpady, ať máš pod činkou pevný postoj.', 'More split jerks and lunges for a solid base under the bar.', 'Viac výrazov do nožníc a výpady, nech máš pod činkou pevný postoj.'], ['split_jerk', 'lunges']),
      p('jerk_tired', ['Po přemístění už nemám sílu', 'I’m spent after the clean', 'Po premiestnení už nemám silu'], ['Silnější dřep vpředu znamená, že ti na výraz zbyde víc.', 'A stronger front squat leaves you more for the jerk.', 'Silnejší drep vpredu znamená, že ti na výraz ostane viac.'], ['front_squat', 'jerk_rack']),
    ],
  },
  {
    ...p('legs', ['Slabý dřep', 'Weak squat', 'Slabý drep'], ['Víc práce na nohy a dřep s pauzou.', 'More leg work and pause squats.', 'Viac práce na nohy a drep s pauzou.'], ['pause_squat', 'lunges']),
    items: [
      p('legs_bottom', ['Nezvednu se zespodu', 'I get stuck in the bottom', 'Nezdvihnem sa zospodu'], ['Pauza dole vezme odraz a posílí přesně to nejtěžší místo.', 'The pause removes the bounce and builds exactly the hardest spot.', 'Pauza dole zoberie odraz a posilní presne to najťažšie miesto.'], ['pause_squat', 'bulgarian']),
      p('legs_middle', ['Zaseknu se v půlce', 'I stall halfway up', 'Zaseknem sa v polovici'], ['Dřep do sedu a výpady posílí stehna i zadek tam, kde to vázne.', 'Box squats and lunges strengthen thighs and glutes where you stall.', 'Drep do sedu a výpady posilnia stehná aj zadok tam, kde to viazne.'], ['box_squat', 'lunges']),
      p('legs_lean', ['Padám v dřepu dopředu', 'I tip forward', 'Padám v drepe dopredu'], ['Dřep vpředu a silnější záda tě udrží vzpřímeně.', 'Front squats and a stronger back keep you upright.', 'Drep vpredu a silnejší chrbát ťa udržia vzpriamene.'], ['front_squat', 'good_morning']),
      p('legs_knees', ['Kolena mi jdou k sobě', 'My knees cave in', 'Kolená mi idú k sebe'], ['Cviky na jednu nohu a guma v rozcvičce posílí boky.', 'Single-leg work and a band in the warm-up strengthen your hips.', 'Cviky na jednu nohu a guma v rozcvičke posilnia boky.'], ['bulgarian', 'step_up'], ['monster_walk', 'glute_bridge']),
    ],
  },
  {
    ...p('pull', ['Tah ze země', 'Pull from the floor', 'Ťah zo zeme'], ['Mrtvé tahy v trhovém i nadhozovém úchopu.', 'Deadlifts with both snatch and clean grip.', 'Mŕtve ťahy v trhovom aj nadhodovom úchope.'], ['clean_deadlift', 'snatch_deadlift']),
    items: [
      p('pull_hips', HIPS, HIPS_WHY, ['rdl', 'clean_deadlift']),
      p('pull_off', ['Neodlepím činku od země', 'I can’t break it off the floor', 'Neodlepím činku od zeme'], ['Mrtvý tah buduje sílu od země, dřep s pauzou sílu nohou zespodu.', 'Deadlifts build strength off the floor, pause squats build legs from the bottom.', 'Mŕtvy ťah buduje silu od zeme, drep s pauzou silu nôh zospodu.'], ['clean_deadlift', 'pause_squat']),
      p('pull_back', ['Kulatí se mi záda', 'My back rounds', 'Guľatí sa mi chrbát'], ['Posílíme záda a hamstringy s vahou, kterou udržíš rovně.', 'We strengthen back and hamstrings with a weight you can hold flat.', 'Posilníme chrbát a hamstringy s váhou, ktorú udržíš rovno.'], ['rdl', 'back_ext']),
      p('pull_far', ['Činka jde daleko od těla', 'The bar is too far from me', 'Činka ide ďaleko od tela'], ['Přítahy posílí široké svaly zádové, které drží činku u těla.', 'Rows strengthen the lats that keep the bar close.', 'Príťahy posilnia široké svaly chrbta, ktoré držia činku pri tele.'], ['row', 'snatch_deadlift']),
      p('pull_finish', ['Nedotáhnu tah do konce', 'I don’t finish the pull', 'Nedotiahnem ťah do konca'], ['Výtahy a práce od kolen naučí dotlačit tah až do konce.', 'High pulls and work from the knees teach you to finish the pull.', 'Výťahy a práca od kolien naučia dotiahnuť ťah až do konca.'], ['clean_high_pull', 'knee_snatch']),
    ],
  },
  {
    ...p('overhead', ['Jistota s činkou nad hlavou', 'Stability overhead', 'Istota s činkou nad hlavou'], ['Dřep s činkou nad hlavou a spády.', 'Overhead squats and snatch balances.', 'Drep s činkou nad hlavou a spády.'], ['overhead_squat', 'snatch_balance']),
    items: [
      p('overhead_elbows', ['Povolí mi lokty', 'My elbows give way', 'Povolia mi lakte'], ['Tlaky v širokém i užším úchopu zpevní zamčené lokty.', 'Presses in both grips strengthen your lockout.', 'Tlaky v širokom aj užšom úchope spevnia zamknuté lakte.'], ['snatch_press', 'push_press']),
      p('overhead_shake', ['Činka se mi nahoře třese', 'The bar wobbles overhead', 'Činka sa mi hore trasie'], ['Dřep s činkou nad hlavou a pevný střed těla tě uklidní.', 'Overhead squats and a strong core steady the bar.', 'Drep s činkou nad hlavou a pevný stred tela ťa upokoja.'], ['overhead_squat', 'core'], ['iyt']),
      p('overhead_fear', ['Bojím se jít pod činku', 'I’m afraid to get under the bar', 'Bojím sa ísť pod činku'], ['Spády začínají lehce a zvyknou tě na činku nad hlavou.', 'Snatch balances start light and get you used to the bar overhead.', 'Spády začínajú ľahko a zvyknú ťa na činku nad hlavou.'], ['snatch_balance', 'power_snatch']),
    ],
  },
  {
    ...p('mobility', ['Mobilita', 'Mobility', 'Mobilita'], ['Rozcvička míří na kotníky, kyčle i ramena.', 'The warm-up targets ankles, hips and shoulders.', 'Rozcvička mieri na členky, bedrá aj ramená.'], [], ['ankle_rock', 'hip_9090', 't_spine_roll', 'pass_through', 'squat_hold']),
    items: [
      p('mob_ankles', ['Zvedají se mi paty', 'My heels come up', 'Dvíhajú sa mi päty'], ['Uvolníme kotníky a lýtka.', 'We loosen your ankles and calves.', 'Uvoľníme členky a lýtka.'], [], ['ankle_rock', 'calf_wall', 'squat_hold']),
      p('mob_hips', ['Nesednu do hlubokého dřepu', 'I can’t sit deep', 'Nesadnem do hlbokého drepu'], ['Uvolníme kyčle a zvykneš si na spodní polohu.', 'We open your hips and get you used to the bottom position.', 'Uvoľníme bedrá a zvykneš si na spodnú polohu.'], [], ['hip_9090', 'cossack', 'squat_pry', 'squat_hold']),
      p('mob_shoulders', ['Nedám ruce rovně nad hlavu', 'I can’t get my arms straight overhead', 'Nedám ruky rovno nad hlavu'], ['Uvolníme ramena a hrudní páteř.', 'We loosen your shoulders and upper back.', 'Uvoľníme ramená a hrudnú chrbticu.'], [], ['t_spine_roll', 'pass_through', 'lat_wall', 'ext_rot']),
      p('mob_rack', ['Neudržím lokty nahoře vpředu', 'I can’t keep my elbows up in the rack', 'Neudržím lakte hore vpredu'], ['Uvolníme zápěstí, záda a široké svaly zádové.', 'We loosen your wrists, upper back and lats.', 'Uvoľníme zápästia, chrbát a široké svaly chrbta.'], [], ['wrist', 'lat_wall', 't_spine_roll']),
    ],
  },
  {
    ...p('body', ['Rychlost a zpevnění', 'Speed and bracing', 'Rýchlosť a spevnenie'], ['Výskoky na rychlost a cviky na pevný střed těla.', 'Jumps for speed and work for a solid core.', 'Výskoky na rýchlosť a cviky na pevný stred tela.'], ['box_jump', 'ab_wheel']),
    items: [
      p('body_speed', ['Chybí mi rychlost', 'I lack speed', 'Chýba mi rýchlosť'], ['Lehčí zdvihy do polodřepu a výskoky, vždycky naplno rychle.', 'Lighter power lifts and jumps, always at full speed.', 'Ľahšie zdvihy do polodrepu a výskoky, vždy naplno rýchlo.'], ['power_snatch', 'box_jump']),
      p('body_core', ['Povolí mi střed těla', 'My core gives way', 'Povolí mi stred tela'], ['Pevný střed těla přenese sílu nohou až do činky.', 'A solid core carries your leg power into the bar.', 'Pevný stred tela prenesie silu nôh až do činky.'], ['ab_wheel', 'back_ext']),
      p('body_heavy', ['Mám respekt z těžkých vah', 'Heavy weights scare me', 'Mám rešpekt z ťažkých váh'], ['U mrtvých tahů si zvykneš na těžší činku v rukou bez rizika nad hlavou.', 'Deadlifts get you used to a heavier bar without it being overhead.', 'Pri mŕtvych ťahoch si zvykneš na ťažšiu činku v rukách bez rizika nad hlavou.'], ['clean_deadlift', 'jerk_drive']),
    ],
  },
];

const BY_ID = new Map<string, Problem>(PROBLEM_AREAS.flatMap((a) => [a as Problem, ...a.items]).map((x) => [x.id, x]));
export const getProblem = (id: string) => BY_ID.get(id);
export const problemText = (t: T3, l: Lang) => (l === 'en' ? t[1] : l === 'sk' ? t[2] : t[0]);

/** název i s oblastí, samotné „Nedopnu lokty“ by neřeklo, jestli jde o trh, nebo výraz */
export const fullProblemName = (p: Problem, l: Lang) => {
  const area = PROBLEM_AREAS.find((a) => a.items.some((i) => i.id === p.id));
  const name = problemText(p.name, l);
  return area ? `${problemText(area.name, l)}: ${l === 'en' ? name : name[0].toLowerCase() + name.slice(1)}` : name;
};

/** víc než tři slabiny najednou se do týdne nevejdou */
export const MAX_PROBLEMS = 3;

/** Vybere nebo zruší problém. Celá oblast a její části se navzájem vylučují; nad limit se nic nepřidá. */
export function toggleProblem(picked: string[], id: string): string[] {
  if (picked.includes(id)) return picked.filter((x) => x !== id);
  const area = PROBLEM_AREAS.find((a) => a.id === id || a.items.some((i) => i.id === id))!;
  const rest = area.id === id ? picked.filter((x) => !area.items.some((i) => i.id === x)) : picked.filter((x) => x !== area.id);
  return rest.length >= MAX_PROBLEMS ? picked : [...rest, id];
}
