# Zvedej – právní soulad (kontrolní seznam)

Stav k 23. 12. 2026. Nejde o právní radu, před spuštěním pro veřejnost ať to zkontroluje advokát (hlavně body ⚠️).
Podrobnosti, záznamy podle čl. 30, posouzení vlivu a seznam dodavatelů jsou v [vydani/osobni-udaje.md](vydani/osobni-udaje.md),
moderace v [vydani/moderace.md](vydani/moderace.md).

## Co řeší aplikace sama ✅

| Oblast | Předpis | Jak je to vyřešené |
| --- | --- | --- |
| Zásady ochrany osobních údajů, podmínky použití, kontakt | GDPR čl. 12–14, DSA čl. 11–14 | Obrazovky `/legal/privacy`, `/legal/terms`, `/legal/rules`, `/legal/deletion`, `/legal/contact` (cs/sk/en), odkazy v registraci a v Nastavení |
| Souhlas s podmínkami | občanský zákoník, GDPR čl. 7 | Nezaškrtnuté políčko při registraci, ukládá se čas a verze podmínek |
| Nový souhlas po změně podmínek | GDPR čl. 7, § 1752 OZ | Při změně `LEGAL_UPDATED` se uživatel po spuštění znovu zeptá (`TermsGate`) |
| Věk a souhlas rodičů | GDPR čl. 8, zákon 110/2019 Sb. § 7 | Od 13 let. Do 15 (CZ) / 16 (SK a jinde) let se souhlasem zákonného zástupce přes odkaz (jméno, e-mail, prohlášení, čas). Do té doby jen tréninkový deník (hlídá i databáze) |
| Ochrana nezletilých | GDPR čl. 25, DSA čl. 28 (dobrovolně, malé podniky mají výjimku) | Do 18 let skrytý profil ve výchozím stavu, zprávy jen od přátel a vlastního trenéra, trenér jen ze stejného klubu, žádná reklama ani profilování |
| Nahlášení nezákonného obsahu | DSA čl. 16 | Veřejný formulář `…/report-content` i bez účtu (umístění, vysvětlení, jméno a e-mail – u zneužívání dětí nepovinné, prohlášení o dobré víře); v aplikaci volba „Nezákonný obsah“ u uživatele, zprávy a videa; potvrzení přijetí; oznámení o rozhodnutí (v aplikaci, oznamovateli zvenku e-mailem z přehledu Správa) |
| Odůvodnění zásahu | DSA čl. 17 | Oznámení v aplikaci s důvodem při odstranění obsahu nebo blokaci |
| Odvolání (vnitřní systém vyřizování stížností) | DSA čl. 20 (dobrovolně, malé podniky mají výjimku) | Žádost o přezkum v aplikaci do 6 měsíců; správce rozhoduje v Nastavení → Správa → Odvolání |
| Kontaktní místo | DSA čl. 11, 12 | Stránka Provozovatel a kontakt |
| Práva subjektu údajů | GDPR čl. 15–21 | Úprava profilu, export všech dat (JSON), smazání účtu v aplikaci, kontaktní e-mail |
| Minimalizace a soukromí ve výchozím stavu | GDPR čl. 25 | Tělesná hmotnost skrytá, nezletilí skrytí, žádná analytika ani reklama |
| Údaje o zdraví | GDPR čl. 9 | Deník regenerace jen s výslovným souhlasem, trenér ho vidí jen se zvláštním svolením, odvoláním se záznamy smažou |
| Cookies / úložiště | § 89 zák. 127/2005 Sb. | Jen technicky nezbytné úložiště → lišta se souhlasem není potřeba; popsáno v zásadách |
| Obchodní sdělení | zákon 480/2004 Sb. | Neposíláme. Kdyby ano: jen se souhlasem a s odkazem na odhlášení |
| Doba uchování | GDPR čl. 5 odst. 1 písm. e) | Hosté po 90 dnech nečinnosti, vyřízená nahlášení po 1 roce (automaticky) |
| Bezpečnost | GDPR čl. 32 | RLS na všech tabulkách, soukromé údaje v oddělené tabulce, soukromá videa trenéra s podepsanými odkazy |

## Kontrola 6 rizik (10. 12. 2026)

| Riziko | Stav v aplikaci |
| --- | --- |
| Věk a souhlas rodiče | ✅ Registrace se ptá na datum narození; pod 13 let registrace nejde, do 15 let (CZ) / 16 let (SK a jinde) je potřeba souhlas rodiče přes odkaz. Do té doby jen tréninkový deník (hlídá i databáze). |
| Fonty | ✅ Písmo Plus Jakarta Sans je přibalené v aplikaci (`@expo-google-fonts`) a web ho servíruje ze své domény – žádný požadavek na Google Fonts. |
| Analytika a nahrávání relací | ✅ Aplikace neobsahuje žádnou analytiku, sledování ani nahrávání relací, proto lišta se souhlasem s cookies není potřeba (jen nezbytné úložiště). **Pokud ji někdy přidáš**: spouštět až po souhlasu v liště a maskovat všechna pole formulářů. |
| Odhlášení z marketingových e-mailů | ✅ Aplikace marketingové e-maily neposílá – jen nezbytné (potvrzení účtu, souhlas rodiče). **Pokud je začneš posílat**: jen se souhlasem a v každém odkaz na odhlášení (zákon 480/2004 Sb.). |
| Tlačítko „Objednávka zavazující k platbě“ | ✅ Aplikace nemá žádné placené funkce ani předplatné. **Pokud je přidáš**: tlačítko musí znít „Objednávka zavazující k platbě“ (§ 1826a OZ); v App Store / Google Play to řeší jejich vlastní platební okno. |
| Formulář DSA a kontaktní místo | ✅ Doplněno: veřejný formulář pro nahlášení nezákonného obsahu (i bez účtu), volba „Nezákonný obsah“ v aplikaci, oznámení o rozhodnutí oznamovateli; kontaktní místo pro uživatele a úřady (čl. 11 a 12) s jazyky na stránce Provozovatel a kontakt. ⚠️ Doplň kontaktní e-mail do `OPERATOR`. |

