import type { HelpSection } from './types';

export const HELP_CS: HelpSection[] = [
  {
    id: 'start',
    icon: 'rocket',
    title: 'Začínáme',
    items: [
      {
        q: 'Potřebuju účet?',
        a: 'Ano. Stačí jméno, datum narození a e-mail. V aplikaci jsou zprávy, videa a profily ostatních, proto dovnitř pouštíme jen lidi, kteří na to mají věk. S účtem taky nepřijdeš o tréninky, když změníš telefon.',
      },
      {
        q: 'Úvodní průvodce',
        a: 'Při prvním spuštění se tě aplikace zeptá, jestli máš trenéra. Když ne, sestaví ti po pár otázkách trénink na míru. Můžeš to přeskočit.',
      },
      {
        q: 'Prohlídka ovládání',
        a: 'Krátká prohlídka postupně zvýrazní hlavní části aplikace a vysvětlí je. Spustíš ji kdykoli tady nahoře klepnutím na „Prohlídka ovládání“.',
      },
      {
        q: 'Spodní lišta',
        a: 'ČSV = Svaz (závody a novinky), činka = Tréninky, tlačítko přehrát = Výzva měsíce, ozubené kolo = Nastavení, tvoje fotka = Profil. Klepnutí na ikonu sekce, ve které už jsi, tě vrátí na její začátek. Na počítači je místo lišty panel vlevo, kde najdeš i Přátele a zprávy.',
      },
      {
        q: 'Jazyk, jednotky, vzhled',
        a: 'Nastavení → Vzhled a jazyk a Tréninky: čeština, slovenština nebo angličtina, světlý či tmavý vzhled, kilogramy nebo libry, váha osy a délka pauzy.',
      },
    ],
  },
  {
    id: 'csv',
    icon: 'newspaper',
    title: 'Svaz – závody a novinky',
    items: [
      {
        q: 'Kalendář závodů',
        a: 'Svaz → Závody → Kalendář. Ukazuje nadcházející a proběhlé závody a výsledky. Barva u závodu: červená = MČR, modrá = liga, šedá = ostatní soutěže. Klepnutím na závod otevřeš detail s přílohami (propozice, startovky, výsledky). U závodu, na který se chystáš, klepni na přesýpací hodiny: ve Svazu nad závody uvidíš, kolik dní zbývá, a přijde ti upozornění měsíc předem, pak tři, dva a jeden týden předem a den předem. Dalším klepnutím označení zrušíš.',
      },
      {
        q: 'Novinky',
        a: 'Svaz → Novinky. Přebírá články z webu vzpirani.cz. Klepnutím otevřeš celý článek.',
      },
      {
        q: 'Hledání vzpěračů a klubů',
        a: 'Do pole nahoře napiš jméno nebo klub. Ve výsledcích přepínáš mezi Vzpěrači a Kluby. Profil klubu ukazuje adresu, kontakty a členy, kteří mají aplikaci.',
      },
      {
        q: 'Bez signálu',
        a: 'Když se data nenačtou, ukáže se poslední uložená verze s upozorněním. Stáhnutím seznamu dolů obsah obnovíš.',
      },
    ],
  },
  {
    id: 'plans',
    icon: 'calendar',
    title: 'Tréninkové plány',
    items: [
      {
        q: 'Vytvoření plánu',
        a: 'Tréninky → Plány → Napsat si vlastní. Když už nějaký plán máš, je to Nový plán → Vlastní plán. Průvodce má 3 kroky: název a délka plánu, dny v týdnu, cviky pro každý den.',
      },
      {
        q: 'Nástupy, opakování a zátěž',
        a: 'U cviku nastavíš počet nástupů × opakování a zátěž: procenta z maxima (20–150 %, aplikace dopočítá kila podle tvých maxim), přesná kila, RPE (náročnost 1–10) nebo bez zátěže. Jeden cvik může mít víc řádků, např. 3 × 2, 75 % a 2 × 1, 85 %.',
      },
      {
        q: 'Týdenní progrese',
        a: 'U plánu můžeš nastavit, o kolik procent se má každý týden přidávat (např. +2,5 %). Váhy v procentech se pak samy zvyšují; na kartě plánu vidíš „Týden 2 z 6“. Po posledním týdnu se už nepřidává a aplikace ti nabídne vybrat další plán.',
      },
      {
        q: 'Aktivace a změny',
        a: 'Aktivní je vždy jen jeden plán – ten se ukazuje v Tréninky → Dnes. V plánu klepni na den a uprav jeho cviky, změny se ukládají samy. Název, začátek, kopie, archiv i „Změnit od příštího týdne“ (stará verze zůstane v historii) jsou pod třemi tečkami. Plán v Archivu smažeš košem vpravo, zapsané tréninky v deníku zůstanou.',
      },
      {
        q: 'Trénink na míru',
        a: 'Plány → Trénink na míru: odpovíš na pár otázek (zaměření, zkušenosti, věk, váha, volné dny, čas, jestli chceš kila, RPE, nebo cviky bez vah, a poznámky, třeba že nemáš stojany) a aplikace ti sestaví plán i s vysvětlením, proč vypadá právě takhle. Začátečník nepotřebuje znát svá maxima. Pak klepni na „Začít podle plánu“ nebo „Nejdřív upravit“. Na konci bloku ti aplikace navrhne nová maxima a další blok. V tréninku jde cvik vyměnit šipkami u jeho názvu.',
      },
      {
        q: 'Plán od trenéra',
        a: 'Když ti trenér pošle plán, objeví se v Tréninky → Dnes s označením „Od trenéra“ a dostaneš upozornění. Úpravy od trenéra se ti promítnou automaticky. Starý plán od trenéra smažeš v Archivu. Trenér ti ho pak může poslat znovu.',
      },
    ],
  },
  {
    id: 'workout',
    icon: 'barbell',
    title: 'Trénink',
    items: [
      {
        q: 'Začít trénink',
        a: 'Tréninky → Dnes → Začít trénink. Cviky a váhy se předvyplní podle plánu. Pod třemi tečkami upravíš cviky, odcvičíš trénink z jiného dne nebo spustíš „Volný trénink“ bez plánu. Vlastní cvik, který v seznamu není, si založíš přímo při výběru a později ho tam přejmenuješ nebo zvolíš „Odebrat z nabídky“. Starší trénink zopakuješ v Deníku: otevři ho a klepni na „Zopakovat“.',
      },
      {
        q: 'Odškrtávání nástupů',
        a: 'Klepni na kolečko vpravo u nástupu – odškrtne se a spustí se časovač pauzy. Když pokus nevyjde, klepni vedle na křížek: nástup se přeškrtne a do tonáže ani rekordů se nepočítá. Druhé klepnutí označení zruší. Klepnutím na „opakování × kg“ změníš váhu nebo počet opakování. Ikonou se dvěma fajfkami odškrtneš všechny nástupy cviku najednou. „Přidat nástup“ přidá další, „Odebrat nástup“ odebere ten poslední. Jiný odebereš klepnutím na jeho váhu a „Smazat“.',
      },
      {
        q: 'Časovač pauzy',
        a: 'Po odškrtnutí běží dole odpočet (délku nastavíš v Nastavení). Tlačítky −30 s / +30 s ho upravíš. Na konci celá obrazovka zčervená s nápisem „Do toho!“. Klepnutím ji zavřeš a dole najdeš další nástup, který jde odškrtnout přímo z lišty.',
      },
      {
        q: 'Rozcvička',
        a: 'Nahoře v tréninku: „Přidat rozcvičku“ vloží seznam k odškrtání (nepočítá se do nástupů ani tonáže). Vlastní rozcvičky si uložíš v Nástroje → Rozcvičky a ke dni plánu je přiřadíš v editoru plánu. Doplňkové cviky přidáš normálně přes „Přidat cvik“.',
      },
      {
        q: 'Návrh vah podle formy',
        a: 'Když máš v deníku regenerace nízkou připravenost, aplikace nabídne ubrat váhy o 5 %. Když ti cvik minule šel lehce (RPE 7 a méně), nabídne přidat 2 kg; když byl těžký, doporučí váhu držet. Je to jen návrh – použiješ ho klepnutím.',
      },
      {
        q: 'Dokončení tréninku',
        a: 'Hotovo → vyplň náročnost (RPE), pocit, tělesnou hmotnost a poznámku (nepovinné) → Dokončit trénink. Uloží se jen odškrtnuté nástupy a neúspěšné pokusy. Následuje shrnutí s úspěšností pokusů v procentech.',
      },
      {
        q: 'Sdílení',
        a: 'Po tréninku nebo v detailu tréninku klepni na „Sdílet“. Vznikne obrázek ve formátu Instagram story – úspěšnost pokusů, tonáž a délka. Když v tréninku padl osobní rekord, v jeho detailu jde sdílet i karta rekordu.',
      },
      {
        q: 'Rychlý zápis (i zpětně)',
        a: 'Deník → Zapsat: klepni na „Přidat cvik“, vyber cvik a nastav nástupy, opakování a kila. Když se u cviku měnila váha, použij „Přidat další kila“. Trénink jde i napsat nebo nadiktovat, každý cvik na nový řádek, třeba „Trh 3x2 70“ nebo „Nadhoz 3x1 85%“ (z maxima). Datum můžeš změnit na dřívější den.',
      },
    ],
  },
  {
    id: 'log',
    icon: 'book',
    title: 'Deník a pokrok',
    items: [
      {
        q: 'Deník',
        a: 'Tréninky → Deník: nahoře pás dnů s odtrénovanými dny. Klepni na den a pod pásem uvidíš jen jeho trénink se všemi cviky a nástupy. Klepnutí na součty pod dny ukáže stručný přehled všech tréninků v týdnu. Starší týdny jsou níž, klepnutím je otevřeš. Klepnutím na trénink otevřeš detail, kde jde trénink upravit, sdílet, zopakovat nebo smazat. Upravíš v něm nástupy i název, datum, délku, náročnost, pocit a tělesnou hmotnost.',
      },
      {
        q: 'Můj pokrok',
        a: 'Deník → Můj pokrok: trh a nadhoz ze závodů, z tréninku a maximum pro výpočet vah pohromadě, graf vývoje maxim (zapsaná maxima i nejtěžší váhy z tréninků), tonáž po týdnech a měsících a připravenost z deníku regenerace.',
      },
      {
        q: 'Deník regenerace',
        a: 'Na kartě „Deník regenerace“ zapíšeš spánek, energii, bolest svalů, náladu a případnou bolest nebo zranění. Aplikace z toho spočítá připravenost 0–100. Údaje o zdraví ukládáme jen s tvým souhlasem; s trenérem je sdílíš jen když to sám zapneš. Otevřený den smažeš tlačítkem „Smazat tento den“.',
      },
    ],
  },
  {
    id: 'tools',
    icon: 'construct',
    title: 'Nástroje',
    items: [
      {
        q: 'Moje maxima',
        a: 'Tréninky → Nástroje → Moje maxima. Z maxim se počítají váhy v procentech. Zapsat můžeš své maximálky, nebo kila, kterých chceš dosáhnout. Další cviky přidáš tlačítkem „Přidat cvik“.',
      },
      {
        q: 'Kalkulačka kotoučů',
        a: 'Zadej cílovou váhu a osu – aplikace ukáže, jaké kotouče dát na každou stranu, i s barvami podle IWF.',
      },
      {
        q: 'Sinclairovy body',
        a: 'Sinclairovy body podle aktuálních koeficientů (2025–2028) pro muže i ženy.',
      },
      {
        q: 'Export tréninků',
        a: 'Nastavení → Účet a moje data → Exportovat tréninky (PDF) – přehled tréninků do souboru, který jde poslat trenérovi nebo vytisknout.',
      },
    ],
  },
  {
    id: 'coach',
    icon: 'people',
    title: 'Trenér a svěřenci',
    items: [
      {
        q: 'Zapnutí trenérského režimu',
        a: 'Nastavení → Trenér → Jsem trenér. V Trénincích se objeví tlačítko Svěřenci. Pod tlačítkem Plány zůstávají tvoje vlastní plány. Trenérský režim je zdarma.',
      },
      {
        q: 'Pozvání svěřenců',
        a: 'Svěřenci → ikona přidání: pošli odkaz nebo ukaž QR kód. Svěřenec pozvánku potvrdí a sám rozhodne, jestli trenér uvidí i jeho tělesnou hmotnost a deník regenerace. Nezletilý svěřenec se může připojit jen k trenérovi ze stejného klubu.',
      },
      {
        q: 'Přehled svěřenců – záložka Dnes',
        a: 'Kdo dnes trénoval, kdo ještě trénink má, kdo vynechal plánovaný trénink, kdo hlásí bolest nebo má nízkou připravenost a kdo dlouho netrénoval. Klepnutím otevřeš deník svěřence.',
      },
      {
        q: 'Plány pro svěřence',
        a: 'Vytvoř plán (v procentech, kilech, RPE nebo bez zátěže) a klepni na „Poslat svěřencům“ – vyber jednotlivce nebo skupinu. Plán v kilech je dobré poslat každému zvlášť. Úpravy plánu se svěřencům promítnou. Plán jen pro jednoho založíš i z jeho stránky tlačítkem „Vytvořit nový plán“.',
      },
      {
        q: 'Skupiny, žebříček, komentáře',
        a: 'Skupiny (např. Junioři) vybíráš nad seznamem svěřenců, novou založíš tlačítkem „Skupina“. Usnadní posílání plánů. Žebříček řadí svěřence podle Sinclairu a maxim. K tréninkům svěřenců můžeš psát komentáře a prohlížet videa, která ti pošlou.',
      },
    ],
  },
  {
    id: 'social',
    icon: 'chatbubbles',
    title: 'Výzva, přátelé a zprávy',
    items: [
      {
        q: 'Výzva měsíce',
        a: 'Každý měsíc nové téma. Nahraj video (tlačítko nahrání), prohlížej videa ostatních a lajkuj. Video s nejvíc lajky na konci měsíce vyhrává titul Vzpěrač měsíce. Minulé vítěze najdeš v Pořadí. Nahrávej jen videa, ke kterým máš práva (i hudba). U svého videa přes ⋯ zvolíš „Upravit popisek“ nebo video smažeš.',
      },
      {
        q: 'Přátelé a zprávy',
        a: 'Profil → ikona vlevo nahoře. Přátelé i zprávy jsou v jednom seznamu, klepnutím na jméno si začneš psát. Vzpěrače najdeš podle jména v hledání nebo ikonou s plusem nahoře a žádost pošleš z jejich profilu. Zprávy od lidí, kteří nejsou tvoji přátelé, přijdou jako žádost. Svou zprávu smažeš tak, že na ní podržíš prst a zvolíš „Smazat zprávu“. Zmizí i druhému člověku. V chatu i na profilu přítele vidíš, před kolika minutami, hodinami nebo dny byl naposledy v aplikaci. Svou aktivitu skryješ v Nastavení → Soukromí → Zobrazovat moji aktivitu, pak ale nevidíš ani tu jejich.',
      },
      {
        q: 'Historie závodů',
        a: 'Profil → Historie závodů → Přidat závod. Zapíšeš trh, nadhoz, hmotnost na vážení, datum, pořadatele, místo a klub, dvojboj a Sinclair se spočítají samy. U ligy se kategorie nevyplňuje. Nejlepší výsledky roku skládají maxima ze všech závodů, slepené výsledky jsou nejlepší dvojboj z jednoho závodu. V záložce Kalendář vidíš svoje závody vyznačené v měsících a klepnutím na den závod otevřeš. Přepínač Rok ukáže všech 12 měsíců najednou. V záložce Vývoj je graf s čísly u každého závodu, křivky trhu, nadhozu, dvojboje, Sinclairu a hmotnosti si zaškrtneš pod ním a klepnutím do grafu vybereš závod. Dvěma prsty graf přiblížíš nebo oddálíš, u myši kolečkem s klávesou Ctrl (na Macu Cmd). Hmotnost uvidí trenér jen s tvým souhlasem. Pod výkony jsou tmavě žlutě Sinclairy a pod nimi hmotnost, kterou jsi navážil(a). Na profilu je ostatním ukážeš nebo skryješ přepínačem dole pod seznamem. U umístění 1.–3. vybereš medaili; v lize jen tam, kde se rozdávají (poslední kolo extraligy a finále ligy juniorů, žáků apod.). Závod vybereš z proběhlých závodů svazu (nejnovější nahoře) a datum, pořadatel a místo se vyplní samy, jiný závod napíšeš ručně. Osobní rekord ze závodu se sám ukáže na profilu, a když závod opravíš nebo smažeš, vrátí se předchozí hodnota. Historii si na tvém profilu můžou otevřít tvoji přátelé, ostatní ne. Tvoje poznámky nevidí nikdo z nich a hmotnost se Sinclairem jen tehdy, když je ukážeš.',
      },
      {
        q: 'Nahlášení a blokování',
        a: 'U profilu, zprávy nebo videa přes ⋯ → Nahlásit. Uživatele můžeš zablokovat; seznam blokovaných je v Nastavení → Soukromí. Při odstranění obsahu dostaneš oznámení s důvodem a můžeš do 6 měsíců požádat o přezkum. Všechna oznámení najdeš v Nastavení → Soukromí → Rozhodnutí správce.',
      },
    ],
  },
  {
    id: 'notify',
    icon: 'notifications',
    title: 'Upozornění',
    items: [
      {
        q: 'Co ti přijde a jak je zapnout',
        a: 'Nastavení → Upozornění: nový plán a komentáře od trenéra, nové zprávy, žádosti o přátelství a blížící se závody, u kterých máš v kalendáři zapnuté přesýpací hodiny. Potřebuješ k nim účet. Na iPhonu (iOS 16.4 a novější) si aplikaci nejdřív přidej na plochu: v Safari Sdílet → Přidat na plochu.',
      },
      {
        q: 'Připomínka tréninku a závody',
        nativeOnly: true,
        a: 'Nastavení → Upozornění: připomínka v den tréninku podle plánu (čas si zvolíš) a závody tvého klubu.',
      },
      {
        q: 'Widget na ploše',
        nativeOnly: true,
        a: 'Podrž prst na ploše telefonu → přidat widget → Zvedej. Ukazuje dnešní trénink z plánu, týdny v řadě a odtrénované dny týdne.',
      },
      {
        q: 'Hodinky',
        nativeOnly: true,
        a: 'Oznámení o konci pauzy se samo zobrazí na Apple Watch i Wear OS – přímo z hodinek odškrtneš nástup nebo přidáš 30 s.',
      },
      {
        q: 'Bez signálu',
        a: 'Tréninky si zapisuješ i bez internetu. Změny čekají v telefonu (ukáže se „Bez signálu – tréninky se ukládají do telefonu“) a odešlou se samy, jakmile se připojíš.',
      },
    ],
  },
  {
    id: 'privacy',
    icon: 'shield-checkmark',
    title: 'Účet a soukromí',
    items: [
      {
        q: 'Kdo vidí můj profil',
        a: 'Nastavení → Soukromí: viditelnost profilu ve vyhledávání. Hmotnost a Sinclair vidíš jen ty; ostatním je ukážeš v Profil → Upravit profil → Ukázat Sinclair a hmotnost ostatním. Na stejném místě skryješ věkovou a hmotnostní kategorii, vypni Ukázat kategorii ostatním. Tréninkové osobáky vidíš jen ty, dokud tam nezapneš Ukázat tréninkové osobáky ostatním. Profily nezletilých jsou skryté automaticky.',
      },
      {
        q: 'Změna hesla a e-mailu',
        a: 'Nastavení → Účet a moje data → Změnit heslo nebo Změnit e-mail. U e-mailu ti pošleme potvrzovací odkaz a do potvrzení platí původní adresa. Zapomenuté heslo obnovíš na přihlašovací obrazovce.',
      },
      {
        q: 'Moje data',
        a: 'Nastavení → Účet a moje data → Stáhnout všechna moje data. Účet a všechna data smažeš v Nastavení → Účet a moje data → Smazat účet, pro jistotu se zeptá na heslo.',
      },
      {
        q: 'Od kolika let je Zvedej',
        a: 'V Česku od 15 let, na Slovensku a jinde od 16 let. Mladší si účet nezaloží, ani když rodiče souhlasí.',
      },
    ],
  },
  {
    id: 'faq',
    icon: 'help-buoy',
    title: 'Časté otázky',
    items: [
      {
        q: 'Plán mi počítá divné váhy',
        a: 'Váhy v procentech se počítají z maxim v Nástroje → Moje maxima. Zkontroluj, že máš maximum zadané u správného cviku (např. přemístění se počítá z nadhozu). Bez maxim zvol plán pro začátečníky nebo plán podle RPE.',
      },
      {
        q: 'Neukládá se mi trénink',
        a: 'Uloží se jen odškrtnuté nástupy a neúspěšné pokusy. Bez signálu se trénink uloží v telefonu a odešle se později – neodinstalovávej aplikaci, dokud se neodešle.',
      },
      {
        q: 'Nechodí mi upozornění',
        a: 'Zkontroluj Nastavení → Upozornění a povolení upozornění v nastavení telefonu. Na iPhonu fungují jen v aplikaci přidané na plochu.',
      },
      {
        q: 'Našel jsem chybu / mám nápad',
        a: 'Napiš nám přes Nastavení → Provozovatel a kontakt. Když se aplikace pokazí, na chybové obrazovce je tlačítko pro odeslání hlášení.',
      },
    ],
  },
];
