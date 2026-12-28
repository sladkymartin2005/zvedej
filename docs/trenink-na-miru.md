# Trénink na míru

Nahrazuje knihovnu plánů. Obrazovka `src/app/tailored.tsx`, otázky a výsledek `src/components/training/TailorWizard.tsx`,
skládání plánu `src/lib/tailor.ts` (bez serveru, stejné odpovědi dají stejný plán), testy `__tests__/tailor.test.ts`.

## Co která odpověď mění

| Odpověď | Co mění |
| --- | --- |
| Cíl | výběr cviků, výchozí procenta, týdenní přírůstek |
| Zkušenosti | počet nástupů, nejvíc dnů v týdnu; začátečník nemá procenta ani RPE, jen slovní pokyn |
| Věk | od 45 let ×0,9 nástupů, od 55 ×0,8, od 65 ×0,7; od 45 let lehčí týden už třetí; do 18 let opatrnější váhy |
| Pohlaví a váha | osa pro začátek (20, 15 nebo 10 kg) a kategorie, nástupy ani procenta ne |
| Výška | u techniky a vyšší postavy práce od kolen místo z visu, jinak nic |
| Dny a čas | rozdělení týdne a kolik cviků se vejde (nástup i s pauzou 2,5 až 3,5 minuty) |
| Maxima | přesné kilogramy; co chybí, je v RPE |
| Co brzdí | dva cviky navíc místo doplňků; návrh z poměru maxim je jen nápověda |
| Bolest | záměna cviků a o 8 procentních bodů nižší váhy; odpověď se nikam neukládá |

## Odkud jsou čísla

Vycházejí z trenérské praxe (Catalyst Athletics, Torokhtiy, Prilepinova tabulka) a z doporučení NSCA.
Přesné násobky podle věku a prahy poměrů jsou náš odhad, vědecky ověřené nejsou. Před vydáním je má projít trenér.
