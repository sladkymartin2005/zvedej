# Vydání

## 1. Co spouští nasazení

- Sloučení do `main` samo sestaví a nasadí web (`deploy-web.yml`). Nejdřív proběhnou typy, lint, testy aplikace, testy databáze a
  proklikání webu v prohlížečích; když něco neprojde, web se nenasadí. Prošel-li stejný kód už v pull requestu,
  podruhé se nekontroluje. Po nasazení se ověří, že na webu nová verze opravdu běží.
- Migrace databáze a Edge Functions se samy **nenasazují**.
- Sestavení pro iPhone a Android se spouští jen ručně přes EAS.

## 2. Pořadí tohoto vydání

Dělat v jednom sledu, celé asi za půl hodiny. Nejlépe v době, kdy nikdo netrénuje.

1. **Záloha** databáze podle [provoz.md](provoz.md).
2. **Aplikace:** sloučit pull request, počkat na zelené „Deploy web“, otevřít web a přihlásit se.
3. **Databáze:** Supabase → SQL Editor, spustit celý obsah souborů v tomto pořadí:
   `20261224100000_release_hardening.sql`, `20261224110000_text_filter.sql`.
   Po všech migracích na nové databázi spusť jednou `supabase/security/media_jobs.sql` a potom `supabase/security/private_visibility.sql`.
   Teprve poté nasaď web-push a moderation-sync včetně _shared/job.ts. Obojí spouští databáze jednorázovým
   oprávněním s platností 2 minuty. Ostatní funkce musí obsahovat své importy z _shared.
   Nové video vyžaduje soukromé R2. Výpadek úložiště nahrávání zastaví.
   Nepoužívat `supabase db push`: historie migrací na serveru má jiná jména než soubory a příkaz by je chtěl pustit znovu.
4. **Edge Functions:** `r2-video`, `moderation-sync`, `parent-consent-mail`.
5. **Kontrola** podle bodu 4 níže.

Navazující vydání (hesla u mazání účtu, kontrola videí, soukromí upozornění) má jiné pořadí, stačí na něj asi deset minut:

1. **Databáze:** `20261225100000_followups.sql`.
2. **Edge Function** `r2-video`.
3. **Aplikace:** sloučit pull request a počkat na zelené „Deploy web“.

Mezi kroky a do obnovení stránky nejde ve staré verzi aplikace nahrát video ani smazat účet, ostatní funguje.

Konec vstupu bez registrace (potvrzovací e-maily chodí všem z vlastní domény od 27. 12. 2026, bez nich by se nikdo nový nedostal dovnitř):

1. Do `LEGAL_UPDATED` (`src/data/legal/index.ts`) dát den vydání.
2. **Aplikace:** sloučit pull request a počkat na zelené „Deploy web“.
3. **Databáze:** `20261227100000_no_guests.sql`.
4. Supabase → Authentication → Sign In / Providers → vypnout „Allow anonymous sign-ins“.

Věková hranice 15 a 16 let: nejdřív **aplikace**, potom **databáze** `20261226100000_min_age.sql`, nakonec smazat Edge Function
`parent-consent-mail` (Supabase → Edge Functions). Migrace se sama zastaví, kdyby našla údaje o souhlasu rodičů nebo mladší účet.

Hlášení chyb a Správa → Provoz: **databáze** `20261228100000_provoz.sql` a sloučení **aplikace** v libovolném pořadí. Bez migrace
aplikace jen řekne, že se hlášení nebo přehled nepovedly.

Na co se připravit u prvního vydání:
- Všichni přihlášení dostanou nové znění podmínek k odsouhlasení (změnilo se datum `LEGAL_UPDATED`).
- První běh `moderation-sync` smaže staré, už vyměněné profilové fotky a soubory zrušených účtů. Vrátit je nejde.
- Účty založené mimo aplikaci bez data narození dostanou nejdřív otázku na datum.

## 3. Návrat zpět

| Co | Jak |
| --- | --- |
| Web | GitHub → Actions → „Deploy web“ → poslední dobrý běh → Re-run all jobs. Potom na `main` vrátit sloučení (`git revert -m 1 <sloučení>`) |
| Databáze | Migrace jen přidává sloupce, tabulky a pravidla, uživatelská data nemaže. Staré chování vrátí funkce a pravidla z původních migrací. Obnova ze zálohy až jako poslední možnost, ztratí se zápisy od zálohy |
| Edge Functions | Nasadit znovu soubor z předchozí verze v gitu |
| Mobilní aplikace | Vydanou verzi vzít zpět nejde. App Store: pozastavit postupné vydávání. Google Play: zastavit rollout. Potom opravná verze |

