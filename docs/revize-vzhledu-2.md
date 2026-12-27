# Revize vzhledu a pohybu 2 (24. 12. 2026)

Navazuje na [revize-vzhledu.md](revize-vzhledu.md); co je tam schválené nebo záměrně ponechané, se tady znovu neotvírá.
Prošel jsem všechny obrazovky v `src/app` včetně podstránek, panelů a dialogů ve webové verzi (390 × 844, světlý
i tmavý režim), vybrané na 320 × 568 a na počítači (1280 × 860), k tomu prázdný účet a přihlášení.

Priorita: **V** = vysoká, **S** = střední, **N** = nízká. Stav: ✅ opraveno, ⏸️ záměrně ponecháno (s důvodem),
○ zbývá.

## Plynulost před úpravou

Procesor zpomalený 4×, délky snímků přes `requestAnimationFrame`, dlouhé úlohy (> 50 ms) přes `PerformanceObserver`.
Průměr ze dvou běhů, časy v ms.

| Pohyb | p95 snímku | nejdelší snímek | snímky > 50 ms | dlouhé úlohy (nejdelší) |
|---|---|---|---|---|
| Lišta: Svaz → Nastavení | 17 | 50 | 0 | 0,5 (50) |
| Lišta: Nastavení → Profil | 17 | 17 | 0 | 0 |
| Lišta: Profil → Tréninky | 17 | 50 | 0 | 0,5 (53) |
| Přepínač Dnes → Deník | 67 | 83 | 3 | 3,5 (100) |
| Přepínač Deník → Nástroje | 33 | 50 | 0 | 1 (62) |
| Panel: otevření | 17 | 33 | 0 | 0 |
| Panel: zavření tahem | 17 | 17 | 0 | 0 |
| Chat: rychlý posun | 33 | 67 | 0,5 | 1 (81) |
| Videa: přejetí na další | 17 | 33 | 0 | 0 |

## Plynulost po úpravě

Stejný postup, poslední verze.

| Pohyb | p95 snímku | nejdelší snímek | snímky > 50 ms | dlouhé úlohy (nejdelší) |
|---|---|---|---|---|
| Lišta: Svaz → Nastavení | 17 | 33 | 0 | 0 |
| Lišta: Nastavení → Profil | 17 | 17 | 0 | 0 |
| Lišta: Profil → Tréninky | 17 | 33 | 0 | 0 |
| Přepínač Dnes → Deník | 17 | 17 | 0 | 0 |
| Přepínač Deník → Nástroje | 17 | 17 | 0 | 0 |
| Panel: otevření | 17 | 50 | 0 | 1 (52), jen při úplně prvním otevření |
| Panel: zavření tahem | 17 | 17 | 0 | 0 |
| Chat: rychlý posun | 17 | 17 | 0 | 0 |
| Videa: přejetí na další | 17 | 33 | 0 | 0 |

Lišta, přepínač, panely i prolnutí běží přes Web Animations API, takže se nezastaví ani tehdy, když je JavaScript zaměstnaný.

## Pohyb a gesta

