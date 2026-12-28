/**
 * Poznámky na konci tvorby tréninku na míru: co člověk nemá nebo nechce. Každá mění plán podle pevného pravidla
 * (applyNotes v lib/tailor.ts). Vlastní text se jen porovná se slovy v `match`, nikam se neposílá.
 */
type T3 = [cs: string, en: string, sk: string];
export type NoteId = 'no_rack' | 'no_box' | 'no_bar' | 'no_drop' | 'no_deadlift' | 'no_heavy' | 'more_squat' | 'less_sets' | 'simple' | 'other_sport';
export interface PlanNote {
  id: NoteId;
  name: T3;
  /** co se v plánu stane, pro sekci „Proč zrovna takhle“ */
  done: T3;
  /** vzory v textu bez háčků a malými písmeny (cs, sk i en) */
  match: RegExp;
  /** poznámka, která si s touhle odporuje */
  not?: NoteId;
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
const any = (...r: RegExp[]) => new RegExp(r.map((x) => x.source).join('|'));

export const PLAN_NOTES: { title: 'tm.notes.gear' | 'tm.notes.plan'; items: PlanNote[] }[] = [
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
      },
      {
        id: 'no_bar',
        name: ['Nemám hrazdu', 'I have no pull-up bar', 'Nemám hrazdu'],
        done: ['Místo shybů děláš přítahy v předklonu.', 'Bent-over rows replace pull-ups.', 'Namiesto zhybov robíš príťahy v predklone.'],
        match: any(without('(?:hrazd|pull-?up bar|chin-?up bar)'), avoid('(?:shyb|zhyb|pull-?ups?\\b(?! bar))'), /\b(?:neudelam|nezvladnu|neumim|nedam|nespravim|nezvladnem|can'?t do)\s+(?:\w+\s+){0,2}?(?:shyb|zhyb|pull-?up)/),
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
    ],
  },
  {
    title: 'tm.notes.plan',
    items: [
      {
        id: 'no_deadlift',
        name: ['Nechci mrtvé tahy', 'No deadlifts, please', 'Nechcem mŕtve ťahy'],
        done: ['Mrtvé tahy v plánu nejsou, záda posílí hyperextenze.', 'There are no deadlifts, back extensions build the back.', 'Mŕtve ťahy v pláne nie sú, chrbát posilnia hyperextenzie.'],
        match: avoid('(?:mrtv|deadlift)'),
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
      {
        id: 'more_squat',
        name: ['Chci víc dřepů', 'I want more squats', 'Chcem viac drepov'],
        done: ['Každý dřep má o jeden nástup víc.', 'Every squat has one more set.', 'Každý drep má o jeden nástup viac.'],
        match: /\b(?:vic\w*|viac|pridat|pridej|pridaj|more|extra)\s+(?:\w+\s+){0,2}?(?:drep|squat|noh|leg)/,
        not: 'other_sport',
      },
      {
        id: 'less_sets',
        name: ['Chci míň nástupů', 'I want fewer sets', 'Chcem menej nástupov'],
        done: ['Trénink má asi o pětinu míň nástupů.', 'The session has about a fifth fewer sets.', 'Tréning má asi o pätinu menej nástupov.'],
        match: /\b(?:min|mene|mensi\w*|menej|fewer|less|ubrat|uber)\s+(?:\w+\s+){0,2}?(?:nastup|seri|objem|set|volume)|\b(?:kratsi|kratke|shorter)\s+(?:trenin|workout|session)/,
      },
      {
        id: 'simple',
        name: ['Nejvýš čtyři cviky na trénink', 'Four exercises per session at most', 'Najviac štyri cviky na tréning'],
        done: ['V každém tréninku zůstaly jen čtyři nejdůležitější cviky.', 'Each session keeps only its four most important exercises.', 'V každom tréningu ostali len štyri najdôležitejšie cviky.'],
        match: /\b(?:min|mene|menej|malo|fewer|less|nejvys|najviac)\s+(?:\w+\s+){0,2}?(?:cvik|cviceni|exercise)|\b(?:jednoduch\w*|simple)\s+(?:trenin|plan|workout)/,
      },
      {
        id: 'other_sport',
        name: ['Vedle toho dělám jiný sport', 'I also do another sport', 'Popritom robím iný šport'],
        done: ['Dřepy mají o jeden nástup míň, ať ti zbydou nohy i na druhý sport.', 'Squats have one set less, so your legs have something left for the other sport.', 'Drepy majú o jeden nástup menej, nech ti ostanú nohy aj na druhý šport.'],
        match: /\b(?:jin\w* sport|in\w* sport|another sport|other sport|beham|behani|behavam|fotbal\w*|futbal\w*|florbal\w*|hokej\w*|crossfit\w*|atletik\w*|basket\w*|volejbal\w*|cyklistik\w*|jezdim na kole|running|football|soccer|hockey)\b/,
        not: 'more_squat',
      },
    ],
  },
];
export const ALL_NOTES = PLAN_NOTES.flatMap((g) => g.items);

/** Zaškrtne nebo zruší poznámku; ta, která si s ní odporuje, se zruší sama. */
export function toggleNote(picked: NoteId[], id: NoteId): NoteId[] {
  if (picked.includes(id)) return picked.filter((x) => x !== id);
  const not = ALL_NOTES.find((n) => n.id === id)?.not;
  return [...picked.filter((x) => x !== not), id];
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
    const verb = p.match(/\b(?:nem[ae]\w*|chybi\w*|chybaj\w*|bez|nechc\w*|without|no|don'?t (?:have|want))\b/);
    if (verb) lead = verb[0];
    if (ids.length) found.push(...ids.filter((x) => !found.includes(x)));
    else rest.push(part);
  }
  return { found, rest };
}