## Co musíš udělat ty (mimo aplikaci) 📋

1. **Doplnit provozovatele** v `src/data/legal/index.ts` (`OPERATOR`): jméno / název, adresa, IČO, kontaktní e-mail.
   Bez toho jsou dokumenty neplatné. ⚠️ Zvaž založení s. r. o. nebo spolku (omezí osobní odpovědnost).
2. **Smlouvy o zpracování (DPA)** se zpracovateli – stačí odsouhlasit v jejich administraci:
   - Supabase: Settings → Legal → Data Processing Addendum (region EU – Irsko, eu-west-1),
   - GitHub (Pages) a případně Cloudflare: jejich DPA platí automaticky v obchodních podmínkách,
   - e-mailová služba pro souhlas rodičů (např. Resend) – DPA a ověřená doména,
   - Expo (upozornění a sestavení) – DPA před vydáním do obchodů.
   Datum a kopii každé smlouvy uložit, bez toho se nepočítá za uzavřenou.
3. **Záznamy o činnostech zpracování** (GDPR čl. 30): tabulka je hotová ve vydani/osobni-udaje.md, doplnit údaje správce.
4. **Postup při úniku dat** (GDPR čl. 33 a 34) i se vzory oznámení je ve vydani/provoz.md. Zálohy: bezplatný tarif Supabase
   nezálohuje, proto běží vlastní zašifrovaná noční záloha (vydani/provoz.md, část 3).
5. **E-mail pro souhlas rodičů**: v Supabase → Edge Functions nasadit `parent-consent-mail` a nastavit tajné
   proměnné `RESEND_API_KEY`, `MAIL_FROM`, `APP_URL`. Bez nich aplikace nabídne dítěti odkaz ke sdílení rodiči.
6. **Moderace**: pravidelně (ideálně denně) projít Nahlášení a Odvolání. Oznámení z veřejného formuláře (typ „Oznámení zvenku“) vyřiď a oznamovateli pošli rozhodnutí e-mailem (tlačítko v přehledu). Spusť migraci `20261210000000_dsa_notice.sql`. ⚠️ Obsah ohrožující děti
   (sexuální obsah s nezletilými) ihned nahlásit Policii ČR a zachovat důkazy.
7. **Loga klubů a svazu**: loga jsou chráněná (autorské právo / ochranné známky), proto je aplikace od 24. 12. 2026
   nepoužívá a ukazuje iniciály. Logo se smí vrátit jen klubu (nebo svazu), který dal písemný souhlas.
8. **Obsah z webu ČSV** (kalendář, novinky): přebíráme z veřejných RSS s odkazem na zdroj; souhlas svazu
   je stále vhodné mít písemně (viz připravený e-mail).
9. **Hudba ve videích výzvy**: podmínky ukládají uživatelům nahrávat jen obsah, ke kterému mají práva.
   Při nahlášení porušení autorských práv video odstraň.
10. **Obchody s aplikacemi**: App Store a Google Play vyžadují vyplnit dotazník o ochraně dat
    („Privacy Nutrition Label“ / „Data safety“), uvést URL zásad, nabídnout smazání účtu v aplikaci (je)
    a u Google Play i webovou stránku o smazání účtu (`/legal/deletion`).
11. **Přístupnost** (zákon 424/2023 Sb., European Accessibility Act): mikropodniky (< 10 zaměstnanců
    a obrat < 2 mil. €) jsou u služeb vyňaty; při růstu bude potřeba prohlášení o přístupnosti.
12. **Supabase ochrana proti zneužití**: zapnout CAPTCHA (Cloudflare Turnstile) pro registraci a hosty.

## Ověřit s právníkem ⚠️

- Věková hranice pro Slovensko (16 let, zákon 18/2018 Z. z. § 15) a pro ostatní země – aplikace používá 16 jako bezpečnou volbu.
- Rozsah povinností DSA pro mikro a malé platformy: podle průvodce ČTÚ platí čl. 11, 12, 14, 16, 17 a 18, výjimka je z čl. 15 a 20 až 28.
- Zákon o digitální ekonomice (podepsaný 21. 12. 2026): kdy nabude účinnosti a jestli nás čeká nějaká registrace u ČTÚ.
- Formulace prohlášení zákonného zástupce a dostatečnost ověření e-mailem (GDPR čl. 8 odst. 2 – „přiměřené úsilí“).
- Posouzení vlivu (DPIA): zpracováváme údaje dětí i údaje o zdraví (regenerace), proto je potřeba. Návrh je ve vydani/osobni-udaje.md.
