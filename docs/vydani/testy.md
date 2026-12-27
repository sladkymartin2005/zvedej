# Protokol testů

23. 12. 2026, větev `claude/project-thread-tcx3hw`, základ `main` c24a620. Všechno na vymyšlených datech, ostrý
provoz se netestoval ani neměnil.

## Automatické kontroly

| Příkaz | Prostředí | Na začátku | Na konci |
| --- | --- | --- | --- |
| `npx tsc --noEmit` | Node 22, TypeScript 6.0.3 | v pořádku | v pořádku |
| `npx expo lint` | ESLint | 0 chyb | 0 chyb |
| `npx jest --ci` | jest-expo, čas Europe/Prague | 25 sad, 159 testů prošlo | **34 sad, 263 testů prošlo** |
| `supabase/tests/run.sh` | místní PostgreSQL 16, prázdná databáze a všech 28 migrací | 49 z prvních 184 kontrol neprošlo | **201 z 201 prošlo** |
| `npm run build:web` (jeho části) | Expo SDK 58, bez zveřejnění | v pořádku | v pořádku |
| `npx expo prebuild --platform all --no-install` | kopie projektu | nezkoušeno | v pořádku |
| `npx expo export --platform ios` a `android` | kopie projektu, vymyšlená adresa serveru | nezkoušeno | v pořádku |
| `npx expo-doctor` | bez přístupu k serverům Expo | – | 18 z 20 prošlo, 2 se nemohly spojit se serverem |
| `npm audit --omit=dev` | – | 7 nálezů (5 středních, 2 vysoké) | stejné; `minimatch` a další uvnitř nástrojů pro sestavení, do aplikace se nedostanou. Oprava by vrátila Expo o několik verzí |

Kontroly databáze spouští i GitHub Actions u každého pull requestu, na PostgreSQL 17.

**Stav 24. 12. 2026:** 44 sad a 342 testů aplikace, 238 kontrol databáze, zkouška hlídání (`supabase/tests/hlidani.test.sh`) a 14 zkoušek
hotového webu v prohlížeči (`e2e/`): přihlášení, registrace a věk, zápis tréninku, obnova hesla, prošlý odkaz, pád obrazovky, přehled
provozu, 404, zásady, vyhledávače a otevření bez signálu. V kontejneru běží v Chromu (telefon a počítač), na GitHubu i v Safari (iPhone).

## Databáze

| Zkouška | Výsledek |
| --- | --- |
| Migrace na prázdnou databázi | prošla |
| Migrace na předchozí verzi s vymyšlenými daty (10 000 profilů, 2 000 videí) | prošla za 0,1 s, data beze změny |
| Druhé spuštění stejné zpevňující migrace | prošlo, nic nezměnilo |
| Záloha, zašifrování a obnova | prošla, počty řádků, pravidel a funkcí sedí |
| Hledání, žebříček, počty členů klubů | 1 879 → 2,6 ms, 36,5 → 0,95 ms, 0,19 → 0,14 ms |

## Scénáře v prohlížeči (Chromium, Playwright, vymyšlený server)

| Scénář | Výsledek |
| --- | --- |
| První spuštění, host, přihlášení, špatné heslo, moc pokusů, bez sítě | srozumitelné české hlášky |
| Vypršené nebo zrušené přihlášení | vede na přihlášení |
| Odhlášení | z prohlížeče zmizí přihlášení, profil i tréninky, ostatní zařízení zůstanou přihlášená |
| Změna podmínek | zeptá se, na právních stránkách nepřekáží |
| Trénink: rychlý zápis, dvojité klepnutí | zapíše se právě jednou |
| Přechod přes půlnoc | den se přepne sám |
| Výpadek serveru v přátelích a ve výzvě | nabídne opakování (ve výzvě asi po 6 s, knihovna to zkouší sama) |
| 200 videí ve výzvě, 40 přejetí | jeden přehrávač, paměť 21 MB na začátku i na konci |
| Ověření proti robotům po výpadku | načte se samo |
| Klávesnice: Tab a mezerník | výběr je vždy vidět, přepínače fungují |
| Šířka 320 px a zvětšení 200 % | nic neutíká; výjimka: jeden štítek data v Rychlém zápisu při 200 % |
| axe-core, 43 obrazovek na telefonu (světlý režim) a na počítači (tmavý režim) | bez chyb kontrastu, názvů a rolí. Zůstává `meta-viewport`: přibližování se zapíná v Nastavení |

## Zařízení

Skutečný telefon ani simulátor nebyl k dispozici. Velikosti 375 × 667, 430 × 932, 820 × 1180 a 1440 × 900 jsou jen okna v
Chromiu. **Safari na iPhonu, VoiceOver, TalkBack, kamera, upozornění a skutečné nahrání videa se nezkoušely.**

## Co se nezkoušelo a proč

| Co | Proč |
| --- | --- |
| Sestavení IPA a AAB | Chybí účty Apple a Google, sestavení běží na serverech Expo a je třeba souhlas |
| Obnova ostré databáze | Není testovací projekt a na bezplatném tarifu není záloha |
| Potvrzovací e-maily cizím lidem | Není zapojená e-mailová služba |
| Zátěž ostrého provozu a útočné zkoušky | Výslovně mimo rozsah |
| Hlavičky a stav živého webu | Kontejner na adresu webu nemá přístup |
