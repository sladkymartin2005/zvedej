/**
 * Poznámky na konci tvorby tréninku na míru: co člověk má, nemá, nechce nebo čeho chce víc. Každá mění plán podle pevného pravidla
 * (applyNotes v lib/tailor.ts). Vlastní text se jen porovná se slovy v `match`, nikam se neposílá.
 */
type T3 = [cs: string, en: string, sk: string];
export type NoteId =
  | 'no_rack'
  | 'no_box'
  | 'no_bar'
  | 'no_backext'
  | 'few_plates'
  | 'no_drop'
  | 'have_blocks'
  | 'have_dumbbells'
  | 'have_cable'
  | 'have_ghd'
  | 'have_wheel'
  | 'only_power'
  | 'no_split'
  | 'no_deadlift'
  | 'no_front_squat'
  | 'no_lunges'
  | 'no_jumps'
  | 'no_pullups'
  | 'no_heavy'
  | 'more_squat'
  | 'more_sets'
  | 'more_glutes'
  | 'more_back'
  | 'more_shoulders'
  | 'more_core'
  | 'more_grip'
  | 'more_calves'
  | 'more_jumps'
  | 'more_bench'
  | 'simple'
  | 'less_sets'
  | 'lighter'
  | 'long_rest'
  | 'long_warmup'
  | 'alone'
  | 'other_sport'
  | 'physical_job'
  | 'tired';
export interface PlanNote {
  id: NoteId;
  name: T3;
  /** co se v plánu stane, pro sekci „Proč zrovna takhle“ */
  done: T3;
  /** vzory v textu bez háčků a malými písmeny (cs, sk i en) */
  match: RegExp;
  /** poznámky, které si s touhle odporují */
  not?: NoteId[];
}

/** „nemám“, „chybí mi“, „bez“, „no“… a za tím do pár slov ta věc */
const without = (thing: string) =>
  new RegExp(
    `\\b(?:nem[ae]\\w*|nejsou|neni|nie je|nie su|chybi\\w*|chybaj\\w*|bez|no|without|don'?t have|do not have|haven'?t got)\\s+(?:\\w+\\s+){0,3}?(?:${thing})`,
  );
/** „nechci“, „nerad“, „nedělám“… a za tím ta věc */
const avoid = (thing: string) =>
  new RegExp(
    `\\b(?:nechc\\w*|nechce\\w*|nerad\\w*|nedela\\w*|nerob\\w*|nesmi\\w*|nemuz\\w*|nemoz\\w*|bez|vynech\\w*|vyhod\\w*|no|without|don'?t (?:want|like|do)|skip|avoid)\\s+(?:\\w+\\s+){0,3}?(?:${thing})`,
  );
/** „mám“, „I have“ a za tím do pár slov ta věc */
const have = (thing: string) => new RegExp(`\\b(?:mam|mame|i have|we have|i'?ve got)\\s+(?:\\w+\\s+){0,2}?(?:${thing})`);
/** „víc“, „silnější“, „posílit“… a za tím ta věc */
const more = (thing: string) =>
  new RegExp(`\\b(?:vic\\w*|viac|siln\\w*|pevn\\w*|posil\\w*|pridat|pridej|pridaj|more|stronger|strengthen|extra)\\s+(?:[\\w&]+\\s+){0,2}?(?:${thing})`);
const any = (...r: RegExp[]) => new RegExp(r.map((x) => x.source).join('|'));