Stará webová aplikace má v nové databázi práva na všechny svoje dotazy (porovnáno podle kódu, neprovozováno). Neumí jen nové
druhy oznámení a odmítnutý popisek ukáže obecnou chybou.

## 4. Kontrola po nasazení (10 minut, vlastní testovací účty)

- [ ] Přihlášení, odhlášení a přihlášení druhým účtem: nevidí data prvního
- [ ] Trénink zapsaný bez signálu se po připojení objeví na druhém zařízení
- [ ] Nahrát video do výzvy, přehrát ho druhým účtem, nahlásit a zamítnout ve Správě
- [ ] Zpráva dorazí a přijde upozornění
- [ ] Na úvodní obrazovce nejde začít bez registrace
- [ ] Popisek se zakázaným slovem aplikace odmítne srozumitelně
- [ ] Soubor přejmenovaný na video se nenahraje a aplikace řekne proč
- [ ] „píše…“ se ukáže druhému účtu v otevřené konverzaci
- [ ] Upozornění na zprávu s vypnutou volbou „Ukázat text zprávy“ ukáže jen jméno
- [ ] „Zapomenuté heslo“: odkaz z e-mailu se zeptá na nové heslo a v adrese po otevření nezůstane nic za `#`
- [ ] Export dat a smazání testovacího účtu: se špatným heslem se nesmaže nic
- [ ] Supabase → Advisors bez červených položek, Logs bez chyb

## 5. Web

- [ ] Provozovatel a e-mail doplněné, na stránce už není „Návrh“
- [ ] Odemknout web: v `deploy-web.yml` smazat `EXPO_PUBLIC_CLOSED` a v Supabase → Authentication → Sign In / Providers zapnout
      „Allow new users to sign up“. Potom vyzkoušet registraci včetně odkazu z e-mailu
- [ ] Zálohy zapnuté
- [ ] Nový bucket R2 s jurisdikcí EU: Cloudflare → R2 → Create bucket → Specify jurisdiction → European Union, stejné CORS,
      nový klíč, do tajných hodnot `R2_BUCKET` a `R2_JURISDICTION=eu`. Stará videa předem zkopírovat (`rclone copy`)
- [x] Vlastní doména **zvedej.com** (koupená 27. 12. 2026) na Cloudflare Pages, který umí bezpečnostní hlavičky (`public/_headers`).
      GitHub Pages podle svých podmínek nemají sloužit stránkám, přes které se posílají hesla. Postup přesunu:
      1. Sloučit úpravu: každé nasazení sestaví web dvakrát, do větve `web` pro zvedej.com a do `gh-pages` pro starou adresu.
      2. Cloudflare → Workers & Pages → Pages → napojit repozitář, produkční větev `web`, příkaz pro sestavení prázdný, náhledy
         ostatních větví vypnuté. Potom Custom domains → `zvedej.com` a `www.zvedej.com`.
      3. Supabase → Authentication: Site URL `https://zvedej.com/`, do Redirect URLs přidat `https://zvedej.com/**`, starou nechat.
         Hostname v Turnstile a CORS v R2 (obě adresy).
      4. Vyzkoušet na zvedej.com přihlášení, registraci s e-mailem, video a upozornění.
      5. Teprve potom v `deploy-web.yml` u staré adresy zapnout `EXPO_PUBLIC_MOVED_TO=https://zvedej.com/`, v `src/lib/config.ts`
         změnit výchozí adresu a do hlídání přidat obě adresy. Stará adresa pak nepřihlášené pošle na novou, přihlášeným ukáže
         odkaz a dřívější host si nejdřív založí účet. Ikonu na ploše si každý přidá znovu.
- [ ] Ověřit odmítnutí hesla ze známého úniku a opakování po výpadku služby na testovacích datech. Kontrola probíhá ve Zvedej i s tarifem Free.
- [ ] Při případném přechodu na Pro zapnout také serverovou kontrolu Leaked password protection v Supabase → Authentication.

