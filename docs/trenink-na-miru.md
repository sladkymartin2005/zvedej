# Trénink na míru

Nahrazuje knihovnu plánů. Obrazovka `src/app/tailored.tsx`, otázky a výsledek `src/components/training/TailorWizard.tsx`,
čísla `src/data/loading.ts`, skládání plánu `src/lib/tailor.ts` (bez serveru, stejné odpovědi dají stejný plán), testy `__tests__/tailor.test.ts`.

## Co která odpověď mění

| Odpověď | Co mění |
| --- | --- |
| Zaměření | výběr cviků, tabulka vah po týdnech a na co se dál ptáme (tabulka níž) |
| Zkušenosti | počet nástupů, váhy, nejvíc dnů v týdnu; výtahy dostanou běžně jen zkušení, ostatní mrtvé tahy; začátečník nemá procenta ani RPE, jen slovní pokyn |
| Co už umíš (jen Úplné základy) | 1 polohy, 2 zdvihy z visu, 3 od kolen a ze země; poznámka v plánu říká, podle čeho poznáš další krok |
| Délka pauzy (jen Návrat) | první týden, přírůstek i počet týdnů; po víc než roce se začíná jako u začátečníka |
| Věk | od 55 let ×0,9 nástupů a blok na tři týdny, od 65 ×0,8; do 18 a od 55 let strop pro těžké jedničky; maxima zadává každý svoje, takže váhy se podle věku jinak nesnižují |
| Pohlaví a váha | osa pro začátek (20, 15 nebo 10 kg), nástupy ani procenta ne |
| Dny a čas | rozdělení týdne a kolik cviků se vejde (nástup i s pauzou 2,5 až 3,5 minuty a navíc cesta na pracovní váhu) |
| Jak psát váhy | kila z maxim, RPE, nebo bez vah. Ptáme se jen tam, kde by se jinak ptalo na maxima. RPE se po týdnech mění podle stejné tabulky jako procenta (`rpeByWeek`), nejvýš 8,5, před závodem 9 a při návratu 7,5 |
| Maxima | jen u kil: přesné kilogramy; co chybí, je v RPE. Poměr maxim navrhne slabinu (`suggestWeak`) |
| Co brzdí | nejvýš tři věci: celá oblast, nebo konkrétní problém v ní (`src/data/problems.ts`). Cvik za dvojtečkou (`:pauza`, `:vydrz`) je stejný cvik jinak provedený, plán k němu napíše poznámku |
| Poznámky | poslední otázka: co člověk nemá nebo nechce (`src/data/planNotes.ts`), úpravy dělá `applyNotes`. Vlastní text se porovná se slovy v `match`, žádná umělá inteligence a nic se nikam neposílá; čemu nerozumíme, to řekneme a uložíme k plánu |

## Zaměření

| Zaměření | Trénink |
| --- | --- |
| Úplné základy | 2 až 3 dny, neptáme se na zkušenosti ani maxima, dřep s osou nad hlavou a vpředu jsou vždycky první |
| Pro radost | 1 až 3 dny, každý trénink je samostatný, váhy slovem u všech |
| Návrat po pauze | 2 až 4 dny, 3 až 8 týdnů, postupně přibývají váhy i nástupy |
| Pro jiný sport | 1 až 3 dny, pohyby do polodřepu, výskoky a dřepy |
| Trh i nadhoz | oba zdvihy stejně |
| Trh, Nadhoz | vybraný zdvih má lehčí den a cviky navíc, druhý se udržuje |
| Technika | o 6 procentních bodů lehčí, cviky z visu místo tahů |
| Síla | víc dřepů a těžší mrtvé tahy |
| Příprava na závody | tabulka podle toho, kolik týdnů zbývá, vrchol 90 až 97 % podle věku a zkušeností, v týdnu závodu jen technika trhu a nadhozu do 60 %, naposled ve čtvrtek (`lastDays`, `meetWeekDays`) |

## Bloky až k závodu

Závod může být za 1 až 24 týdnů. Poslední příprava má i s týdnem závodu 6 až 9 týdnů (od 55 let 6 až 8), zbytek vyplní
celé bloky v pořadí Technika, Trh i nadhoz, Síla (`blockRoadmap`). Sestaví se vždycky jen nejbližší blok, další až po
vyhodnocení, aby počítal s novými maximy.

## Co se děje s běžícím plánem

`src/lib/planCare.ts` rozhodne, co ukázat na kartě v záložce Dnes (`PlanCareCard`). Vždycky jen jednu věc a nic se nezmění
bez klepnutí. Plánů od trenéra se to netýká.

| Kdy | Co nabídne |
| --- | --- |
| blok skončil | vyhodnocení (`src/app/block.tsx`): splněné tréninky, nová maxima a další blok |
| delší pauza | navázat, nebo začít lehčeji |
| nezdařené pokusy, nebo naopak rezerva | ubrat 5 %, nebo přidat 2 % |
| vynechaný trénink | dohnat ho |

V tréninku jde navíc vyměnit cvik (`src/data/swaps.ts`, váha se přepočte přes
`LIFT_RATIO`). Odpovědi z průvodce jsou uložené u plánu (`tailor`), při sdílení se odstraní (`planToShare`). Plány bez nich
nabídnou zopakování bloku.

## Kde je co v Trénincích

Dnes: méně časté volby jsou pod třemi tečkami (`MoreMenu`), kila jsou výrazná a procenta v závorce (`schemeParts`). Plán
(`src/app/plan/[id].tsx`) ukazuje dny, `?day=` upravuje jeden den a `?part=basics` název, začátek a délku. Úpravy se
ukládají hned (`editPlan`) a svěřencům se pošlou se zpožděním jedné vteřiny. Pomůcky se v Nástrojích rozbalují na místě.

## Váhy po týdnech

Předpis (`SetScheme`) může mít `byWeek`: posun procent nebo RPE, část nástupů a opakování pro každý týden. Počítá se jen přes
`schemeAt()` v `src/lib/training.ts`. Starší a ručně psané plány dál používají `weeklyIncrementPct`.

## Odkud jsou čísla

Vycházejí z rešerše z 28. 12. 2026 (studie o objemu, vyladění formy, tréninku starších a mladých, z trenérské praxe
Catalyst Athletics, Torokhtiy, USA Weightlifting a z Prilepinovy tabulky). Přesná čísla jsou náš odhad uvnitř rozmezí ze
zdrojů a **má je schválit trenér**, nejdřív ta, která zátěž zvyšují: výrazový tah, podřep s pauzou, mrtvé tahy a jedničky
před závodem. Totéž platí pro úpravy o 5 a 2 %, růst maxim mezi bloky a poměry vah při výměně cviku. Že konkrétní cvik opraví konkrétní chybu, žádná studie nezkoumala, je to zkušenost trenérů.
