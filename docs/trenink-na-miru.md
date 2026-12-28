# Trénink na míru

Nahrazuje knihovnu plánů. Obrazovka `src/app/tailored.tsx`, otázky a výsledek `src/components/training/TailorWizard.tsx`,
skládání plánu `src/lib/tailor.ts` (bez serveru, stejné odpovědi dají stejný plán), testy `__tests__/tailor.test.ts`.

## Co která odpověď mění

| Odpověď | Co mění |
| --- | --- |
| Zaměření | výběr cviků, výchozí procenta, týdenní přírůstek a na co se dál ptáme (tabulka níž) |
| Zkušenosti | počet nástupů, nejvíc dnů v týdnu; začátečník nemá procenta ani RPE, jen slovní pokyn |
| Věk | od 45 let ×0,9 nástupů, od 55 ×0,8, od 65 ×0,7; od 45 let lehčí týden už třetí; do 18 let opatrnější váhy |
| Pohlaví a váha | osa pro začátek (20, 15 nebo 10 kg) a kategorie, nástupy ani procenta ne |
| Výška | u techniky a vyšší postavy práce od kolen místo z visu, jinak nic |
| Dny a čas | rozdělení týdne a kolik cviků se vejde (nástup i s pauzou 2,5 až 3,5 minuty) |
| Maxima | přesné kilogramy; co chybí, je v RPE |
| Co brzdí | nejvýš tři věci: celá oblast, nebo konkrétní problém v ní (`src/data/problems.ts`). Každý má dva cviky navíc, mobilita jde do rozcvičky. Návrh z poměru maxim je jen nápověda |

## Zaměření

| Zaměření | Trénink |
| --- | --- |
| Úplné základy | 2 až 3 dny, prázdná osa, pohyby po částech z visu; neptáme se na zkušenosti ani maxima |
| Pro radost | 1 až 3 dny, každý trénink je samostatný, váhy slovem u všech |
| Návrat po pauze | 2 až 4 dny, začátek o 12 procentních bodů níž, nástupy ×0,8, po čtyřech týdnech zpátky na běžných vahách |
| Pro jiný sport | 2 až 3 dny, pohyby do polodřepu, výskoky a dřepy |
| Trh i nadhoz | oba zdvihy stejně |
| Lepší trh, Lepší nadhoz | vybraný zdvih má lehčí den a cviky navíc, druhý se udržuje |
| Lepší technika | o 6 procentních bodů lehčí, cviky z visu místo výtahů |
| Víc síly | víc dřepů, mrtvé tahy místo výtahů |
| Příprava na závody | růst do nácviku pokusů, v týdnu závodu odlehčení |

## Odkud jsou čísla

Vycházejí z trenérské praxe (Catalyst Athletics, Torokhtiy, Prilepinova tabulka) a z doporučení NSCA.
Přesné násobky podle věku a prahy poměrů jsou náš odhad, vědecky ověřené nejsou. Před vydáním je má projít trenér.