| # | P | Kde | Problém | Oprava | Stav |
|---|---|---|---|---|---|
| 1 | V | Spodní lišta | Bublina animuje `left` a `right`, tedy rozložení: každý snímek přepočítává stránku. Když se zároveň poprvé vykresluje obrazovka, stojí. | Jen `transform` přes Web Animations API, bublina vyrazí dřív, než se začne vykreslovat obrazovka. | ✅ |
| 2 | V | Spodní lišta | Bublinu nejde chytit ani táhnout. | Tah přes záložky 1 : 1, ikona pod prstem se zvýrazní, po puštění setrvačnost a otevření nejbližší záložky. | ✅ |
| 3 | V | Spodní lišta | U Tréninků bublina jen zmizí, u Výzvy lišta skokem zčerná, ikony přeskočí. | Bublina se pod červeným tlačítkem stáhne a přejde v jeho okraj; světlá a tmavá lišta i ikony se prolnou. | ✅ |
| 4 | V | Přepínač sekcí | Dlaždici posouvá JavaScript, takže při vykreslení nové sekce stojí. Nejde chytit, sekce nejde přejet prstem a při přepnutí se ztratí poloha posunu. | Dlaždice přes Web Animations API, tah dlaždice, přejíždění sekcí do stran, sekce zůstává připravená i s polohou posunu. | ✅ |
| 5 | V | Panely (`Sheet`) | Obsah se při zavírání vymaže (titulek zmizí, panel se smrskne), protože ho obrazovka s `visible=false` přestane vykreslovat. | Panel si při zavírání podrží poslední obsah. | ✅ |
| 6 | V | Panely | Chycení panelu uprostřed pohybu ho posune skokem pod prst, na výsledek (`onClose`) se čeká až po dojetí. | Tah navazuje z místa, kde panel je; zavření platí hned po puštění. | ✅ |
| 7 | S | Hlavní záložky | Přepnutí je tvrdý střih. | Krátké prolnutí 150 ms, poloha posunu zůstává. | ✅ |
| 8 | S | Dialogy, oznámení, stisk tlačítka, změna ikony | Animuje je `Animated` v JavaScriptu, při načítání dat se zadrhnou. Oznámení o zprávě nejde odhodit prstem. | CSS přechody a Web Animations API, oznámení jde vyhodit nahoru. | ✅ |
| 9 | S | `SlotNumber` | Číslice se točí dvakrát až třikrát dokola, u delších čísel přes 1,5 s, a točí se i ty, které se nezměnily. | Mění se jen změněné číslice, o jeden krok nahoru při zvýšení, dolů při snížení, do 500 ms. | ✅ |
| 10 | S | Sinclair a převodník v Nástrojích, dvojboj v úpravě profilu | Výsledek se změní skokem. | `SlotNumber`. | ✅ |
| 11 | S | Kalkulačka kotoučů | Kotouče se jen objeví a zmizí. | Přidaný se nasune na osu, odebraný odjede. | ✅ |
| 12 | S | Grafy | Objeví se skokem, při změně období také. | Jednou se vykreslí zleva, při změně období přejdou na nové hodnoty. | ✅ |
| 13 | S | WeekHero | Kroužek se při každém otevření dotáčí od nuly a nebere ohled na omezení pohybu. | Jen rozdíl proti předchozí hodnotě. | ✅ |
| 14 | S | Série v tréninku, cviky, rutiny, plány, přátelé, skupiny | Řádky se přidávají a mažou skokem. | Nový se objeví, smazaný zmizí, ostatní se dosunou. | ✅ |
| 54 | V | Všechny obrazovky | První otevření ukázalo asi 280 ms prázdnou plochu. Obrazovky se na webu načítaly zvlášť a React drží prázdnou náhradu nejméně 300 ms. | Obrazovky jsou součástí hlavního balíku (`asyncRoutes` v `app.json`), otevřou se hned. Start se prodlouží jen nepatrně (naměřeno 960 → 970 ms při 4× zpomalení). | ✅ |
| 55 | V | Hlavní záložky | První otevření Nastavení a Tréninků dělalo dlouhou úlohu až 76 ms. | Obsah se skládá po kouscích a prolne se, až je hotový. | ✅ |
| 56 | S | Hlavní záložky | Při prolnutí prosvítala jiná záložka než ta, ze které člověk odešel; prolnutí běželo i při návratu z podstránky. | Pod novou je vždy předchozí záložka, návrat z podstránky je bez prolnutí. | ✅ |
| 57 | S | Prohlídka aplikace | Žlutý rámeček měl bílé hranaté rohy, zakrýval odznak s počtem zpráv a „Přeskočit“ mělo plochu pod 44 px. | Ztmavení má výřez se stejným zaoblením jako rámeček, ikony v liště dostaly kruh, odznak je celý, plocha 44 px. | ✅ |

## Celá aplikace

| # | P | Problém | Oprava | Stav |
|---|---|---|---|---|
| 15 | S | 26 různých velikostí písma (10; 10,5; 11; 11,5; 12; 12,5; 13; 13,5; 14; 15; 15,5; 16; 17; 18; 19; 20; 21; 22; 26; 28; 30; 34; 52…). | Škála `T`: 34, 28, 22, 17, 15, 13, 12. Výjimky jsou vypsané níže. | ✅ |
| 16 | S | Čísla a časovače jsou místy systémovým písmem s tučností 800 a bez tabulkových číslic (kolečko, pauza, hmotnost, souhrny). | Plus Jakarta Sans a `TABULAR`. | ✅ |
| 17 | S | Okraje obrazovek 16 i 20 px, přepínač sekcí má nad sebou 3, 10, 12, 14 nebo 16 px. | Všude 16 px, nad přepínačem 12 px. | ✅ |
| 18 | S | Zaoblení a barvy zapsané natvrdo (InboxToast, bubliny chatu, čtverec Tréninků, průvodce, dlaždice ve Svazu, srdíčka a pohár ve Výzvě, tečka „aktivní“). | Tokeny z `theme.ts`, u vnořených prvků `concentric()`. | ✅ |
| 19 | V | Záhlaví: dlouhý nadpis nebo jméno se vejde jen kousek (vlevo i vpravo je vždy 72 px), v chatu přeteče pod tlačítko „…“. | Kraje záhlaví jen tak široké, jak je potřeba, nadpis se zkrátí. | ✅ |
| 20 | V | `ListItem`: dlouhá hodnota vpravo na 320 px zmáčkne název na dvě písmena („Kl/ub“ v úpravě profilu). | Název má přednost, zkracuje se hodnota. | ✅ |