export const PLAN_NOTES: { title: 'tm.notes.gear' | 'tm.notes.avoid' | 'tm.notes.more' | 'tm.notes.life'; items: PlanNote[] }[] = [
  {
    title: 'tm.notes.gear',
    items: [
      {
        id: 'no_rack',
        name: ['Nemám stojany', 'I have no squat rack', 'Nemám stojany'],
        done: [
          'Dřepy děláš vpředu s činkou, kterou si přemístíš ze země, a nohy doplní cviky na jednu nohu.',
          'You front squat a bar you clean from the floor, and single-leg work covers the rest.',
          'Drepy robíš vpredu s činkou, ktorú si premiestniš zo zeme, a nohy doplnia cviky na jednu nohu.',
        ],
        match: without('(?:\\w+ )?(?:stojan|rack|squat stand|stand)'),
      },
      {
        id: 'no_box',
        name: ['Nemám bednu', 'I have no box', 'Nemám debnu'],
        done: [
          'Výskoky na bednu a dřep do sedu nahradily cviky, na které stačí činka.',
          'Barbell exercises replace box jumps and box squats.',
          'Výskoky na debnu a drep do sedu nahradili cviky, na ktoré stačí činka.',
        ],
        match: without('(?:bedn|bedyn|debn|box|plyo)'),
        not: ['more_jumps'],
      },
      {
        id: 'no_bar',
        name: ['Nemám hrazdu', 'I have no pull-up bar', 'Nemám hrazdu'],
        done: ['Místo shybů děláš přítahy v předklonu.', 'Bent-over rows replace pull-ups.', 'Namiesto zhybov robíš príťahy v predklone.'],
        match: without('(?:hrazd|pull-?up bar|chin-?up bar)'),
      },
      {
        id: 'no_backext',
        name: ['Nemám lavici na hyperextenze', 'I have no back extension bench', 'Nemám lavicu na hyperextenzie'],
        done: ['Záda místo hyperextenzí posílí cvik, na který stačí činka.', 'A barbell exercise builds your back instead of back extensions.', 'Chrbát namiesto hyperextenzií posilní cvik, na ktorý stačí činka.'],
        match: without('(?:\\w+ )?(?:hyperexten|back extension)'),
      },
      {
        id: 'few_plates',
        name: ['Mám málo kotoučů', 'I don’t have many plates', 'Mám málo kotúčov'],
        done: ['Těžké tahy a dřepy vzadu nahradily výtahy a dřepy s pauzou, na ty stačí lehčí činka.', 'High pulls and pause squats replace heavy pulls and back squats, so a lighter bar is enough.', 'Ťažké ťahy a drepy vzadu nahradili výťahy a drepy s pauzou, na tie stačí ľahšia činka.'],
        match: /\b(?:malo|few|not enough|nedostatek|nedostatok)\s+(?:\w+\s+){0,2}?(?:kotouc|kotuc|zavaz|vahy|plates|weights)|\bnem\w+ (?:dost|dostatek|dostatok) (?:kotouc|kotuc|zavaz)/,
      },
      {
        id: 'no_drop',
        name: ['Nemůžu pouštět činku na zem', 'I can’t drop the bar', 'Nemôžem púšťať činku na zem'],
        done: [
          'Trh, nadhoz a jejich části mají nejvýš 70 %, aby se činka dala vždycky v klidu položit.',
          'Snatches, C&Js and their parts stay at 70% or below, so you can always lower the bar under control.',
          'Trh, nadhod a ich časti majú najviac 70 %, aby sa činka dala vždy pokojne položiť.',
        ],
        match: any(avoid('(?:poust|pust|haz|had|drop)'), /\bcan'?t drop|\b(?:sousede|susedia|susedi|neighbou?rs|panelak\w*|v byte)\b/),
      },
      {
        id: 'have_blocks',
        name: ['Mám bloky', 'I have blocks', 'Mám bloky'],
        done: ['Zdvihy z visu děláš z bloků.', 'You lift from blocks instead of from the hang.', 'Zdvihy z visu robíš z blokov.'],
        match: have('(?:blok|blocks)'),
      },
      {
        id: 'have_dumbbells',
        name: ['Mám jednoručky', 'I have dumbbells', 'Mám jednoručky'],
        done: ['Přítahy a tlaky děláš s jednoručkami.', 'You row and press with dumbbells.', 'Príťahy a tlaky robíš s jednoručkami.'],
        match: have('(?:jednoruc|dumbbell)'),
      },
      {
        id: 'have_cable',
        name: ['Mám kladku', 'I have a cable machine', 'Mám kladku'],
        done: ['V plánu je navíc face pull na zadní ramena a horní záda.', 'Face pulls are added for your rear shoulders and upper back.', 'V pláne je navyše face pull na zadné ramená a hornú časť chrbta.'],
        match: have('(?:kladk|cable)'),
      },
      {
        id: 'have_ghd',
        name: ['Mám lavici na glute-ham raise', 'I have a glute-ham bench', 'Mám lavicu na glute-ham raise'],
        done: ['Místo hyperextenzí děláš glute-ham raise.', 'Glute-ham raises replace back extensions.', 'Namiesto hyperextenzií robíš glute-ham raise.'],
        match: have('(?:ghd|glute)'),
      },
      {
        id: 'have_wheel',
        name: ['Mám kolečko na břicho', 'I have an ab wheel', 'Mám koliesko na brucho'],
        done: ['Střed těla posiluješ s kolečkem.', 'You train your core with the ab wheel.', 'Stred tela posilňuješ s kolieskom.'],
        match: have('(?:koleck|koliesk|ab wheel)'),
      },
    ],
  },
  {
    title: 'tm.notes.avoid',
    items: [
      {
        id: 'only_power',
        name: ['Nechci zvedat do hlubokého dřepu', 'No full-depth lifts, please', 'Nechcem zdvíhať do hlbokého drepu'],
        done: ['Trh a přemístění děláš jen do polodřepu, proto i s lehčí činkou.', 'You catch snatches and cleans in the power position, so the bar is lighter too.', 'Trh a premiestnenie robíš len do polodrepu, preto aj s ľahšou činkou.'],
        match: any(avoid('(?:hlubok|hlbok|full depth|deep)'), /\b(?:jen|len|only|radsi|radsej)\s+(?:\w+\s+){0,2}?(?:polodrep|power (?:snatch|clean|position))/),
      },
      {
        id: 'no_split',
        name: ['Nechci výraz do nůžek', 'No split jerks, please', 'Nechcem výraz do nožníc'],
        done: ['Všechny výrazy děláš do polodřepu.', 'You do every jerk in the power position.', 'Všetky výrazy robíš do polodrepu.'],
        match: avoid('(?:nuz[ek]|nozn|split)'),
      },
      {
        id: 'no_deadlift',
        name: ['Nechci mrtvé tahy', 'No deadlifts, please', 'Nechcem mŕtve ťahy'],
        done: ['Mrtvé tahy v plánu nejsou, záda posílí hyperextenze.', 'There are no deadlifts, back extensions build the back.', 'Mŕtve ťahy v pláne nie sú, chrbát posilnia hyperextenzie.'],
        match: avoid('(?:mrtv|deadlift)'),
      },
      {
        id: 'no_front_squat',
        name: ['Nechci dřepy vpředu', 'No front squats, please', 'Nechcem drepy vpredu'],
        done: ['Dřepuješ jen s činkou vzadu.', 'You only squat with the bar on your back.', 'Drepuješ len s činkou vzadu.'],
        match: avoid('(?:drep\\w* (?:\\w+ )?(?:vpred|vepred|pred)|predni drep|predne drep|front squat)'),
        not: ['no_rack'],
      },
      {
        id: 'no_lunges',
        name: ['Nechci výpady', 'No lunges, please', 'Nechcem výpady'],
        done: ['Místo výpadů a cviků na jednu nohu děláš hip thrust.', 'Hip thrusts replace lunges and single-leg work.', 'Namiesto výpadov a cvikov na jednu nohu robíš hip thrust.'],
        match: avoid('(?:vypad|bulhar|lunge|single-?leg)'),
      },
      {
        id: 'no_jumps',
        name: ['Nechci skákat', 'No jumping, please', 'Nechcem skákať'],
        done: ['Výskoky v plánu nejsou, nohy posílí jiný cvik.', 'There are no jumps, another exercise builds your legs.', 'Výskoky v pláne nie sú, nohy posilní iný cvik.'],
        match: avoid('(?:skak|skoky|vyskok|jump)'),
        not: ['more_jumps'],
      },
      {
        id: 'no_pullups',
        name: ['Neudělám shyb', 'I can’t do a pull-up', 'Neurobím zhyb'],
        done: ['Místo shybů děláš přítahy v předklonu.', 'Bent-over rows replace pull-ups.', 'Namiesto zhybov robíš príťahy v predklone.'],
        match: any(avoid('(?:shyb|zhyb|pull-?ups?\\b(?! bar))'), /\b(?:neudelam|nezvladnu|neumim|nedam|nespravim|neurobim|nezvladnem|can'?t do)\s+(?:\w+\s+){0,2}?(?:shyb|zhyb|pull-?up)/),
      },
      {
        id: 'no_heavy',
        name: ['Nechci těžké jedničky', 'No heavy singles', 'Nechcem ťažké jednotky'],
        done: [
          'Místo těžkých jedniček děláš dvojky, vždycky nejvýš s 80 %.',
          'You do doubles instead of heavy singles, always at 80% or below.',
          'Namiesto ťažkých jednotiek robíš dvojky, vždy najviac s 80 %.',
        ],
        match: any(avoid('(?:tezk\\w* (?:jednick|vah|cink|pokus)|tazk\\w* (?:jednotk|vah|cink|pokus)|jednick|maxim\\w*|heavy|singles)')),
      },
    ],
  },
  {
    title: 'tm.notes.more',
    items: [
      {
        id: 'more_squat',
        name: ['Chci víc dřepů', 'I want more squats', 'Chcem viac drepov'],
        done: ['Každý dřep má o jeden nástup víc.', 'Every squat has one more set.', 'Každý drep má o jeden nástup viac.'],
        match: /\b(?:vic\w*|viac|pridat|pridej|pridaj|more|extra)\s+(?:\w+\s+){0,2}?(?:drep|squat|noh|leg)/,
        not: ['other_sport', 'physical_job'],
      },
      {
        id: 'more_sets',
        name: ['Chci víc trhů a nadhozů', 'I want more snatches and C&Js', 'Chcem viac trhov a nadhodov'],
        done: ['Hlavní zdvihy mají o jeden nástup víc.', 'The main lifts have one more set.', 'Hlavné zdvihy majú o jeden nástup viac.'],
        match: more('(?:trh|nadho|nastup|seri|snatch|c&j|clean|sets)'),
        not: ['less_sets', 'tired'],
      },
      {
        id: 'more_glutes',
        name: ['Chci silnější zadek a hamstringy', 'I want stronger glutes and hamstrings', 'Chcem silnejší zadok a hamstringy'],
        done: ['V plánu je navíc hip thrust.', 'Hip thrusts are added.', 'V pláne je navyše hip thrust.'],
        match: more('(?:zad(?:ek|ku|ok)|hamstring|glute)'),
      },
      {
        id: 'more_back',
        name: ['Chci silnější záda', 'I want a stronger back', 'Chcem silnejší chrbát'],
        done: ['V plánu je víc přítahů.', 'There are more rows in the plan.', 'V pláne je viac príťahov.'],
        match: more('(?:zada\\b|chrb|back)'),
      },
      {
        id: 'more_shoulders',
        name: ['Chci silnější ramena', 'I want stronger shoulders', 'Chcem silnejšie ramená'],
        done: ['V plánu je víc tlaků nad hlavu.', 'There is more overhead pressing in the plan.', 'V pláne je viac tlakov nad hlavu.'],
        match: more('(?:ramen|ruce|ruky|tlak|shoulder|arms|press)'),
      },
      {
        id: 'more_core',
        name: ['Chci pevnější střed těla', 'I want a stronger core', 'Chcem pevnejší stred tela'],
        done: ['Střed těla posiluješ víc.', 'You train your core more.', 'Stred tela posilňuješ viac.'],
        match: more('(?:stred|brich|bruch|core|abs)'),
      },
      {
        id: 'more_grip',
        name: ['Chci silnější úchop', 'I want a stronger grip', 'Chcem silnejší úchop'],
        done: ['Na konci tréninku je navíc farmářská chůze.', 'A farmer’s walk is added at the end of the session.', 'Na konci tréningu je navyše farmárska chôdza.'],
        match: more('(?:uchop|grip|stisk|predlokti|predlakt)'),
      },
      {
        id: 'more_calves',
        name: ['Chci silnější lýtka', 'I want stronger calves', 'Chcem silnejšie lýtka'],
        done: ['V plánu jsou navíc výpony na lýtka.', 'Calf raises are added.', 'V pláne sú navyše výpony na lýtka.'],
        match: more('(?:lytk|calves)'),
      },
      {
        id: 'more_jumps',
        name: ['Chci víc výbušnosti', 'I want more power', 'Chcem viac výbušnosti'],
        done: ['V plánu je víc výskoků na bednu.', 'There are more box jumps in the plan.', 'V pláne je viac výskokov na debnu.'],
        match: more('(?:vybusn|skok|vyskok|skak|explosive|jump)'),
        not: ['no_box', 'no_jumps'],
      },
      {
        id: 'more_bench',
        name: ['Chci i bench press', 'I want bench press too', 'Chcem aj bench press'],
        done: ['V plánu je navíc bench press.', 'Bench press is added.', 'V pláne je navyše bench press.'],
        match: /\b(?:chc\w*|pridat|pridej|pridaj|want|add|vic\w*|viac|more|i|aj)\s+(?:\w+\s+){0,2}?(?:bench|benc)|^bench/,
        not: ['no_rack'],
      },
    ],
  },
  {
    title: 'tm.notes.life',
    items: [
      {
        id: 'simple',
        name: ['Nejvýš čtyři cviky na trénink', 'Four exercises per session at most', 'Najviac štyri cviky na tréning'],
        done: ['V každém tréninku zůstaly jen čtyři nejdůležitější cviky.', 'Each session keeps only its four most important exercises.', 'V každom tréningu ostali len štyri najdôležitejšie cviky.'],
        match: /\b(?:min|mene|menej|malo|fewer|less|nejvys|najviac)\s+(?:\w+\s+){0,2}?(?:cvik|cviceni|exercise)|\b(?:jednoduch\w*|simple)\s+(?:trenin|plan|workout)/,
      },
      {
        id: 'less_sets',
        name: ['Chci míň nástupů', 'I want fewer sets', 'Chcem menej nástupov'],
        done: ['Trénink má asi o pětinu míň nástupů.', 'The session has about a fifth fewer sets.', 'Tréning má asi o pätinu menej nástupov.'],
        match: /\b(?:min|mene|mensi\w*|menej|fewer|less|ubrat|uber)\s+(?:\w+\s+){0,2}?(?:nastup|seri|objem|set|volume)|\b(?:kratsi|kratke|shorter)\s+(?:trenin|workout|session)/,
        not: ['more_sets'],
      },
      {
        id: 'lighter',
        name: ['Chci začít lehčeji', 'I want to start lighter', 'Chcem začať ľahšie'],
        done: ['Všechny váhy jsou asi o 5 % nižší.', 'All weights are about 5% lower.', 'Všetky váhy sú asi o 5 % nižšie.'],
        match: /\b(?:lehc\w*|lahs\w*|lighter|easier|opatrn\w*)\b/,
      },
      {
        id: 'long_rest',
        name: ['Potřebuju delší pauzy', 'I need longer rests', 'Potrebujem dlhšie pauzy'],
        done: ['Na pauzy máš víc času, proto je v tréninku míň práce.', 'You get more time to rest, so there is less work in the session.', 'Na pauzy máš viac času, preto je v tréningu menej práce.'],
        match: /\b(?:del\w+|dlh\w+|vic|viac|longer|more)\s+(?:\w+\s+){0,2}?(?:pauz|odpocin|oddych|rest)/,
      },
      {
        id: 'long_warmup',
        name: ['Potřebuju delší rozcvičku', 'I need a longer warm-up', 'Potrebujem dlhšiu rozcvičku'],
        done: ['Na rozcvičení máš o 10 minut víc.', 'You get 10 more minutes to warm up.', 'Na rozcvičenie máš o 10 minút viac.'],
        match: /\b(?:del\w+|dlh\w+|vic|viac|longer|more)\s+(?:\w+\s+){0,2}?(?:rozcvic|warm)/,
      },
      {
        id: 'alone',
        name: ['Cvičím bez dopomoci', 'I train without a spotter', 'Cvičím bez dopomoci'],
        done: ['Dřepy mají nejvýš 80 %, ať z nich vždycky vstaneš.', 'Squats stay at 80% or below, so you can always stand up.', 'Drepy majú najviac 80 %, aby sa z nich dalo vždy vstať.'],
        match: /\b(?:sam|sama|o samote|osamote|alone|by myself|dopomoc\w*|spotter|nikdo me nejisti|nikto ma neisti)\b/,
      },
      {
        id: 'other_sport',
        name: ['Vedle toho dělám jiný sport', 'I also do another sport', 'Popritom robím iný šport'],
        done: ['Dřepy mají o jeden nástup míň, ať ti zbydou nohy i na druhý sport.', 'Squats have one set less, so your legs have something left for the other sport.', 'Drepy majú o jeden nástup menej, nech ti ostanú nohy aj na druhý šport.'],
        match: /\b(?:jin\w* sport|in\w* sport|another sport|other sport|beham|behani|behavam|fotbal\w*|futbal\w*|florbal\w*|hokej\w*|crossfit\w*|atletik\w*|basket\w*|volejbal\w*|cyklistik\w*|jezdim na kole|running|football|soccer|hockey)\b/,
        not: ['more_squat'],
      },
      {
        id: 'physical_job',
        name: ['Mám fyzicky náročnou práci', 'I have a physical job', 'Mám fyzicky náročnú prácu'],
        done: ['Dřepy a tahy mají o jeden nástup míň.', 'Squats and pulls have one set less.', 'Drepy a ťahy majú o jeden nástup menej.'],
        match: /\b(?:fyzick\w*|narocn\w*|tezk\w*|tazk\w*|physical|manual)\s+(?:\w+\s+){0,2}?(?:prac|job|work)/,
        not: ['more_squat'],
      },
      {
        id: 'tired',
        name: ['Málo spím nebo mám hodně stresu', 'I sleep little or have a lot of stress', 'Málo spím alebo mám veľa stresu'],
        done: ['Plán je o něco lehčí a má míň nástupů.', 'The plan is a little lighter and has fewer sets.', 'Plán je o niečo ľahší a má menej nástupov.'],
        match: /\b(?:malo spim|spim malo|nevysp\w*|stres\w*|unaven\w*|unava|smeny|nocni|nocne|sleep (?:little|badly)|little sleep|tired|stress\w*|shifts?|night shift)\b/,
        not: ['more_sets'],
      },
    ],
  },
];
export const ALL_NOTES = PLAN_NOTES.flatMap((g) => g.items);

const clash = (a: NoteId, b: NoteId) => ALL_NOTES.some((n) => (n.id === a && n.not?.includes(b)) || (n.id === b && n.not?.includes(a)));

/** Zaškrtne nebo zruší poznámku; ta, která si s ní odporuje, se zruší sama. */
export function toggleNote(picked: NoteId[], id: NoteId): NoteId[] {
  if (picked.includes(id)) return picked.filter((x) => x !== id);
  return [...picked.filter((x) => !clash(x, id)), id];
}

const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/’/g, "'")
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/**
 * Co z vlastního textu poznáme; každá část věty zvlášť, ať „nemám stojany, chci víc dřepů“ najde obojí.
 * `rest` = části, kterým nerozumíme, ty plán nemění.
 */
export function readNote(text: string, allowed: NoteId[]): { found: NoteId[]; rest: string[] } {
  const found: NoteId[] = [];
  const rest: string[] = [];
  let lead = '';
  for (const part of text.split(/[,.;!?\n]+|\s(?:a|i|ani|ale|and|but|or|nor|alebo)\s/i).map((x) => x.trim())) {
    if (!part) continue;
    const p = plain(part);
    const hits = (q: string) => ALL_NOTES.filter((n) => allowed.includes(n.id) && n.match.test(q)).map((n) => n.id);
    // „nemám stojany ani hrazdu“: sloveso z předchozí části platí i pro další věc
    let ids = hits(p);
    if (!ids.length && lead) ids = hits(`${lead} ${p}`);
    const verb = p.match(/\b(?:nem[ae]\w*|chybi\w*|chybaj\w*|bez|nechc\w*|without|no|don'?t (?:have|want)|mam|mame|i have|siln\w*|pevn\w*|vic|viac|stronger|more)\b/);
    if (verb) lead = verb[0];
    if (ids.length) found.push(...ids.filter((x) => !found.includes(x)));
    else rest.push(part);
  }
  return { found, rest };
}
