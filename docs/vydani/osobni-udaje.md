# Osobní údaje: mapa, záznamy, posouzení vlivu

Stav k 28. 12. 2026. Pracovní podklad, ne právní rada. Místa označené **[doplnit]** zná jen provozovatel.

## 1. Mapa údajů a záznamy o činnostech (čl. 30 GDPR)

Správce: **[doplnit jméno, adresu, IČO, e-mail]**. Pověřenec: nejmenován (viz bod 5).

| Činnost | Koho a čeho se týká | Proč a na jakém základě | Kde je | Jak dlouho |
| --- | --- | --- | --- | --- |
| Účet a přihlášení | Uživatelé od 15 let (mimo Česko od 16): e-mail, otisk hesla, jméno, datum narození, země, čas souhlasu s podmínkami | Smlouva, čl. 6/1 b) | Supabase (Irsko) | Do smazání účtu |
| Profil | Fotka, motto, klub, kategorie, osobáky, hmotnost, viditelnost | Smlouva, čl. 6/1 b) | Supabase | Do smazání účtu |
| Tréninky, plány, závody | Zápisy, maxima, poznámky | Smlouva, čl. 6/1 b) | Zařízení a Supabase | Do smazání účtu |
| Deník regenerace | Spánek, únava, nálada, bolest a zranění (**údaje o zdraví**) | Výslovný souhlas, čl. 9/2 a) | Zařízení a Supabase | Do odvolání souhlasu |
| Spojení s trenérem | Deník, maxima, plány, komentáře, tréninková videa | Smlouva; hmotnost a regenerace jen se zvláštním souhlasem | Supabase, R2 | Do zrušení spojení nebo účtu |
| Výzva Vzpěrač měsíce | Video, náhled, popisek, lajky, pořadí | Smlouva, čl. 6/1 b) | Cloudflare R2 | Do smazání videa |
| Zprávy a přátelé | Obsah zpráv, vztahy, blokování | Smlouva, čl. 6/1 b) | Supabase | Do smazání účtu |
| Upozornění | Identifikátor zařízení, jméno odesílatele, začátek zprávy | Smlouva, zapnutí uživatelem | Supabase, Expo, Apple, Google, Mozilla, Microsoft | Do odhlášení, nejdéle 180 dní bez použití |
| Nahlášení a moderace | Oznamovatel, obsah, rozhodnutí, odvolání | Právní povinnost (DSA) a oprávněný zájem, čl. 6/1 c), f) | Supabase | 1 rok od vyřízení |
| Bezpečnost | IP adresa, typ prohlížeče, počty pokusů | Oprávněný zájem, čl. 6/1 f) | Supabase, Cloudflare, GitHub | Podle dodavatele; vlastní počítadla 2 dny |
| Kontrola nového hesla | Prvních pět znaků otisku SHA-1, IP adresa při spojení | Ochrana účtu, viz bezpečnost výše | Zařízení, Pwned Passwords | Zvedej dotaz ani výsledek neukládá |
| Dřívější hosté (noví nevznikají) | Tréninky bez jména a e-mailu | Smlouva, čl. 6/1 b) | Zařízení, Supabase | 90 dní bez zápisu |

Pro **oprávněný zájem** (bezpečnost, moderace): zájmem je bezpečný provoz a ochrana ostatních, zásah je malý
(technické údaje, krátká doba, žádné profilování), uživatel ho může čekat a může podat námitku.

Povinnost vést záznamy se dnes na malé firmy vztahuje, protože zpracování není příležitostné a zahrnuje údaje o
zdraví (čl. 30 odst. 5). Rada EU 11. 12. 2026 schválila změnu, podle které budou záznamy pod 1 000 zaměstnanců
potřeba jen u činností s vysokým rizikem; k 13. 12. ještě nebyla vyhlášená. Doporučení: tabulku vést dál, je hotová.

## 2. Dodavatelé