## Svaz, Tréninky, Výzva, Profil, Nastavení

| # | P | Obrazovka | Problém | Oprava | Stav |
|---|---|---|---|---|---|
| 21 | S | Svaz | Karta „Vzpěrač měsíce“ má jiný podklad než ostatní dlaždice. | Stejný podklad jako sousední karty. | ✅ |
| 22 | S | Svaz | Kostra závodů je o 35 px nižší než hotové karty, obsah pod ní poskočí. | Kostra 157 px, stejné mezery, třetí karta končí u okraje. | ✅ |
| 23 | S | Tréninky, pokrok, regenerace, žebříček týmu | Vodorovné štítky se useknou uprostřed okraje karty a vybraný může být mimo obraz. | `ChipScroller`: štítky dojedou až k okraji a vybraný se sám dosune do záběru. | ✅ |
| 24 | S | Tréninky, úprava profilu | Hodnota v řádku se zkrátí, i když je vedle ní volno („Bez obme…“ ve slovenštině, „SKV Oty …“). | Dlouhá hodnota dostane všechno, co nepotřebuje název; krátká je vždy celá. | ✅ |
| 25 | S | Výzva | Při načítání jen text „Načítám…“ uprostřed, videa z profilu problikla světlými kartami na tmavém pozadí. | Tmavá kostra videa, žebříčku i vítězů, prázdný stav a chyba s ikonou. | ✅ |
| 26 | N | Výzva | Okraje 12 px místo 16, dvě dlaždice vítězů přetékají o 2 px, řazení má dotykovou plochu 40 px. | Okraje 16 px, přesná šířka, plocha 44 px. | ✅ |
| 27 | S | Profil | Kostra seznamu místo profilu; tlačítka přátelství se objeví později a odsunou videa. | Kostra ve tvaru profilu, místo pro tlačítka je předem. | ✅ |
| 28 | N | Cizí profil | „Napsat zprávu“ se vedle „Přijmout“ a „Odmítnout“ láme na dva řádky. | Tlačítko je na vlastním řádku. | ✅ |
| 29 | N | Nastavení | Přepínače a řádky mají různé vnitřní odsazení. | Všude 16 px. | ✅ |

## Trénink, editor, plány, rutiny, nástroje

| # | P | Obrazovka | Problém | Oprava | Stav |
|---|---|---|---|---|---|
| 30 | V | Úprava plánu | Čtyři červená tlačítka najednou (Uložit, Poslat, Aktivovat, Archivovat). | Červené je jen Uložit. | ✅ |
| 31 | S | Průběh tréninku | Odpočet pauzy na okamžik ukáže víc, než kolik pauza trvá. | Čas se drží v mezích pauzy. | ✅ |
| 32 | S | Průběh tréninku | Hotový nástup je tak světlý, že text nesplní kontrast. | Průhlednost 0,75. | ✅ |
| 33 | S | Editor cviků | Šipky pro přesun jsou i tam, kde nic nedělají. | Zobrazí se jen funkční. | ✅ |
| 34 | S | Rutiny, regenerace | Tlačítka − a + mají 32 px a různý vzhled. | Sdílené `StepButton` s plochou 44 px. | ✅ |
| 35 | S | Nástroje | Otevření panelu překreslí i kalkulačky (dlouhá úloha 71 ms). | Maxima jsou samostatná komponenta. | ✅ |
| 36 | N | Knihovna plánů | Nadpis má jinou velikost než ostatní záhlaví. | Běžné záhlaví. | ✅ |
| 37 | N | Detail tréninku | Datum v záhlaví začíná malým písmenem a na 320 px se nevejde. | Velké písmeno, na úzkém displeji zkratka dne. | ✅ |
| 38 | N | Pokrok | „+8 kg“ sedí níž než sousední hodnoty, když se popisek zalomí. | Zarovnání nahoru. | ✅ |
| 39 | N | Průvodce, aktivní plán, nahrávání videa | Tři různé pruhy postupu, které mění šířku. | Sdílený `ProgressBar`, výplň se posouvá. | ✅ |

## Chat, přátelé, tým a trenér

