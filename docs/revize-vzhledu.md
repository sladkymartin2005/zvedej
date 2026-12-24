# Revize vzhledu a UX (20. 12. 2026)

Prošel jsem všech 40 dostupných obrazovek ve webové verzi (viewport iPhonu 390 × 844, světlý i tmavý režim,
demo účet) a sdílené komponenty v `src/components/`. Srovnání „před“ a „po“ u nejvýraznějších změn je v `docs/revize/`.

## Výchozí stav

Aplikace už design systém má, a docela dobrý:

- **Barvy** jsou na jednom místě (`src/lib/theme.ts`, `lightPalette` / `darkPalette`), kontrast hlavních dvojic
  textu splňuje WCAG AA v obou režimech.
- **Zaoblení** (`radius.xs–sheet` + `rounded()` se „squircle“ rohy), **písmo** (Plus Jakarta Sans pro nadpisy
  a čísla, systémové pro text) a **typografická škála** (`T v="h1|h2|h3|body|small|caption|label"`).
- **Sdílené komponenty** v `src/components/ui.tsx`: `Button`, `IconButton` (dotyková plocha 44 × 44), `Card`,
  `Field`, `SearchBar`, `Segmented`, `Chip`, `ListGroup`/`ListItem`, `Sheet`, `Empty`, `Banner`, `Skeleton`.
- iOS PWA: safe area, zákaz zoomu, `overscroll-behavior: none`, písmo polí 16 px, omezení pohybu.

Problémy jsou proto hlavně v místech, kde obrazovka obešla tokeny nebo komponenty (natvrdo zapsané barvy,
vlastní `TextInput`), a v detailech, které jsou vidět až na skutečném výsledku.

## Nalezené problémy

Priorita: **V** = vysoká, **S** = střední, **N** = nízká. Stav: ✅ opraveno, ⏸️ záměrně ponecháno.

### Celá aplikace

| # | P | Problém | Oprava | Stav |
|---|---|---|---|---|
| 1 | V | Vstupní pole mimo `Field` (Rychlý zápis, chat, komentáře k tréninku) mají na webu výchozí obrys prohlížeče: ve světlém režimu černý 2px rámeček, v tmavém bílý. `Field` zase nemá žádný stav „aktivní“. | Všechna pole bez obrysu prohlížeče; `Field` při psaní dostane modrý rámeček (`colors.primary`). | ✅ |
| 2 | V | iOS Safari: při klepnutí na tlačítko problikne šedý obdélník (`-webkit-tap-highlight-color`), podržení tlačítka nebo obrázku otevře systémovou nabídku a označí text. | Globální CSS v `public/index.html`: průhledné zvýraznění, bez nabídky a označování u tlačítek, záložek a obrázků. | ✅ |
| 3 | V | Tmavý režim na webu: prohlížeč neví, že stránka je tmavá – systémové prvky (posuvníky, automatické vyplňování, výběr data) jsou světlé. | `color-scheme` na `<html>` podle zvoleného režimu. | ✅ |
| 4 | S | Vysvětlivky u přepínačů se ořezávají na 2 řádky („…“), např. Nastavení → Zobrazovat moji aktivitu. Text vysvětluje, co přepínač dělá, nesmí chybět. | `ListItem` s přepínačem zobrazí název i popis celý; nový parametr `wrap` pro další dlouhé řádky. | ✅ |
| 5 | S | Oranžová pro „pozor“ je na dvou místech jinak (`#E07A00`, `#F59E0B`) a bílý text na ní má kontrast jen 3,0 : 1 (odznak připravenosti v Týmu, tlačítko „Ubrat 5 %“). | Nový token `warning` (`#B35F00`, 4,6 : 1) v obou paletách, použitý všude. | ✅ |
| 6 | N | Šedá pro „ostatní závody“ (`#6B7A90`) má na bílé kontrast 4,4 : 1, těsně pod AA. | Tmavší `#5F6E84` (5,1 : 1). | ✅ |
| 7 | N | Ve vývojovém režimu v rohu visí červené varování „Received `false` for a non-boolean attribute `collapsable`“. | Opraveno v našich komponentách (`TourTarget`, `ShareCard`). Zbytek pochází z knihovny expo-router (záložky na webu) a v produkční verzi se neukazuje. | ✅ / ⏸️ |
| 8 | S | Přepínač sekcí (`Segmented`) má vybranou položku červenou, čipy a ostatní výběry jsou modré. Na obrazovkách se dvěma přepínači nad sebou (Moderace, Nastavení) je červené až moc a červená tím ztrácí význam „hlavní akce“. | Varianty v `docs/navrhy/revize-prepinac.png`, majitel vybral **C – iOS styl**: šedý podklad, vybraná položka bílá dlaždice se stínem a modrým textem (v tmavém režimu šedomodrá s bílým textem). Barvy jsou tokeny `segmentTrack` / `segmentThumb` / `segmentOn`. | ✅ |
| 9 | S | Karty se silným barevným pruhem vlevo (Kalendář závodů, Výsledky, Tým – přehled). Pruh na zaoblené kartě se láme do „závorky“ a působí těžkopádně vedle ostatních karet. | Varianty v `docs/navrhy/revize-karty-zavodu.png`, majitel vybral **B – bez pruhu**: běžná karta, kategorii nese barevný čtverec s datem a jemný štítek (světlý podklad, barevný text). Stejně v Týmu a u poznámky k tréninku. | ✅ |

