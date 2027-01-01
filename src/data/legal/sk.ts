import type { LegalDoc, LegalSection, LegalVars } from './types';

export const sk = ({ op, email, reportUrl }: LegalVars): Record<LegalDoc, LegalSection[]> => ({
  privacy: [
    {
      h: 'V skratke',
      p: [
        'Ukladáme len to, čo aplikácia potrebuje: tvoj účet, profil, tréningy, správy a videá, ktoré nahráš. Nemáme reklamu ani analytiku a tvoje údaje nepredávame.',
        'Svoje dáta si kedykoľvek stiahneš a účet zmažeš priamo v Nastaveniach. Denník regenerácie (spánok, bolesť, nálada) používame len s tvojím výslovným súhlasom.',
      ],
    },
    {
      h: '1. Kto za tvoje údaje zodpovedá',
      p: [
        `Prevádzkovateľom osobných údajov je ${op} (ďalej „my“). S otázkou alebo žiadosťou napíš na ${email}.`,
        'Zvedej nie je oficiálna aplikácia Českého svazu vzpírání.',
      ],
    },
    {
      h: '2. Aké údaje ukladáme',
      p: [
        'Účet: e-mail, heslo (len v zašifrovanej podobe, nevieme ho prečítať), meno, priezvisko, dátum narodenia, krajina kvôli vekovej hranici a čas súhlasu s podmienkami. Bez nich sa účet založiť nedá.',
        'Profil, ktorý vyplníš dobrovoľne: fotka, motto, klub, pohlavie, ročník, veková a hmotnostná kategória, osobáky, telesná hmotnosť a nastavenie viditeľnosti.',
        'Tréningy: plány, zapísané nástupy, maximá, poznámky, hodnotenie tréningu, história pretekov a preteky, na ktoré ideš.',
        'Denník regenerácie, len keď ho zapneš: spánok, energia, únava svalov, nálada, bolesť alebo zranenie. To sú údaje o zdraví. Zdravotné údaje prosím nepíš do poznámok k tréningu, tie takú ochranu nemajú.',
        'Výzva a videá: nahrané videá a ich náhľady, popisky, lajky a nahlásenia.',
        'Komunikácia: priateľstvá, spojenie s trénerom, správy, blokovanie a nahlásenia. Správy nečítame. Výnimkou je správa, ktorú niekto nahlási: tú uvidí správca, ktorý nahlásenie rieši.',
        'Technické údaje: identifikátor zariadenia pre upozornenia, čas poslednej aktivity, jazyk. Servery našich dodávateľov si kvôli bezpečnosti krátko zaznamenajú IP adresu a typ prehliadača.',
        'Hlásenie chyby, len keď naň po páde aplikácie klepneš: technický popis chyby, obrazovka a verzia aplikácie, pri hlásení neukladáme, kto ho poslal. Prevádzkovateľ vidí aj súčty (koľko ľudí aplikáciu používa), nie kto to je.',
      ],
    },
    {
      h: '3. Prečo údaje používame',
      p: [
        'Aby aplikácia fungovala podľa podmienok používania (čl. 6 ods. 1 písm. b GDPR): účet, profil, tréningy, výzva, priatelia, tréner, správy a upozornenia, ktoré si zapneš.',
        'Kvôli bezpečnosti (oprávnený záujem, čl. 6 ods. 1 písm. f GDPR): ochrana proti robotom a zneužitiu, obmedzenie počtu pokusov, riešenie nahlásení a obrana právnych nárokov. Proti tomuto použitiu môžeš podať námietku.',
        'Pretože nám to ukladá zákon (čl. 6 ods. 1 písm. c GDPR): vybavenie oznámení o nezákonnom obsahu, žiadostí úradov a tvojich žiadostí podľa GDPR.',
        'Denník regenerácie len s výslovným súhlasom (čl. 9 ods. 2 písm. a GDPR): vypočíta pripravenosť na tréning. Tréner ho uvidí, len keď to zvlášť povolíš. Súhlas odvoláš v denníku, záznamy sa tým zmažú.',
        'O tebe nerozhoduje počítač sám. Jediný automatický krok je dočasné skrytie videa po piatich nahláseniach rôznych ľudí, potom ho posúdi človek.',
      ],
    },
    {
      h: '4. Vek',
      p: [
        'Aplikácia je v Česku od 15 rokov (§ 7 zákona č. 110/2019 Sb.) a na Slovensku aj inde od 16 rokov (čl. 8 GDPR). Kontrolujeme to podľa krajiny a dátumu narodenia, ktoré zadáš pri registrácii. Mladší si účet nezaloží, ani keď rodičia súhlasia.',
        'Do 18 rokov je tvoj profil na začiatku skrytý a písať ti môžu len priatelia a tvoj tréner. Pripojiť sa môžeš len k trénerovi zo svojho klubu.',
        'Keď zistíme, že účet patrí niekomu mladšiemu, obmedzíme ho alebo zmažeme.',
      ],
    },
    {
      h: '5. Kto tvoje údaje uvidí',
      p: [
        'Ostatní prihlásení: meno, fotku, klub, kategóriu a osobáky, keď máš verejný profil, a videá, ktoré dáš do výzvy. Tréningové osobáky uvidia len vtedy, keď to povolíš. Bez účtu nie sú v aplikácii vidieť žiadni ľudia ani videá.',
        'Skrytý profil uvidia len priatelia, ľudia, ktorým pošleš žiadosť o priateľstvo, tvoj tréner alebo zverenci, ľudia, s ktorými si píšeš, a správca.',
        'Priatelia uvidia aj históriu pretekov. Telesnú hmotnosť a Sinclair uvidia len vtedy, keď to povolíš.',
        'Tréner, ku ktorému sa pripojíš: denník tréningov, maximá, plány, výsledky pretekov a tréningové videá. Hmotnosť a regeneráciu len so zvláštnym súhlasom. Spojenie zrušíš v Nastavenia → Moji tréneri.',
        'Dodávatelia, ktorí pre nás údaje spracúvajú: Supabase (databáza, prihlásenie, fotky; servery v Írsku), Cloudflare (webová verzia, videá, šifrované zálohy databázy a ochrana proti robotom), GitHub (zostavenie webovej verzie, jej stará adresa a spúšťanie záloh), Resend (e-maily s potvrdením účtu a obnovou hesla) a Expo (doručenie upozornení v mobilnej aplikácii). Údaje smú použiť len podľa našich pokynov a na základe zmluvy o spracúvaní.',
        'Keď pri registrácii, obnove alebo zmene odošleš nové heslo, zariadenie overí, či sa objavilo v známych únikoch. Službe Have I Been Pwned pošle prvých päť znakov odtlačku hesla. Služba pri spojení vidí IP adresu. Nedostane tvoje heslo, celý odtlačok ani e-mail. Porovnanie prebehne v zariadení.',
        'Upozornenie na správu obsahuje meno odosielateľa a začiatok správy a prechádza cez Apple, Google alebo výrobcu prehliadača. Upozornenia na správy vypneš v Nastaveniach.',
        'Úradom údaje odovzdáme, len keď nám to ukladá zákon.',
      ],
    },
    {
      h: '6. Prenos mimo Európskej únie',
      p: [
        'Databáza a fotky sú v Írsku. Niektorí dodávatelia sídlia mimo EÚ (USA, Singapur) a môžu odtiaľ zabezpečovať podporu alebo doručenie. Údaje potom chránia štandardné zmluvné doložky, prípadne rozhodnutie Európskej komisie o primeranej ochrane (rámec EÚ a USA pre ochranu osobných údajov), ak je dodávateľ certifikovaný. Kópiu záruk ti na požiadanie pošleme.',
      ],
    },
    {
      h: '7. Ako dlho údaje máme',
      p: [
        'Účet a jeho obsah: kým účet nezmažeš. Po zmazaní zmizne z databázy hneď, súbory s fotkami a videami zvyčajne do hodiny a najneskôr do 30 dní. V šifrovaných zálohách databázy zostane najdlhšie 30 dní, potom sa záloha zmaže.',
        'Tréningy z čias, keď sa Zvedej dalo používať bez registrácie: ak si k nim nezaložíš účet, po 90 dňoch bez zápisu sa zmažú samy.',
        'Vybavené nahlásenia, oznámenia o zásahu a odvolania: 1 rok. Dlhšie len kvôli prebiehajúcemu sporu alebo úradu.',
        'Identifikátor zariadenia pre upozornenia: do odhlásenia, najdlhšie 180 dní bez použitia.',
        'Hlásenie chyby: 30 dní. Záznam na obmedzenie počtu pokusov (ktorý účet, aká akcia a kedy): najdlhšie 3 dni.',
      ],
    },
    {
      h: '8. Tvoje práva',
      p: [
        'Môžeš chcieť prístup k údajom, ich opravu, vymazanie, obmedzenie a prenos, podať námietku a kedykoľvek odvolať súhlas. Odvolanie neruší to, čo prebehlo predtým.',
        'Najrýchlejšie to ide v aplikácii: Nastavenia → Stiahnuť všetky moje dáta a Nastavenia → Zmazať účet. Na e-mail odpovieme najneskôr do mesiaca.',
        'Sťažnosť môžeš podať na Úrade na ochranu osobných údajov, dataprotection.gov.sk, v Česku na Úřadu pro ochranu osobních údajů, uoou.gov.cz.',
      ],
    },
    {
      h: '9. Čo ukladáme v zariadení',
      p: [
        'Len to, bez čoho aplikácia nefunguje: prihlásenie, nastavenia, rozpracovaný tréning, dáta pre prácu bez signálu a súbory webovej verzie. Na toto úložisko zákon súhlas nevyžaduje. Reklamné ani sledovacie cookies nepoužívame.',
        'Pri prihlásení a pri formulári na nahlásenie obsahu overuje Cloudflare Turnstile, že nie si robot. Vyhodnotí na to technické údaje prehliadača a IP adresu.',
        'Odhlásením sa tvoje dáta z tohto zariadenia zmažú, na serveri zostanú.',
      ],
    },
    {
      h: '10. E-maily a zmeny',
      p: [
        'Posielame len nutné e-maily: potvrdenie registrácie, obnovu hesla, zmenu e-mailu a vybavenie nahlásenia. Reklamu neposielame.',
        'Keď tento text podstatne zmeníme, dáme ti vedieť v aplikácii skôr, ako zmena začne platiť.',
      ],
    },
  ],
  terms: [
    {
      h: '1. O čo ide',
      p: [
        `Aplikáciu Zvedej prevádzkuje ${op}. Registráciou s nami uzatváraš zmluvu o jej používaní podľa týchto podmienok. Aplikácia je zadarmo a nič v nej neplatíš.`,
        'Je pre vzpieračov a trénerov, v Česku od 15 rokov, na Slovensku a inde od 16 rokov. Kto je mladší, nesmie si účet založiť ani aplikáciu používať.',
        'Zvedej nie je oficiálna aplikácia Českého svazu vzpírání. Preteky a novinky preberáme z verejných kanálov webu vzpirani.cz s odkazom na zdroj.',
      ],
    },
    {
      h: '2. Účet',
      p: [
        'Uvádzaj pravdivé údaje, hlavne dátum narodenia. Účet je len tvoj, heslo nikomu nedávaj.',
        'Účet zmažeš kedykoľvek v Nastavenia → Zmazať účet. Tým zmluva končí.',
      ],
    },
    {
      h: '3. Tvoj obsah',
      p: [
        'Za videá, popisky, profil a správy zodpovedáš ty. Nahrávaj len to, na čo máš práva: pozor na hudbu a na ľudí, ktorých je vo videu poznať a nesúhlasili s tým.',
        'Obsah zostáva tvoj. Dávaš nám len bezplatné nevýhradné povolenie uložiť ho, technicky upraviť (napríklad zmenšiť) a ukazovať v aplikácii ľuďom, ktorým ho sprístupníš. Povolenie končí zmazaním obsahu alebo účtu. Do reklamy ani mimo aplikácie ho bez tvojho ďalšieho súhlasu nepoužijeme.',
        'Platia Pravidlá komunity a výzvy, nájdeš ich v Nastaveniach.',
      ],
    },
    {
      h: '4. Nahlásenie, zásahy a odvolanie',
      p: [
        'Video, správu alebo používateľa nahlásiš priamo v aplikácii a kohokoľvek môžeš zablokovať. Nahlásenia číta človek.',
        'Obsah, ktorý porušuje pravidlá alebo zákon, môžeme skryť alebo zmazať, pri závažnom alebo opakovanom porušení aj zablokovať účet. Video, ktoré nahlási päť rôznych ľudí, sa automaticky skryje, kým ho posúdime.',
        'O zásahu ti dáme vedieť v aplikácii aj s dôvodom. Do 6 mesiacov môžeš v aplikácii požiadať o preskúmanie, rozhodne o ňom človek. Stále sa môžeš obrátiť aj na súd.',
        `Nezákonný obsah môže nahlásiť ktokoľvek aj bez účtu: ${reportUrl}, v aplikácii Nastavenia → Nahlásiť nezákonný obsah, alebo e-mailom. Prijatie potvrdíme a napíšeme, ako sme rozhodli.`,
        `Kontaktné miesto pre používateľov aj úrady podľa nariadenia o digitálnych službách: ${email}.`,
      ],
    },
    {
      h: '5. Čo vidíš ako prvé',
      p: [
        'Videá vo výzve idú náhodne, podľa dátumu alebo podľa lajkov, poradie si vyberáš sám. Žiadne video sa nedá uprednostniť za peniaze.',
      ],
    },
    {
      h: '6. Zdravie a bezpečnosť',
      p: [
        'Plány, percentá a pripravenosť sú len pomôcka. Nenahrádzajú trénera ani lekára. S bolesťou, po zranení alebo so zdravotnými ťažkosťami sa najprv poraď s lekárom.',
        'Lajky vo výzve nie sú dôvod dvíhať viac, ako bezpečne zvládneš.',
      ],
    },
    {
      h: '7. Zodpovednosť a dostupnosť',
      p: [
        'Snažíme sa, aby aplikácia bežala spoľahlivo, ale výpadky sľúbiť nemôžeme. Dôležité dáta si občas stiahni v Nastaveniach.',
        'Nezodpovedáme za obsah ostatných používateľov a za správnosť údajov prevzatých z webu zväzu. Tvoje zákonné práva spotrebiteľa a naša zodpovednosť za úmyselnú škodu, hrubú nedbanlivosť a škodu na zdraví tým nie sú dotknuté.',
        'Podmienky môžeme zmeniť, keď sa zmení aplikácia alebo zákon. Dáme ti vedieť v aplikácii vopred. Keď nebudeš súhlasiť, môžeš účet zmazať a dáta si stiahnuť.',
      ],
    },
    {
      h: '8. Záver',
      p: [
        'Platí české právo. Ako spotrebiteľovi ti zostáva aj ochrana podľa práva krajiny, kde bývaš. Spor môžeš riešiť v Slovenskej obchodnej inšpekcii, soi.sk, v Česku v České obchodní inspekci, coi.gov.cz.',
      ],
    },
  ],
  rules: [
    {
      h: 'Ako sa k sebe správame',
      p: [
        'Fandíme si. Kritika techniky je v poriadku, urážky, šikana, vyhrážky a nenávisť nie.',
        'Zakázané je všetko sexuálne alebo násilné, obsah ohrozujúci deti, spam a reklama, podvody, vydávanie sa za niekoho iného, zverejňovanie cudzích súkromných údajov a propagácia dopingu.',
        'Video s niekým iným, hlavne s dieťaťom, nahraj len so súhlasom, pri dieťati so súhlasom rodiča.',
      ],
    },
    {
      h: 'Výzva Vzpierač mesiaca',
      p: [
        'Každý mesiac 1. dňa zverejníme tému. Každý môže nahrať jedno video, najdlhšie 60 sekúnd, a musíš v ňom byť ty a tvoj vlastný pokus.',
        'Ostatní dávajú lajky, vlastnému videu sa lajk dať nedá. Vyhráva video s najviac lajkami na konci mesiaca podľa pražského času. Pri zhode vyhráva skôr nahrané video.',
        'Víťaz získa miesto v Sieni víťazov. Nakupovanie lajkov, falošné účty alebo cudzie video znamenajú vyradenie. Keď sa to ukáže neskôr, víťaza prepočítame.',
      ],
    },
    {
      h: 'Bezpečnosť je viac ako výhra',
      p: [
        'Dvíhaj len váhy, ktoré bezpečne zvládaš, na vhodnom mieste a s voľným priestorom okolo činky. Ťažké pokusy skúšaj s trénerom alebo s niekým skúseným.',
        'Video s pokusom, ktorý zjavne ohrozuje teba alebo ostatných, skryjeme, aj keď má veľa lajkov.',
      ],
    },
    {
      h: 'Keď niečo nie je v poriadku',
      p: [
        'Podrž správu, alebo otvor ponuku pri videu či profile a vyber Nahlásiť. Človeka môžeš zároveň zablokovať, nedozvie sa to.',
        'Keď je niekto v bezprostrednom ohrození, volaj 112. Deťom a dospievajúcim pomáha Linka detskej istoty na čísle 116 111.',
      ],
    },
  ],
  deletion: [
    {
      h: 'Zmazanie v aplikácii alebo na webe',
      p: [
        'Prihlás sa, otvor Nastavenia → Zmazať účet a potvrď to heslom. Funguje to v telefóne aj vo webovej verzii aplikácie Zvedej, nič inštalovať nemusíš.',
        'Dáta si môžeš predtým stiahnuť: Nastavenia → Stiahnuť všetky moje dáta. Zmazanie sa nedá vrátiť.',
      ],
    },
    {
      h: 'Keď sa nemôžeš prihlásiť',
      p: [
        `Napíš na ${email} z adresy, ktorú máš pri účte, a do predmetu daj „Zmazanie účtu“. Overíme, že si to ty, a účet zmažeme najneskôr do mesiaca. Rovnako môžeš požiadať len o zmazanie časti dát.`,
      ],
    },
    {
      h: 'Čo sa zmaže a čo zostane',
      p: [
        'Zmaže sa účet, profil, tréningy, regenerácia, preteky, videá, fotky, lajky, správy, priateľstvá a upozornenia. Databáza hneď, súbory najneskôr do 30 dní.',
        'Až 1 rok zostanú len vybavené nahlásenia a rozhodnutia o nich, kvôli bezpečnosti a prípadným sporom.',
      ],
    },
  ],
  contact: [
    { h: 'Prevádzkovateľ', p: [op] },
    {
      h: 'Kam napísať',
      p: [
        `Pomoc s aplikáciou a osobné údaje: ${email}. Odpovedáme po česky, slovensky a anglicky, na žiadosti o osobných údajoch najneskôr do mesiaca.`,
        `Rovnaká adresa je kontaktné miesto pre používateľov a pre orgány členských štátov, Európsku komisiu a Európsky výbor pre digitálne služby (čl. 11 a 12 nariadenia (EÚ) 2022/2065).`,
        `Nezákonný obsah nahlásiš aj bez účtu: ${reportUrl}.`,
      ],
    },
    {
      h: 'Dozor a sťažnosti',
      p: [
        'Osobné údaje: Úrad na ochranu osobných údajov SR, dataprotection.gov.sk. V Česku Úřad pro ochranu osobních údajů, uoou.gov.cz.',
        'Digitálne služby: Český telekomunikační úřad, ctu.gov.cz. Spotrebiteľské spory: Slovenská obchodná inšpekcia, soi.sk.',
      ],
    },
    {
      h: 'Upozornenie',
      p: ['Zvedej nie je oficiálna aplikácia Českého svazu vzpírání.'],
    },
  ],
});
