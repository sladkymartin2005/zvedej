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

## Celá aplikace

| # | P | Problém | Oprava | Stav |
|---|---|---|---|---|
| 15 | S | 26 různých velikostí písma (10; 10,5; 11; 11,5; 12; 12,5; 13; 13,5; 14; 15; 15,5; 16; 17; 18; 19; 20; 21; 22; 26; 28; 30; 34; 52…). | Škála `T`: 34, 28, 22, 17, 15, 13, 12. Výjimky jsou vypsané níže. | ✅ |
| 16 | S | Čísla a časovače jsou místy systémovým písmem s tučností 800 a bez tabulkových číslic (kolečko, pauza, hmotnost, souhrny). | Plus Jakarta Sans a `TABULAR`. | ✅ |
| 17 | S | Okraje obrazovek 16 i 20 px, přepínač sekcí má nad sebou 3, 10, 12, 14 nebo 16 px. | Všude 16 px, nad přepínačem 12 px. | ✅ |
| 18 | S | Zaoblení a barvy zapsané natvrdo (InboxToast, bubliny chatu, čtverec Tréninků, průvodce, dlaždice ve Svazu, srdíčka a pohár ve Výzvě, tečka „aktivní“). | Tokeny z `theme.ts`, u vnořených prvků `concentric()`. | ✅ |
| 19 | V | Záhlaví: dlouhý nadpis nebo jméno se vejde jen kousek (vlevo i vpravo je vždy 72 px), v chatu přeteče pod tlačítko „…“. | Kraje záhlaví jen tak široké, jak je potřeba, nadpis se zkrátí. | ✅ |
| 20 | V | `ListItem`: dlouhá hodnota vpravo na 320 px zmáčkne název na dvě písmena („Kl/ub“ v úpravě profilu). | Název má přednost, zkracuje se hodnota. | ✅ |