### Svaz (záložka)

| # | P | Problém | Oprava | Stav |
|---|---|---|---|---|
| 10 | S | Stín karty závodu je zespodu useknutý rovnou hranou (vodorovný posuvník ořízne stín). | Větší spodní odsazení posuvníku, stejná mezera k další sekci. | ✅ |
| 11 | S | Dlaždice „Všechno ostatní“ mají ve světlém režimu podklady mimo paletu (zelený, béžový s hnědou ikonou). | Novinky a Výsledky modrý podklad, Dokumenty neutrální šedý, Vzpěrač měsíce červený – jen barvy vlajky. | ✅ |
| 12 | S | Ve výsledcích hledání vzpěračů je fotka vpravo u šipky, všude jinde (přátelé, zprávy, tým) vlevo. | Fotka vlevo. | ✅ |

### Tréninky, Můj pokrok

| # | P | Problém | Oprava | Stav |
|---|---|---|---|---|
| 13 | V | Graf tonáže: popisky osy jsou useknuté na „1…“, „2.…“ (datum se nevejde do šířky sloupce). Bez dat je místo grafu prázdná plocha a nesmyslné „max 1 kg“. | Popisky centrované pod sloupcem v šířce 44 px (první a poslední zarovnané k okraji); prázdné týdny jako nízké průhledné sloupky, bez „max“. | ✅ |
| 14 | S | Rychlý zápis: velké textové pole má černý / bílý rámeček prohlížeče (viz #1). | ✅ | ✅ |

### Tým (trenér)

| # | P | Problém | Oprava | Stav |
|---|---|---|---|---|
| 15 | S | Modrá karta „dnes“: čísla nejsou na jedné linii (třetí popisek má dva řádky a celý sloupec se posune), popisky se dotýkají čísel. | Sloupce zarovnané nahoru, číslo s vlastní výškou řádku a mezerou 2 px. | ✅ |
| 16 | S | Odznak připravenosti (oranžový) – bílý text 3,0 : 1 (viz #5). | ✅ | ✅ |

### Klub, Zprávy, Novinky, Knihovna plánů

| # | P | Problém | Oprava | Stav |
|---|---|---|---|---|
| 17 | S | Detail klubu: členové mají fotku vpravo (viz #12). | Fotka vlevo. | ✅ |
| 18 | S | Chat: pole „Napiš zprávu…“ je na webu vysoké na dva řádky (62 px) a text v něm není svisle uprostřed. | Pole začíná na jednom řádku (44 px), stejně u komentářů k tréninku. | ✅ |
| 19 | N | Novinky: úryvky článků mají na začátku řádků mezery z webu svazu („ Kdy:“, „ Místo:“). | Ořezání mezer na začátku a konci každého řádku úryvku. | ✅ |
| 20 | N | Knihovna plánů: barvy úrovní jsou zapsané natvrdo. | Úrovně používají tokeny `successText` / `warning` / `accent`. | ✅ |

### Nahlášení obsahu (DSA)

| # | P | Problém | Oprava | Stav |
|---|---|---|---|---|
| 21 | V | Text prohlášení „Prohlašuji, že informace uvádím v dobré víře a jsou přesné a …“ je useknutý. Uživatel potvrzuje prohlášení, které nevidí celé. | Celý text (viz #4), i ve vyskakovacím panelu nahlášení. | ✅ |
| 22 | N | Pod formulářem je zástupný text „[kontaktní e-mail]“. | Chybí údaje provozovatele v `OPERATOR` (`src/data/legal.ts`) – doplní majitel. | ⏸️ |

### Úvodní průvodce

| # | P | Problém | Oprava | Stav |
|---|---|---|---|---|
| 23 | V | V tmavém režimu má průvodce natvrdo bílé pozadí a tmavě modrý text – jediná obrazovka, která tmavý režim ignoruje (přihlášení ho umí). | Barvy z palety podle režimu, v tmavém bílé logo (stejně jako přihlášení). Světlý vzhled zůstává beze změny. | ✅ |

### Záměrně neopraveno

| # | P | Co | Proč |
|---|---|---|---|
| 24 | N | Úvodní animace (činka) je bílá i v tmavém režimu. | Je to značka aplikace a běží dřív, než se načte nastavení režimu. Ikona a splash iOS jsou také bílé. |
| 25 | N | Chybová obrazovka (`ErrorScreen`) je vždy světlá. | Ukazuje se, když spadne celá aplikace, tedy i poskytovatel nastavení; musí fungovat bez něj. |
| 26 | N | Zásady ochrany osobních údajů a podmínky vykají, aplikace tyká. | U právních textů je vykání obvyklé a vhodné. |
| 27 | N | Spodní lišta: Tréninky jsou jen červené tlačítko bez popisku. | Odsouhlasený návrh (obrázek je mimo repozitář, je na něm znak svazu). |
| 28 | N | Profil ve stylu plakátu. | Odsouhlasený návrh (obrázky jsou mimo repozitář, je na nich znak svazu). |
