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
  /** cviky navíc, první je nejdůležitější; za dvojtečkou způsob provedení (loading.ts) */
  ex: string[];
  /** jiné cviky pro začátečníka */
  exNew?: string[];
  /** cviky do rozcvičky (warmupDrills) */
  drills?: string[];
}
/** Oblast jde vybrat i celá, pak platí její vlastní `ex` a `why`. */
export interface ProblemArea extends Problem {
  items: Problem[];
}

const p = (id: string, name: T3, why: T3, ex: string[], drills?: string[], exNew?: string[]): Problem => ({ id, name, why, ex, drills, exNew });

const HIPS: T3 = ['Zadek mi jde od země moc brzo', 'My hips shoot up off the floor', 'Zadok mi ide od zeme priskoro'];
const HIPS_WHY: T3 = [
  'Bývá to startovní polohou, škubnutím nebo slabšíma nohama. Pauza u kolen učí zvedat zadek a ramena najednou, dřep s pauzou posílí nohy.',
  'It usually comes from the start position, yanking the bar or weaker legs. A pause at the knees teaches hips and shoulders to rise together, pause squats build the legs.',
  'Býva to štartovou polohou, trhnutím alebo slabšími nohami. Pauza pri kolenách učí dvíhať zadok a ramená naraz, drep s pauzou posilní nohy.',
];
const JUMP: T3 = ['Při zdvihu skáču dopředu', 'I jump forward', 'Pri zdvihu skáčem dopredu'];
const JUMP_WHY: T3 = [
  'Váha ti jde brzy na špičky. Pauza u kolen tě naučí stát na celém chodidle.',
  'Your weight shifts to the toes too early. A pause at the knees teaches you to stay on the whole foot.',
  'Váha ti ide skoro na špičky. Pauza pri kolenách ťa naučí stáť na celom chodidle.',
];
const FORWARD: T3 = ['Činka mi utíká dopředu', 'The bar swings away from me', 'Činka mi uteká dopredu'];