| # | P | Obrazovka | Problém | Oprava | Stav |
|---|---|---|---|---|---|
| 40 | V | Chat | Seznam se při posunu trhá, řádky se zbytečně překreslují. | Samostatný řádek zprávy, překreslí se jen změněný. | ✅ |
| 41 | V | Chat | Dlouhé jméno přeteče pod „…“. | Jméno se zkrátí. | ✅ |
| 42 | S | Přátelé, zprávy, tým, skupiny, posílání plánu, blokovaní | Kostra má tvar karet, i když jde o řádky; po načtení se vše posune. | `Loading` má tvar podle obsahu (`like`). | ✅ |
| 43 | S | Pozvat svěřence | Když hledání nic nenajde, neřekne to. | Prázdný stav „Nic jsme nenašli“. | ✅ |
| 44 | N | Komentáře k tréninku | „Smazat“ má plochu 16 px, komentář se objeví skokem. | Plocha 44 px, plynulé přidání a smazání. | ✅ |
| 45 | N | Přehled týmu | „Energie 2/5“ se láme mezi slovem a číslem. | Pevná mezera. | ✅ |

## Závody, výsledky, kalendář, novinky, videa

| # | P | Obrazovka | Problém | Oprava | Stav |
|---|---|---|---|---|---|
| 46 | S | Kalendář, výsledky, novinky | Kostra je odsazená dvakrát a má jinou výšku než karty. | Stejné okraje i výška, mezera karet 12 px. | ✅ |
| 47 | S | Historie závodů | Prázdný stav je holý text vlevo. | Stejný prázdný stav jako jinde. | ✅ |
| 48 | N | Úprava závodu | Smazání je druhé výrazné tlačítko. | Nenápadné tlačítko s košem. | ✅ |
| 49 | N | Kategorie „40–44“ | Rozsah se láme u pomlčky. | Nezlomí se. | ✅ |

## Přihlášení, průvodce, účet, nápověda, moderace, právní texty

| # | P | Obrazovka | Problém | Oprava | Stav |
|---|---|---|---|---|---|
| 50 | V | Přihlášení, úprava profilu a závodu, nahrávání, nahlášení, smazání účtu | Chyba vypadá stejně jako modrá nápověda. | Červená s ikonou, čtečka ji ohlásí. | ✅ |
| 51 | S | Přihlášení | Úvod a formulář mají jinou patičku, odkazy vypadají jako hlavní tlačítka. | Jedna patička s podmínkami, soukromím a jazykem. | ✅ |
| 52 | S | Moderace | „Zablokovat účet“ je plné červené vedle dalších akcí. | Vedlejší tlačítko s červeným textem. | ✅ |
| 53 | N | Celá aplikace | Tlačítka jen s ikonou nemají popisek pro čtečku. | Doplněné cs, sk, en. | ✅ |

## Ponecháno s důvodem

- **Přechod na podstránku a zpět**: na webu se obrazovka vymění hned. Vlastní posun by se v Safari zdvojil s animací
  gesta zpět od levého okraje, a jestli člověk přišel gestem, to stránka nepozná. ⏸️
- **Přejíždění Výzvy mezi Videa, Pořadí a Síň vítězů**: bilo by se s přejížděním videí. Přepíná se klepnutím. ⏸️
- **Červená dlaždice „Svěřenci“ (dřív „Tým“) vedle „Začít trénink“**: trenér má na Trénincích dvě červené plochy. Majitel
  24. 12. 2026 rozhodl nechat ji červenou. ⏸️
- **Oslava rekordu a dokončeného tréninku, úvodní animace**: beze změny podle zadání. ⏸️
- **Pulzování kostry**: jediná smyčka v aplikaci, běží jen při načítání a při omezení pohybu stojí. ⏸️

### Výjimky z velikostí písma

- 16 v polích pro psaní: menší písmo by Safari na iPhonu při psaní přiblížilo.
- 52 v týdenním přehledu (hlavní číslo karty), 10 na kotoučích (víc se do nich nevejde), 22 u obličejů v regeneraci.
- Načítací a chybová obrazovka, widgety a obrázek ke sdílení mají vlastní měřítko.

### Výjimky z barev

- Logo, medaile, klubové odznaky, widgety, chybová obrazovka a sdílený obrázek podle zadání.
- Kotouče a osa v kalkulačce (skutečné barvy náčiní), QR kód (musí být černobílý), stříbro a bronz v žebříčku,
  čáry trhu a dvojboje v grafu závodů (čtyři rozlišitelné řady).

## Kam se v demu nedá dostat

Zkontrolováno jen v kódu:

- přihlášení přes ověření Cloudflare, potvrzení e-mailu, zapomenuté heslo a nové heslo s platným odkazem,
- výzva k zapnutí upozornění a řádky v Nastavení, které jsou jen v aplikaci z App Storu,
- nahrávání, zmenšování a zrušení nahrávání videa, videa k tréninku,
- prohlížení profilové fotky (demo žádnou nemá), oznámení o nové zprávě,
- dvoufázové ověření správce, zablokovaný účet, odvolání se skutečným rozhodnutím,
- pozvánka od trenéra přes odkaz, komentáře od druhé strany.
