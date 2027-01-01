import type { HelpSection } from './types';

export const HELP_SK: HelpSection[] = [
  {
    id: 'start',
    icon: 'rocket',
    title: 'Začíname',
    items: [
      {
        q: 'Potrebujem účet?',
        a: 'Áno. Stačí meno, dátum narodenia a e-mail. V aplikácii sú správy, videá a profily ostatných, preto dovnútra púšťame len ľudí, ktorí na to majú vek. S účtom tiež neprídeš o tréningy, keď zmeníš telefón.',
      },
      {
        q: 'Úvodný sprievodca',
        a: 'Pri prvom spustení sa ťa aplikácia opýta, či máš trénera. Ak nie, zostaví ti po pár otázkach tréning na mieru. Môžeš to preskočiť.',
      },
      {
        q: 'Prehliadka ovládania',
        a: 'Krátka prehliadka postupne zvýrazní hlavné časti aplikácie a vysvetlí ich. Spustíš ju kedykoľvek tu hore ťuknutím na „Prehliadka ovládania“.',
      },
      {
        q: 'Spodná lišta',
        a: 'ČSV = Zväz (preteky a novinky), činka = Tréningy, tlačidlo prehrať = Výzva mesiaca, ozubené koleso = Nastavenia, tvoja fotka = Profil. Klepnutie na ikonu časti, v ktorej už si, ťa vráti na jej začiatok. Na počítači je namiesto lišty panel vľavo, kde nájdeš aj Priateľov a správy.',
      },
      {
        q: 'Jazyk, jednotky, vzhľad',
        a: 'Nastavenia → Vzhľad a jazyk a Tréningy: čeština, slovenčina alebo angličtina, svetlý či tmavý vzhľad, kilogramy alebo libry, váha osi a dĺžka pauzy.',
      },
    ],
  },
  {
    id: 'csv',
    icon: 'newspaper',
    title: 'Zväz – preteky a novinky',
    items: [
      {
        q: 'Kalendár pretekov',
        a: 'Zväz → Preteky → Kalendár. Ukazuje nadchádzajúce a uplynulé preteky a výsledky Českého zväzu vzpierania. Farba pri pretekoch: červená = majstrovstvá Česka, modrá = liga, sivá = ostatné súťaže. Klepnutím na preteky otvoríš detail s prílohami (propozície, štartovky, výsledky). Pri pretekoch, na ktoré sa chystáš, klepni na presýpacie hodiny: vo Zväze nad pretekmi uvidíš, koľko dní zostáva, a príde ti upozornenie mesiac vopred, potom tri, dva a jeden týždeň vopred a deň vopred. Ďalším klepnutím označenie zrušíš.',
      },
      {
        q: 'Novinky',
        a: 'Zväz → Novinky. Preberá články z webu vzpirani.cz. Klepnutím otvoríš celý článok.',
      },
      {
        q: 'Hľadanie vzpieračov a klubov',
        a: 'Do poľa hore napíš meno alebo klub. Vo výsledkoch prepínaš medzi Vzpierači a Kluby. Profil klubu ukazuje adresu, kontakty a členov, ktorí majú aplikáciu.',
      },
      {
        q: 'Bez signálu',
        a: 'Keď sa dáta nenačítajú, ukáže sa posledná uložená verzia s upozornením. Stiahnutím zoznamu nadol obsah obnovíš.',
      },
    ],
  },
  {
    id: 'plans',
    icon: 'calendar',
    title: 'Tréningové plány',
    items: [
      {
        q: 'Vytvorenie plánu',
        a: 'Tréningy → Plány → Napísať si vlastný. Keď už nejaký plán máš, je to Nový plán → Vlastný plán. Sprievodca má 3 kroky: názov a dĺžka plánu, dni v týždni, cviky na každý deň.',
      },
      {
        q: 'Nástupy, opakovania a záťaž',
        a: 'Pri cviku nastavíš počet nástupov × opakovania a záťaž: percentá z maxima (20–150 %, aplikácia dopočíta kilá podľa tvojich maxím), presné kilá, RPE (náročnosť 1–10) alebo bez záťaže. Jeden cvik môže mať viac riadkov, napr. 3 × 2, 75 % a 2 × 1, 85 %.',
      },
      {
        q: 'Týždenná progresia',
        a: 'Pri pláne môžeš nastaviť, o koľko percent sa má každý týždeň pridávať (napr. +2,5 %). Váhy v percentách sa potom samy zvyšujú. Na karte plánu vidíš „Týždeň 2 z 6“. Po poslednom týždni sa už nepridáva a aplikácia ti ponúkne vybrať ďalší plán.',
      },
      {
        q: 'Aktivácia a zmeny',
        a: 'Aktívny je vždy len jeden plán. Ten sa ukazuje v Tréningy → Dnes. V pláne klepni na deň a uprav jeho cviky, zmeny sa ukladajú samy. Názov, začiatok, kópia, archív aj „Zmeniť od budúceho týždňa“ (stará verzia zostane v histórii) sú pod tromi bodkami. Plán v Archíve zmažeš košom vpravo, zapísané tréningy v denníku zostanú.',
      },
      {
        q: 'Tréning na mieru',
        a: 'Plány → Tréning na mieru: odpovieš na pár otázok (zameranie, skúsenosti, vek, váha, voľné dni, čas, či chceš kilá, RPE, alebo cviky bez váh, a poznámky, napríklad že nemáš stojany) a aplikácia ti zostaví plán aj s vysvetlením, prečo vyzerá práve takto. Začiatočník nepotrebuje poznať svoje maximá. Potom klepni na „Začať podľa plánu“ alebo „Najprv upraviť“. Na konci bloku ti aplikácia navrhne nové maximá a ďalší blok. V tréningu sa cvik dá vymeniť šípkami pri jeho názve.',
      },
      {
        q: 'Plán od trénera',
        a: 'Keď ti tréner pošle plán, objaví sa v Tréningy → Dnes s označením „Od trénera“ a dostaneš upozornenie. Úpravy od trénera sa ti premietnu automaticky. Starý plán od trénera zmažeš v Archíve. Tréner ti ho potom môže poslať znova.',
      },
    ],
  },
  {
    id: 'workout',
    icon: 'barbell',
    title: 'Tréning',
    items: [
      {
        q: 'Začať tréning',
        a: 'Tréningy → Dnes → Začať tréning. Cviky a váhy sa predvyplnia podľa plánu. Pod tromi bodkami upravíš cviky, odcvičíš tréning z iného dňa alebo spustíš „Voľný tréning“ bez plánu. Vlastný cvik, ktorý v zozname nie je, si založíš priamo pri výbere a neskôr ho tam premenuješ alebo zvolíš „Odobrať z ponuky“. Starší tréning zopakuješ v Denníku: otvor ho a klepni na „Zopakovať“.',
      },
      {
        q: 'Odškrtávanie nástupov',
        a: 'Klepni na krúžok vpravo pri nástupe. Odškrtne sa a spustí sa časovač pauzy. Keď pokus nevyjde, klepni vedľa na krížik: nástup sa prečiarkne a do tonáže ani rekordov sa nepočíta. Druhé klepnutie označenie zruší. Klepnutím na „opakovania × kg“ zmeníš váhu alebo počet opakovaní. Ikonou s dvoma fajkami odškrtneš všetky nástupy cviku naraz. „Pridať nástup“ pridá ďalší, „Odobrať nástup“ odoberie ten posledný. Iný odoberieš klepnutím na jeho váhu a „Zmazať“.',
      },
      {
        q: 'Časovač pauzy',
        a: 'Po odškrtnutí beží dole odpočet (dĺžku nastavíš v Nastaveniach). Tlačidlami −30 s / +30 s ho upravíš. Na konci celá obrazovka sčervená s nápisom „Do toho!“. Klepnutím ju zavrieš a dole nájdeš ďalší nástup, ktorý sa dá odškrtnúť priamo z lišty.',
      },
      {
        q: 'Rozcvička',
        a: 'Hore v tréningu: „Pridať rozcvičku“ vloží zoznam na odškrtanie (nepočíta sa do nástupov ani tonáže). Vlastné rozcvičky si uložíš v Nástroje → Rozcvičky a ku dňu plánu ich priradíš v editore plánu. Doplnkové cviky pridáš normálne cez „Pridať cvik“.',
      },
      {
        q: 'Návrh váh podľa formy',
        a: 'Keď máš v denníku regenerácie nízku pripravenosť, aplikácia ponúkne ubrať váhy o 5 %. Keď ti cvik minule išiel ľahko (RPE 7 a menej), ponúkne pridať 2 kg. Keď bol ťažký, odporučí váhu držať. Je to len návrh, použiješ ho klepnutím.',
      },
      {
        q: 'Dokončenie tréningu',
        a: 'Hotovo → vyplň náročnosť (RPE), pocit, telesnú hmotnosť a poznámku (nepovinné) → Dokončiť tréning. Uložia sa len odškrtnuté nástupy a neúspešné pokusy. Nasleduje zhrnutie s úspešnosťou pokusov v percentách.',
      },
      {
        q: 'Zdieľanie',
        a: 'Po tréningu alebo v detaile tréningu klepni na „Zdieľať“. Vznikne obrázok vo formáte Instagram story: úspešnosť pokusov, tonáž a dĺžka. Keď v tréningu padol osobný rekord, v jeho detaile sa dá zdieľať aj karta rekordu.',
      },
      {
        q: 'Rýchly zápis (aj spätne)',
        a: 'Denník → Zapísať: ťukni na „Pridať cvik“, vyber cvik a nastav nástupy, opakovania a kilá. Keď sa pri cviku menila váha, použi „Pridať ďalšie kilá“. Tréning sa dá aj napísať alebo nadiktovať, každý cvik na nový riadok, napríklad „Trh 3x2 70“ alebo „Nadhod 3x1 85%“ (z maxima). Dátum môžeš zmeniť na skorší deň.',
      },
    ],
  },
  {
    id: 'log',
    icon: 'book',
    title: 'Denník a pokrok',
    items: [
      {
        q: 'Denník',
        a: 'Tréningy → Denník: hore pás dní s odtrénovanými dňami. Klepni na deň a pod pásom uvidíš len jeho tréning so všetkými cvikmi a nástupmi. Klepnutie na súčty pod dňami ukáže stručný prehľad všetkých tréningov v týždni. Staršie týždne sú nižšie, klepnutím ich otvoríš. Klepnutím na tréning otvoríš detail, kde sa dá tréning upraviť, zdieľať, zopakovať alebo zmazať. Upravíš v ňom nástupy aj názov, dátum, dĺžku, náročnosť, pocit a telesnú hmotnosť.',
      },
      {
        q: 'Môj pokrok',
        a: 'Denník → Môj pokrok: trh a nadhod z pretekov, z tréningu a maximum na výpočet váh pokope, graf vývoja maxím (zapísané maximá aj najťažšie váhy z tréningov), tonáž po týždňoch a mesiacoch a pripravenosť z denníka regenerácie.',
      },
      {
        q: 'Denník regenerácie',
        a: 'Na karte „Denník regenerácie“ zapíšeš spánok, energiu, bolesť svalov, náladu a prípadnú bolesť alebo zranenie. Aplikácia z toho vypočíta pripravenosť 0–100. Údaje o zdraví ukladáme len s tvojím súhlasom a s trénerom ich zdieľaš len vtedy, keď to sám zapneš. Otvorený deň zmažeš tlačidlom „Zmazať tento deň“.',
      },
    ],
  },
  {
    id: 'tools',
    icon: 'construct',
    title: 'Nástroje',
    items: [
      {
        q: 'Moje maximá',
        a: 'Tréningy → Nástroje → Moje maximá. Z maxím sa počítajú váhy v percentách. Zapísať môžeš svoje maximálky, alebo kilá, ktoré chceš dosiahnuť. Ďalšie cviky pridáš tlačidlom „Pridať cvik“.',
      },
      {
        q: 'Kalkulačka kotúčov',
        a: 'Zadaj cieľovú váhu a os. Aplikácia ukáže, aké kotúče dať na každú stranu, aj s farbami podľa IWF.',
      },
      {
        q: 'Sinclairove body',
        a: 'Sinclairove body podľa aktuálnych koeficientov (2025–2028) pre mužov aj ženy.',
      },
      {
        q: 'Export tréningov',
        a: 'Nastavenia → Účet a moje dáta → Exportovať tréningy (PDF): prehľad tréningov do súboru, ktorý sa dá poslať trénerovi alebo vytlačiť.',
      },
    ],
  },
  {
    id: 'coach',
    icon: 'people',
    title: 'Tréner a zverenci',
    items: [
      {
        q: 'Zapnutie trénerského režimu',
        a: 'Nastavenia → Tréner → Som tréner. V Tréningoch sa objaví tlačidlo Zverenci. Pod tlačidlom Plány zostávajú tvoje vlastné plány. Trénerský režim je zadarmo.',
      },
      {
        q: 'Pozvanie zverencov',
        a: 'Zverenci → ikona pridania: pošli odkaz alebo ukáž QR kód. Zverenec pozvánku potvrdí a sám rozhodne, či tréner uvidí aj jeho telesnú hmotnosť a denník regenerácie. Neplnoletý zverenec sa môže pripojiť len k trénerovi z rovnakého klubu.',
      },
      {
        q: 'Prehľad zverencov – záložka Dnes',
        a: 'Kto dnes trénoval, kto ešte tréning má, kto vynechal plánovaný tréning, kto hlási bolesť alebo má nízku pripravenosť a kto dlho netrénoval. Klepnutím otvoríš denník zverenca.',
      },
      {
        q: 'Plány pre zverencov',
        a: 'Vytvor plán (v percentách, kilách, RPE alebo bez záťaže) a klepni na „Poslať zverencom“. Vyber jednotlivca alebo skupinu. Plán v kilách je dobré poslať každému zvlášť. Úpravy plánu sa zverencom premietnu. Plán len pre jedného založíš aj z jeho stránky tlačidlom „Vytvoriť nový plán“.',
      },
      {
        q: 'Skupiny, rebríček, komentáre',
        a: 'Skupiny (napr. Juniori) vyberáš nad zoznamom zverencov, novú založíš tlačidlom „Skupina“. Uľahčia posielanie plánov. Rebríček zoraďuje zverencov podľa Sinclairu a maxím. K tréningom zverencov môžeš písať komentáre a prezerať videá, ktoré ti pošlú.',
      },
    ],
  },
  {
    id: 'social',
    icon: 'chatbubbles',
    title: 'Výzva, priatelia a správy',
    items: [
      {
        q: 'Výzva mesiaca',
        a: 'Každý mesiac nová téma. Nahraj video (tlačidlo nahrania), prezeraj videá ostatných a lajkuj. Video s najviac lajkmi na konci mesiaca vyhráva titul Vzpierač mesiaca. Minulých víťazov nájdeš v Poradí. Nahrávaj len videá, na ktoré máš práva (aj hudba). Pri svojom videu cez ⋯ zvolíš „Upraviť popis“ alebo video zmažeš.',
      },
      {
        q: 'Priatelia a správy',
        a: 'Profil → ikona vľavo hore. Priatelia aj správy sú v jednom zozname, ťuknutím na meno si začneš písať. Vzpieračov nájdeš podľa mena vo vyhľadávaní alebo ikonou s plusom hore a žiadosť pošleš z ich profilu. Správy od ľudí, ktorí nie sú tvoji priatelia, prídu ako žiadosť. Svoju správu zmažeš tak, že na nej podržíš prst a zvolíš „Zmazať správu“. Zmizne aj druhému človeku. V chate aj na profile priateľa vidíš, pred koľkými minútami, hodinami alebo dňami bol naposledy v aplikácii. Svoju aktivitu skryješ v Nastavenia → Súkromie → Zobrazovať moju aktivitu, potom ale nevidíš ani tú ich.',
      },
      {
        q: 'História pretekov',
        a: 'Profil → História pretekov → Pridať preteky. Zapíšeš trh, nadhod, hmotnosť na vážení, dátum, usporiadateľa, miesto a klub, dvojboj a Sinclair sa vypočítajú samy. Pri lige sa kategória nevypĺňa. Najlepšie výsledky roka skladajú maximá zo všetkých pretekov, zlepené výsledky sú najlepší dvojboj z jedných pretekov. V záložke Kalendár vidíš svoje preteky vyznačené v mesiacoch a ťuknutím na deň preteky otvoríš. Prepínač Rok ukáže všetkých 12 mesiacov naraz. V záložke Vývoj je graf s číslami pri každých pretekoch, krivky trhu, nadhodu, dvojboja, Sinclairu a hmotnosti si zaškrtneš pod ním a klepnutím do grafu vyberieš preteky. Dvoma prstami graf priblížiš alebo oddiališ, pri myši kolieskom s klávesom Ctrl (na Macu Cmd). Hmotnosť uvidí tréner len s tvojím súhlasom. Pod výkonmi sú tmavožlto Sinclairy a pod nimi hmotnosť, ktorú si navážil(a). Na profile ich ostatným ukážeš alebo skryješ prepínačom dole pod zoznamom. Pri umiestnení 1.–3. vyberieš medailu, v lige len tam, kde sa rozdávajú (posledné kolo extraligy a finále ligy juniorov, žiakov a pod.). Preteky vyberieš z uplynulých pretekov zväzu (najnovšie hore) a dátum, usporiadateľ a miesto sa vyplnia samy, iné preteky napíšeš ručne. Osobný rekord z pretekov sa sám ukáže na profile, a keď preteky opravíš alebo zmažeš, vráti sa predchádzajúca hodnota. Históriu si na tvojom profile môžu otvoriť tvoji priatelia, ostatní nie. Tvoje poznámky nevidí nikto z nich a hmotnosť so Sinclairom len vtedy, keď ich ukážeš.',
      },
      {
        q: 'Nahlásenie a blokovanie',
        a: 'Pri profile, správe alebo videu cez ⋯ → Nahlásiť. Používateľa môžeš zablokovať, zoznam blokovaných je v Nastavenia → Súkromie. Pri odstránení obsahu dostaneš oznámenie s dôvodom a môžeš do 6 mesiacov požiadať o preskúmanie. Všetky oznámenia nájdeš v Nastavenia → Súkromie → Rozhodnutia správcu.',
      },
    ],
  },
  {
    id: 'notify',
    icon: 'notifications',
    title: 'Upozornenia',
    items: [
      {
        q: 'Čo ti príde a ako to zapnúť',
        a: 'Nastavenia → Upozornenia: nový plán a komentáre od trénera, nové správy, žiadosti o priateľstvo a blížiace sa preteky, pri ktorých máš v kalendári zapnuté presýpacie hodiny. Potrebuješ na ne účet. Na iPhone (iOS 16.4 a novší) si aplikáciu najprv pridaj na plochu: v Safari Zdieľať → Pridať na plochu.',
      },
      {
        q: 'Pripomienka tréningu a preteky',
        nativeOnly: true,
        a: 'Nastavenia → Upozornenia: pripomienka v deň tréningu podľa plánu (čas si zvolíš) a preteky tvojho klubu.',
      },
      {
        q: 'Widget na ploche',
        nativeOnly: true,
        a: 'Podrž prst na ploche telefónu → pridať widget → Zvedej. Ukazuje dnešný tréning z plánu, týždne v rade a odtrénované dni týždňa.',
      },
      {
        q: 'Hodinky',
        nativeOnly: true,
        a: 'Oznámenie o konci pauzy sa samo zobrazí na Apple Watch aj Wear OS. Priamo z hodiniek odškrtneš nástup alebo pridáš 30 s.',
      },
      {
        q: 'Bez signálu',
        a: 'Tréningy si zapisuješ aj bez internetu. Zmeny čakajú v telefóne (ukáže sa „Bez signálu – tréningy sa ukladajú do telefónu“) a odošlú sa samy, hneď ako sa pripojíš.',
      },
    ],
  },
  {
    id: 'privacy',
    icon: 'shield-checkmark',
    title: 'Účet a súkromie',
    items: [
      {
        q: 'Kto vidí môj profil',
        a: 'Nastavenia → Súkromie: viditeľnosť profilu vo vyhľadávaní. Hmotnosť a Sinclair vidíš len ty. Ostatným ich ukážeš v Profil → Upraviť profil → Ukázať Sinclair a hmotnosť ostatným. Na rovnakom mieste skryješ vekovú a hmotnostnú kategóriu, vypni Ukázať kategóriu ostatným. Tréningové osobáky vidíš len ty, kým tam nezapneš Ukázať tréningové osobáky ostatným. Profily neplnoletých sú skryté automaticky.',
      },
      {
        q: 'Zmena hesla a e-mailu',
        a: 'Nastavenia → Účet a moje dáta → Zmeniť heslo alebo Zmeniť e-mail. Pri e-maile ti pošleme potvrdzovací odkaz a do potvrdenia platí pôvodná adresa. Zabudnuté heslo obnovíš na prihlasovacej obrazovke.',
      },
      {
        q: 'Moje dáta',
        a: 'Nastavenia → Účet a moje dáta → Stiahnuť všetky moje dáta. Účet a všetky dáta zmažeš v Nastavenia → Účet a moje dáta → Zmazať účet, pre istotu sa opýta na heslo.',
      },
      {
        q: 'Od koľkých rokov je Zvedej',
        a: 'V Česku od 15 rokov, na Slovensku a inde od 16 rokov. Mladší si účet nezaloží, ani keď rodičia súhlasia.',
      },
    ],
  },
  {
    id: 'faq',
    icon: 'help-buoy',
    title: 'Časté otázky',
    items: [
      {
        q: 'Plán mi počíta čudné váhy',
        a: 'Váhy v percentách sa počítajú z maxím v Nástroje → Moje maximá. Skontroluj, že máš maximum zadané pri správnom cviku (napr. premiestnenie sa počíta z nadhodu). Bez maxím zvoľ plán pre začiatočníkov alebo plán podľa RPE.',
      },
      {
        q: 'Neukladá sa mi tréning',
        a: 'Uložia sa len odškrtnuté nástupy a neúspešné pokusy. Bez signálu sa tréning uloží v telefóne a odošle sa neskôr. Neodinštaluj aplikáciu, kým sa neodošle.',
      },
      {
        q: 'Nechodia mi upozornenia',
        a: 'Skontroluj Nastavenia → Upozornenia a povolenie upozornení v nastaveniach telefónu. Na iPhone fungujú len v aplikácii pridanej na plochu.',
      },
      {
        q: 'Našiel som chybu / mám nápad',
        a: 'Napíš nám cez Nastavenia → Prevádzkovateľ a kontakt. Keď sa aplikácia pokazí, na chybovej obrazovke je tlačidlo na odoslanie hlásenia.',
      },
    ],
  },
];