export const PROBLEM_AREAS: ProblemArea[] = [
  {
    ...p('snatch', ['Trh', 'Snatch', 'Trh'], ['Trh trénuješ častěji a po částech.', 'You snatch more often and in parts.', 'Trh trénuješ častejšie a po častiach.'], ['hang_snatch', 'snatch_balance']),
    items: [
      p('snatch_hips', HIPS, HIPS_WHY, ['snatch_deadlift:pauza', 'pause_squat']),
      p('snatch_forward', FORWARD, ['Naučíš se tahat činku nahoru podél těla, ne obloukem před sebou.', 'You learn to pull the bar up along your body, not in a loop in front of you.', 'Naučíš sa ťahať činku hore popri tele, nie oblúkom pred sebou.'], ['snatch_high_pull', 'muscle_snatch'], undefined, ['muscle_snatch', 'knee_snatch']),
      p('snatch_arms', ['Krčím ruce moc brzo', 'I bend my arms too early', 'Krčím ruky priskoro'], ['Mrtvý tah s pauzou a trh od kolen učí tahat nohama, ruce zůstanou natažené.', 'Paused deadlifts and snatches from the knees teach you to pull with the legs and long arms.', 'Mŕtvy ťah s pauzou a trh od kolien učia ťahať nohami, ruky ostanú natiahnuté.'], ['snatch_deadlift:pauza', 'knee_snatch']),
      p('snatch_under', ['Pomalu podlézám pod činku', 'I’m slow getting under the bar', 'Pomaly podliezam pod činku'], ['Spády a trh z visu nutí k rychlému podlezení.', 'Snatch balances and hang snatches force a fast drop under the bar.', 'Spády a trh z visu nútia k rýchlemu podlezeniu.'], ['snatch_balance', 'hang_snatch']),
      p('snatch_elbows', ['Nedopnu lokty', 'I don’t lock out my elbows', 'Nedopnem lakte'], ['Bývá to spíš načasováním než slabými pažemi. Naučíš se lokty zamknout hned a výdrž je zpevní.', 'It is usually timing, not weak arms. You learn to lock out at once and the hold makes it solid.', 'Býva to skôr načasovaním ako slabými pažami. Naučíš sa lakte zamknúť hneď a výdrž ich spevní.'], ['snatch_balance:vydrz', 'overhead_squat:vydrz']),
      p('snatch_catch', ['Neudržím činku v dřepu', 'I lose the bar in the bottom', 'Neudržím činku v drepe'], ['Nacvičíš jistotu dole, kde trh nejčastěji padá.', 'You practise staying solid in the bottom, where most snatches are lost.', 'Nacvičíš istotu dole, kde trh najčastejšie padá.'], ['overhead_squat:vydrz', 'snatch_balance:vydrz'], ['ankle_rock', 't_spine_roll']),
      p('snatch_front', ['Činka mi padá dopředu', 'I miss it in front', 'Činka mi padá dopredu'], ['Často utečeš dopředu už v tahu. Pauza ho zpevní a naučíš se vést činku podél těla.', 'You often drift forward already in the pull. A pause makes it solid and you learn to guide the bar along your body.', 'Často utečieš dopredu už v ťahu. Pauza ho spevní a naučíš sa viesť činku popri tele.'], ['snatch_deadlift:pauza', 'muscle_snatch']),
      p('snatch_jump', JUMP, JUMP_WHY, ['snatch_deadlift:pauza', 'knee_snatch']),
      p('snatch_feet', ['Dopadám moc široko', 'My feet land too wide', 'Dopadám príliš naširoko'], ['Naučíš se dopadnout rovnou do svého dřepu a věřit si v něm.', 'You learn to land straight in your squat and trust it.', 'Naučíš sa dopadnúť rovno do svojho drepu a veriť si v ňom.'], ['snatch_balance', 'pause_squat'], ['ankle_rock']),
    ],
  },
  {
    ...p('clean', ['Přemístění', 'Clean', 'Premiestnenie'], ['Přemístění trénuješ ve víc dnech a po částech.', 'You clean on more days and in parts.', 'Premiestnenie trénuješ vo viacerých dňoch a po častiach.'], ['hang_clean', 'power_clean']),
    items: [
      p('clean_hips', HIPS, HIPS_WHY, ['clean_deadlift:pauza', 'pause_squat']),
      p('clean_forward', FORWARD, ['Od kolen se naučíš držet činku blízko těla.', 'Work from the knees teaches you to keep the bar close.', 'Od kolien sa naučíš držať činku blízko tela.'], ['knee_clean', 'clean_high_pull'], undefined, ['knee_clean', 'hang_clean']),
      p('clean_jump', JUMP, JUMP_WHY, ['clean_deadlift:pauza', 'knee_clean']),
      p('clean_elbows', ['Pomalu protáčím lokty', 'My elbows are slow', 'Pomaly pretáčam lakte'], ['Z visu je na protočení míň času, takže se zrychlí.', 'From the hang there is less time to turn over, so the elbows get faster.', 'Z visu je na pretočenie menej času, takže sa zrýchli.'], ['hang_clean', 'power_clean']),
      p('clean_crash', ['Činka mi padá na ramena', 'The bar crashes on me', 'Činka mi padá na ramená'], ['Naučíš se činku potkat dřív a držet s ní kontakt.', 'You learn to meet the bar earlier and stay connected to it.', 'Naučíš sa činku stretnúť skôr a držať s ňou kontakt.'], ['power_clean', 'hang_clean']),
      p('clean_stand', ['Nevstanu z dřepu', 'I can’t stand up from the clean', 'Nevstanem z drepu'], ['Víc dřepů vpředu a s pauzou, ať máš dole rezervu.', 'More front and pause squats, so you have something left in the bottom.', 'Viac drepov vpredu a s pauzou, nech máš dole rezervu.'], ['front_squat', 'pause_squat']),
    ],
  },
  {
    ...p('jerk', ['Výraz', 'Jerk', 'Výraz'], ['Výraz trénuješ i samostatně, bez únavy z přemístění.', 'You also jerk on its own, without the fatigue of the clean.', 'Výraz trénuješ aj samostatne, bez únavy z premiestnenia.'], ['jerk_rack', 'power_jerk']),
    items: [
      p('jerk_elbows', ['Nedopnu lokty', 'I press out or don’t lock out', 'Nedopnem lakte'], ['Bývá to spíš načasováním než slabými pažemi. Naučíš se tlačit déle nohama a lokty zamknout hned.', 'It is usually timing, not weak arms. You learn to drive longer with the legs and lock out at once.', 'Býva to skôr načasovaním ako slabými pažami. Naučíš sa tlačiť dlhšie nohami a lakte zamknúť hneď.'], ['power_jerk', 'push_press']),
      p('jerk_dip', ['Podřep mám křivý nebo mělký', 'My dip is crooked or shallow', 'Podrep mám krivý alebo plytký'], ['S pauzou v podřepu ucítíš, jestli stojíš na celém chodidle a trup je rovně.', 'Pausing in the dip lets you feel whether you are on the whole foot with a straight torso.', 'S pauzou v podrepe ucítiš, či stojíš na celom chodidle a trup je rovno.'], ['jerk_dip:pauza', 'power_jerk']),
      p('jerk_forward', ['Činka mi letí dopředu', 'The bar drifts forward', 'Činka mi letí dopredu'], ['Nacvičíš rovný podřep, ze kterého jde činka přímo nahoru.', 'You practise a straight dip that sends the bar straight up.', 'Nacvičíš rovný podrep, z ktorého ide činka priamo hore.'], ['jerk_dip:pauza', 'power_jerk']),
      p('jerk_legs', ['Málo tlačím nohama', 'I don’t use my legs enough', 'Málo tlačím nohami'], ['Naučíš se dotlačit činku nohama co nejvýš, než pod ni půjdeš.', 'You learn to push the bar as high as you can with the legs before going under.', 'Naučíš sa dotlačiť činku nohami čo najvyššie, kým pod ňu pôjdeš.'], ['jerk_drive', 'push_press'], undefined, ['push_press', 'jerk_dip:pauza']),
      p('jerk_split', ['Nejistě stojím v nůžkách', 'My split is unstable', 'Neisto stojím v nožniciach'], ['Víc výrazů do nůžek a výpady, ať máš pod činkou pevný postoj.', 'More split jerks and lunges for a solid base under the bar.', 'Viac výrazov do nožníc a výpady, nech máš pod činkou pevný postoj.'], ['split_jerk', 'lunges']),
      p('jerk_recover', ['Neudržím ho při vstávání z nůžek', 'I lose it standing up from the split', 'Neudržím ho pri vstávaní z nožníc'], ['Výdrž v nůžkách tě naučí činku nejdřív uklidnit a vstát až potom.', 'Holding the split teaches you to settle the bar first and stand up after.', 'Výdrž v nožniciach ťa naučí činku najprv upokojiť a vstať až potom.'], ['split_jerk:vydrz', 'lunges']),
      p('jerk_tired', ['Po přemístění už nemám sílu', 'I’m spent after the clean', 'Po premiestnení už nemám silu'], ['Silnější dřep vpředu znamená, že ti na výraz zbyde víc.', 'A stronger front squat leaves you more for the jerk.', 'Silnejší drep vpredu znamená, že ti na výraz ostane viac.'], ['front_squat', 'jerk_rack']),
    ],
  },
  {
    ...p('legs', ['Slabý dřep', 'Weak squat', 'Slabý drep'], ['Víc práce na nohy a dřep s pauzou.', 'More leg work and pause squats.', 'Viac práce na nohy a drep s pauzou.'], ['pause_squat', 'lunges']),
    items: [
      p('legs_bottom', ['Nezvednu se zespodu', 'I get stuck in the bottom', 'Nezdvihnem sa zospodu'], ['Pauza dole vezme odraz a posílí přesně to nejtěžší místo.', 'The pause removes the bounce and builds exactly the hardest spot.', 'Pauza dole zoberie odraz a posilní presne to najťažšie miesto.'], ['pause_squat', 'bulgarian']),
      p('legs_middle', ['Zaseknu se v půlce', 'I stall halfway up', 'Zaseknem sa v polovici'], ['Dřep do sedu a dřep s pauzou posílí nohy přesně tam, kde to vázne.', 'Box squats and pause squats strengthen your legs exactly where you stall.', 'Drep do sedu a drep s pauzou posilnia nohy presne tam, kde to viazne.'], ['box_squat', 'pause_squat']),
      p('legs_lean', ['Padám v dřepu dopředu', 'I tip forward', 'Padám v drepe dopredu'], ['Většinou za to můžou slabší nohy, ne záda. Pauza a dřep vpředu tě naučí zůstat vzpřímeně.', 'It is mostly weaker legs, not the back. Pauses and front squats teach you to stay upright.', 'Väčšinou za to môžu slabšie nohy, nie chrbát. Pauza a drep vpredu ťa naučia ostať vzpriamene.'], ['pause_squat', 'front_squat']),
      p('legs_knees', ['Kolena mi jdou k sobě', 'My knees cave in', 'Kolená mi idú k sebe'], ['Pomalý dřep s pauzou tě naučí kolena hlídat a volnější kotníky jim dají místo.', 'Slow pause squats teach you to control the knees, and looser ankles give them room.', 'Pomalý drep s pauzou ťa naučí kolená strážiť a voľnejšie členky im dajú miesto.'], ['pause_squat', 'bulgarian'], ['ankle_rock', 'calf_wall']),
    ],
  },
  {
    ...p('pull', ['Tah ze země', 'Pull from the floor', 'Ťah zo zeme'], ['Mrtvé tahy v trhovém i nadhozovém úchopu, jeden z nich s pauzou u kolen.', 'Deadlifts with both snatch and clean grip, one of them with a pause at the knees.', 'Mŕtve ťahy v trhovom aj nadhodovom úchope, jeden z nich s pauzou pri kolenách.'], ['clean_deadlift:pauza', 'snatch_deadlift']),
    items: [
      p('pull_hips', HIPS, HIPS_WHY, ['clean_deadlift:pauza', 'pause_squat']),
      p('pull_off', ['Neodlepím činku od země', 'I can’t break it off the floor', 'Neodlepím činku od zeme'], ['Mrtvý tah buduje sílu od země, dřep s pauzou sílu nohou zespodu.', 'Deadlifts build strength off the floor, pause squats build legs from the bottom.', 'Mŕtvy ťah buduje silu od zeme, drep s pauzou silu nôh zospodu.'], ['clean_deadlift', 'pause_squat']),
      p('pull_back', ['Kulatí se mi záda', 'My back rounds', 'Guľatí sa mi chrbát'], ['Posílíme záda a hamstringy s vahou, kterou udržíš rovně.', 'We strengthen back and hamstrings with a weight you can hold flat.', 'Posilníme chrbát a hamstringy s váhou, ktorú udržíš rovno.'], ['back_ext', 'rdl'], ['cat_cow', 'hip_9090']),
      p('pull_far', ['Činka jde daleko od těla', 'The bar is too far from me', 'Činka ide ďaleko od tela'], ['Pauza u kolen ti ukáže, kde má činka být, a přítahy posílí svaly, které ji u těla drží.', 'The pause at the knees shows you where the bar should be, and rows build the muscles that keep it there.', 'Pauza pri kolenách ti ukáže, kde má činka byť, a príťahy posilnia svaly, ktoré ju pri tele držia.'], ['snatch_deadlift:pauza', 'row']),
      p('pull_finish', ['Nedotáhnu tah do konce', 'I don’t finish the pull', 'Nedotiahnem ťah do konca'], ['Naučíš se dotáhnout pohyb nohama až do konce, než půjdeš pod činku.', 'You learn to finish the drive with your legs before going under the bar.', 'Naučíš sa dotiahnuť pohyb nohami až do konca, kým pôjdeš pod činku.'], ['clean_high_pull', 'knee_snatch'], undefined, ['hang_clean', 'knee_snatch']),
    ],
  },
  {
    ...p('overhead', ['Jistota s činkou nad hlavou', 'Stability overhead', 'Istota s činkou nad hlavou'], ['Dřep s činkou nad hlavou a spády.', 'Overhead squats and snatch balances.', 'Drep s činkou nad hlavou a spády.'], ['overhead_squat:vydrz', 'snatch_balance']),
    items: [
      p('overhead_elbows', ['Povolí mi lokty', 'My elbows give way', 'Povolia mi lakte'], ['Tlak nohama i rukama posílí ramena a výdrž nad hlavou zpevní zamčené lokty.', 'Push presses build the shoulders and holds overhead make the lockout solid.', 'Tlak nohami aj rukami posilní ramená a výdrž nad hlavou spevní zamknuté lakte.'], ['push_press', 'overhead_squat:vydrz']),
      p('overhead_shake', ['Činka se mi nahoře třese', 'The bar wobbles overhead', 'Činka sa mi hore trasie'], ['Výdrž dole tě naučí činku nad hlavou uklidnit, než vstaneš.', 'Holding the bottom teaches you to settle the bar before standing up.', 'Výdrž dole ťa naučí činku nad hlavou upokojiť, kým vstaneš.'], ['overhead_squat:vydrz', 'snatch_balance:vydrz'], ['iyt']),
      p('overhead_fear', ['Bojím se jít pod činku', 'I’m afraid to get under the bar', 'Bojím sa ísť pod činku'], ['Spády začínají lehce a zvyknou tě na činku nad hlavou.', 'Snatch balances start light and get you used to the bar overhead.', 'Spády začínajú ľahko a zvyknú ťa na činku nad hlavou.'], ['snatch_balance', 'overhead_squat:lehce']),
    ],
  },
  {
    ...p('mobility', ['Mobilita', 'Mobility', 'Mobilita'], ['Rozcvička uvolní kotníky, kyčle i ramena a dřep s výdrží tě naučí nový rozsah používat.', 'The warm-up loosens ankles, hips and shoulders, and squats with a hold teach you to use the new range.', 'Rozcvička uvoľní členky, bedrá aj ramená a drep s výdržou ťa naučí nový rozsah používať.'], ['overhead_squat:lehce'], ['ankle_rock', 'hip_9090', 't_spine_roll', 'pass_through', 'squat_hold']),
    items: [
      p('mob_ankles', ['Zvedají se mi paty', 'My heels come up', 'Dvíhajú sa mi päty'], ['Uvolníme kotníky a lýtka a pauza dole tě naučí nový rozsah používat.', 'We loosen ankles and calves, and the pause at the bottom teaches you to use the new range.', 'Uvoľníme členky a lýtka a pauza dole ťa naučí nový rozsah používať.'], ['pause_squat'], ['ankle_rock', 'calf_wall', 'squat_hold']),
      p('mob_hips', ['Nesednu do hlubokého dřepu', 'I can’t sit deep', 'Nesadnem do hlbokého drepu'], ['Uvolníme kotníky a kyčle a zvykneš si na spodní polohu.', 'We open your ankles and hips and get you used to the bottom position.', 'Uvoľníme členky a bedrá a zvykneš si na spodnú polohu.'], ['pause_squat'], ['ankle_rock', 'hip_9090', 'cossack', 'squat_hold']),
      p('mob_shoulders', ['Nedám ruce rovně nad hlavu', 'I can’t get my arms straight overhead', 'Nedám ruky rovno nad hlavu'], ['Uvolníme ramena a hrudní páteř a s lehkou činkou polohu zpevníš.', 'We loosen your shoulders and upper back, and a light bar makes the position solid.', 'Uvoľníme ramená a hrudnú chrbticu a s ľahkou činkou polohu spevníš.'], ['overhead_squat:lehce'], ['t_spine_roll', 'pass_through', 'lat_wall', 'ext_rot']),
      p('mob_rack', ['Neudržím lokty nahoře vpředu', 'I can’t keep my elbows up in the rack', 'Neudržím lakte hore vpredu'], ['Uvolníme zápěstí, záda a široké svaly zádové a dřep vpředu polohu upevní.', 'We loosen your wrists, upper back and lats, and front squats make the position stick.', 'Uvoľníme zápästia, chrbát a široké svaly chrbta a drep vpredu polohu upevní.'], ['front_squat'], ['wrist', 'lat_wall', 't_spine_roll']),
    ],
  },
  {
    ...p('body', ['Rychlost a zpevnění', 'Speed and bracing', 'Rýchlosť a spevnenie'], ['Lehčí a rychlé zdvihy a k tomu cviky na pevný střed těla.', 'Lighter, fast lifts plus work for a solid core.', 'Ľahšie a rýchle zdvihy a k tomu cviky na pevný stred tela.'], ['hang_snatch', 'ab_wheel']),
    items: [
      p('body_speed', ['Chybí mi rychlost', 'I lack speed', 'Chýba mi rýchlosť'], ['Lehčí zdvihy do polodřepu a výskoky, vždycky naplno rychle.', 'Lighter power lifts and jumps, always at full speed.', 'Ľahšie zdvihy do polodrepu a výskoky, vždy naplno rýchlo.'], ['power_snatch', 'box_jump']),
      p('body_core', ['Povolí mi střed těla', 'My core gives way', 'Povolí mi stred tela'], ['Pevný střed těla přenese sílu nohou až do činky.', 'A solid core carries your leg power into the bar.', 'Pevný stred tela prenesie silu nôh až do činky.'], ['ab_wheel', 'back_ext']),
      p('body_heavy', ['Mám respekt z těžkých vah', 'Heavy weights scare me', 'Mám rešpekt z ťažkých váh'], ['Mrtvé tahy a dřepy vpředu tě zvyknou na těžší činku bez rizika nad hlavou.', 'Deadlifts and front squats get you used to a heavier bar without it being overhead.', 'Mŕtve ťahy a drepy vpredu ťa zvyknú na ťažšiu činku bez rizika nad hlavou.'], ['clean_deadlift', 'front_squat']),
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