| Dodavatel | Co dělá | Kde | Co zařídit |
| --- | --- | --- | --- |
| Supabase (Supabase Pte. Ltd., Singapur; podpora i z USA) | Databáze, přihlášení, fotky, funkce | Data v Irsku (eu-west-1) | Uzavřít DPA a uložit kopii **[doplnit datum]** |
| Cloudflare R2 | Videa | Bucket **nemá zaručenou EU** | Založit nový bucket s jurisdikcí EU (postup v `vydani.md`), uložit DPA |
| Cloudflare R2, `zvedej-zalohy` | Zašifrované zálohy databáze (i e-maily a otisky hesel), 29 dní | Jurisdikce EU | Stejná smlouva jako R2, v zásadách uvedeno |
| [Have I Been Pwned](https://haveibeenpwned.com/Privacy) | Porovnání s úniky v zařízení, služba poskytne jen seznam pro začátek otisku | Veřejné rozhraní přes Cloudflare | Před spuštěním ověřit podmínky služby a předávání údajů |
| Cloudflare Turnstile | Ochrana proti robotům | Celý svět | Stejná smlouva jako R2 |
| Cloudflare Pages | Soubory webové verze na zvedej.com | Celý svět | Stejná smlouva jako R2 |
| GitHub Pages | Stará adresa webu, posílá lidi na zvedej.com | USA | Vypnout, až ji nikdo nebude používat |
| GitHub Actions | Noční záloha: databáze je pár minut na dočasném počítači, kde se šifruje a zkouší obnova; nic tam nezůstává | USA | V zásadách uvedeno |
| Expo | Předání upozornění do mobilní aplikace, sestavení | USA | DPA před prvním sestavením pro obchody |
| Apple, Google, Mozilla, Microsoft | Doručení upozornění | USA a jinde | Samostatní správci, uvedeni v zásadách |
| Resend (Plus Five Five, Inc.) | Potvrzení účtu, obnova hesla | USA | DPA platí přijetím podmínek při registraci, kopii stáhnout z nastavení účtu Resend a uložit **[doplnit datum]** |

Smlouvy se nepovažují za uzavřené, dokud u nich není datum a uložená kopie. Pro předání mimo EU slouží standardní
smluvní doložky v těchto DPA, u certifikovaných firem rozhodnutí o rámci EU a USA (čl. 45 a 46 GDPR).

## 3. Žádosti lidí

Odpověď nejpozději do měsíce, zdarma (čl. 12). U žádosti e-mailem ověřit, že přišla z adresy u účtu; jinak poprosit o
potvrzení z aplikace. Nikdy nechtít kopii občanky.

| Žádost | Jak ji vyřídit |
| --- | --- |
| Přístup, přenos | Nastavení → Stáhnout všechna moje data (JSON). Je v něm i moderace, odvolání a zařízení |
| Oprava | Profil → Upravit. Datum narození mění správce v Supabase po ověření |
| Výmaz | Nastavení → Smazat účet a heslo. Databáze hned, soubory do hodiny |
| Odvolání souhlasu | Regenerace: v deníku, záznamy se smažou |
| Námitka, omezení | Posoudit ručně, odpovědět s důvodem a zapsat |

Každou žádost zapsat: datum, druh, výsledek, datum odpovědi. Bez kopií údajů.

## 4. Posouzení vlivu (DPIA), návrh

**Proč je potřeba:** aplikace zpracovává údaje nezletilých od 15 let a údaje o zdraví. Podle seznamu a bodování ÚOOÚ je to
dost na to, aby se posouzení udělalo ještě před spuštěním. Že je uživatelů málo, od něj neosvobozuje.

**Nezbytnost:** žádná reklama, analytika ani poloha. Datum narození je jen kvůli věku. Regenerace je vypnutá, dokud ji
člověk nezapne. Hmotnost je skrytá.

| Riziko | Pravděpodobnost × dopad před opatřením | Opatření v aplikaci | Zbývá |
| --- | --- | --- | --- |
| Cizí člověk kontaktuje dítě | střední × vysoký | Skrytý profil do 18, zprávy jen od přátel a trenéra, trenér jen z klubu, bez účtu není vidět nikdo | Střední: klub si uživatel vyplní sám, přátelství může dítě přijmout |
| Dítě se vydá za starší nebo zadá jinou zemi | střední × střední | Pod věkovou hranicí registrace nejde, datum narození pak nejde změnit, účet mladšího správce omezí nebo smaže | Střední: věk zadává uživatel sám a nikdo ho neověřuje |
| Zdravotní údaj uvidí nepovolaný | nízká × vysoký | Oddělený souhlas, trenér jen se svolením, pravidla databáze a testy | Nízké: poznámka k tréninku může zdravotní údaj obsahovat |
| Dítě ve videu | střední × vysoký | Videa nezletilých jen pro přihlášené, dočasné odkazy, nahlášení, smazání kdykoli | Střední: video si může kdokoli natočit z obrazovky |
| Únik databáze | nízká × vysoký | Práva rolí, limity, dvoufázové ověření správce, postup v `provoz.md` | Nízké až střední: záleží na heslech k Supabase, Cloudflare a GitHubu |
| Nebezpečný pokus kvůli výzvě | střední × vysoký | Pravidla výzvy, posouzení tématu, odstranění videa | Střední, viz `moderace.md` |

**Závěr návrhu:** po opatřeních nezůstává podle nás vysoké riziko, takže předchozí konzultace s ÚOOÚ (čl. 36) by neměla být
potřeba. Rozhodnout to má provozovatel, ideálně s právníkem. Registrace mladších 15 let (na Slovensku a jinde 16) je od 24. 12. 2026
zavřená, i se souhlasem rodičů.

Schválil: **[doplnit jméno a datum]**. Zkontrolovat znovu: při nové funkci s údaji, nejpozději za rok.

## 5. Pověřenec (DPO)

Povinný je při rozsáhlém zpracování zdravotních údajů nebo rozsáhlém sledování (čl. 37). Při stovkách uživatelů to
nevychází. Znovu posoudit při 5 000 uživatelích se zapnutou regenerací.

## 6. Čím se to doloží

Uložit na jedno místo mimo repozitář: smlouvy s dodavateli, tuhle tabulku s doplněnými údaji, schválené posouzení vlivu,
seznam žádostí, seznam incidentů (i těch, které se nehlásí), souhlasy svazu a klubů, protokol zkoušky obnovy.

## 7. Předpisy a zdroje

| Předpis | K čemu | Zdroj, čteno 23. 12. 2026 |
| --- | --- | --- |
| GDPR čl. 30 | Záznamy | gdpr-info.eu/art-30-gdpr (anglické znění) |
| Změna čl. 30 odst. 5 (Omnibus IV) | Výjimka pro menší firmy | ppc.land, 13. 12. 2026; Úřední věstník neověřen |
| Posouzení vlivu | Kdy je povinné | Seznam a metodika ÚOOÚ, uoou.gov.cz |
| Ohlášení porušení, čl. 33 a 34 | Lhůta 72 hodin | uoou.gov.cz |
| § 7 zákona č. 110/2019 Sb. | Věková hranice 15 let v Česku | muj-pravnik.cz |
| § 89 odst. 3 zákona č. 127/2005 Sb. | Úložiště v zařízení | pracepropravniky.cz, uoou.gov.cz |
| Zákon o digitální ekonomice | Dozor ČTÚ a ÚOOÚ nad DSA, pokuty | hrad.cz (podpis 21. 12. 2026), sedlakovalegal.cz; vyhlášení ve Sbírce neověřeno |
| Zákon č. 480/2004 Sb. | Obchodní sdělení | Neposíláme, neuplatní se |

Úplné znění GDPR a DSA na EUR-Lexu se nepodařilo načíst (omezení na straně nástroje), proto čísla článků v této
složce ještě jednou projít s právníkem.