- [ ] Vyhledávače: dokud web běží na `github.io`, má zákaz indexování. S vlastní doménou se sám vypne (`scripts/seo.mjs`). Pak
      přidat web do Google Search Console a poslat `sitemap.xml`

## 6. iPhone

| Požadavek | Stav |
| --- | --- |
| Apple Developer Program, 99 $ ročně | **Chybí.** Pro osobu se v obchodě ukáže celé jméno, pro firmu její název |
| Sestavení v Xcode 26 s iOS 26 SDK (povinné od 28. 4. 2026) | Zajistí EAS, neověřeno skutečným sestavením |
| Identifikátor `cz.sladkyvejvoda.zvedej` | Nastavený, po prvním vydání už změnit nejde |
| Projekt a JavaScript | `expo prebuild` a `expo export --platform ios` prošly |
| Důvody použití API (privacy manifest) | Doplněno, hlídá test |
| Texty povolení česky, slovensky, anglicky | Doplněno |
| Stav obchodníka podle DSA | **Vyplnit** v App Store Connect, bez něj aplikace v EU nevyjde |
| Věkové hodnocení, údaje o soukromí, popis, poznámky pro recenzenta | Podklady v [../APPSTORE.md](../APPSTORE.md) |
| Snímky | **Pořídit znovu** z TestFlightu, bez loga svazu a klubů |
| Testovací účet pro recenzenta | **Založit** dospělý účet s ukázkovými tréninky a videem |
| Přihlášení uložené v telefonu | V Klíčence (`expo-secure-store`), **vyzkoušet** na zařízení i po odinstalování a nové instalaci |

## 7. Android

| Požadavek | Stav |
| --- | --- |
| Účet Google Play, jednorázově 25 $, ověření totožnosti | **Chybí** |
| Uzavřený test: 12 lidí nepřetržitě 14 dní (osobní účty založené po 13. 11. 2023) | **Naplánovat**, je to nejdelší krok |
| Cílová verze Android 16 (API 36), povinná od 31. 8. 2026 | Projekt ji má |
| Projekt a JavaScript | `expo prebuild` a `expo export --platform android` prošly |
| Záloha do Disku Google | Vypnutá, jsou v ní tréninky a přihlášení |
| Smazání účtu v aplikaci a na webu | Hotové, adresa `/legal/deletion` |
| Data safety, věkové hodnocení, pravidla obsahu uživatelů | **Vyplnit** podle [osobni-udaje.md](osobni-udaje.md) a [moderace.md](moderace.md) |
| Upozornění na Androidu | Potřebuje projekt Firebase (FCM). **Chybí** |

## 8. Zkušební provoz

1. **Týden 1 a 2, 5 až 10 lidí z oddílu,** jen dospělí. Web na iPhonu a Androidu. Scénáře v [../TESTOVANI.md](../TESTOVANI.md).
2. **Týden 3 a 4, 20 až 30 lidí** a aspoň dva trenéři. K tomu první TestFlight a uzavřený test na Google Play (12 lidí, 14 dní).
3. **Veřejně** až když dva týdny po sobě platí: žádná ztráta tréninku, žádný cizí údaj na obrazovce, nahlášení vyřízená
   do 24 hodin, nahrání videa se povede aspoň v 95 % pokusů.
4. **Obchody postupně:** App Store s postupným vydáním na 7 dní, Google Play 10 %, 50 %, 100 %.

Zastavit a opravit: ztráta dat, cizí údaj u jiného účtu, nefunkční přihlášení, nevyřízené nahlášení dítěte.

## 9. Odpovědi na časté dotazy

- **Nepřišel e-mail.** Podívej se do spamu. Když tam není, zkus to za hodinu znovu.
- **Zmizel mi trénink.** Neodhlašuj se a připoj se k internetu. V Nastavení uvidíš, jestli něco čeká na odeslání.
- **Video se nenahrálo.** Nech aplikaci otevřenou, zkus Wi-Fi. Nejdéle 60 sekund a 50 MB.
- **Nechodí upozornění na iPhonu.** Aplikaci otevírej z ikony na ploše a povol upozornění v Nastavení.
- **Jsem mladší 15 let.** Zvedej je v Česku od 15 let, na Slovensku a jinde od 16. Založ si účet, až ti bude.
