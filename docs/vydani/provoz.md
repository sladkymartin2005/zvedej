# Provoz

## 1. Kalendář

**Před spuštěním**
- [ ] Doplnit provozovatele a kontaktní e-mail (`OPERATOR` v `src/data/legal/index.ts`) a schránku opravdu číst.
- [ ] Zapnout dvoufázové ověření: Nastavení → Správa (oba správci) a účty Supabase, Cloudflare, GitHub, Expo, Apple a Google.
- [ ] Zálohy běží (GitHub → Actions → Záloha databáze je zelená), nebo Supabase Pro.
- [ ] Projít [vydani.md](vydani.md) od začátku.

**První den**
- [ ] Ráno, v poledne a večer otevřít Správu a kontaktní e-mail.
- [ ] Projít se svým účtem: přihlášení, trénink, video, zpráva, upozornění.
- [ ] Supabase → Logs: žádné opakované chyby 5xx, Edge Functions bez pádů.

**První týden**
- [ ] Denně Správa a e-mail. Jednou zkontrolovat velikost databáze, přenos (Supabase → Usage) a úložiště R2.
- [ ] Zapsat, na co se lidé ptají nejčastěji, a doplnit to do Nápovědy.

**Pravidelně**

| Jak často | Co |
| --- | --- |
| Denně | Správa: nahlášení a odvolání |
| Týdně | Supabase Usage a Logs; poslední záloha je zelená (GitHub → Actions → Záloha databáze) |
| 20. v měsíci | Zadat téma výzvy na další měsíc |
| Měsíčně | Supabase Advisors, `npm audit`, `npx expo install --check`, kdo má přístup správce |
| Čtvrtletně | Zkouška obnovy ze zálohy do prázdné databáze |
| Ročně | Posouzení vlivu, právní texty, seznam dodavatelů, Apple Developer Program |

## 2. Prostředí

| Prostředí | K čemu | Data |
| --- | --- | --- |
| Místní testy | `npx jest`, `supabase/tests/run.sh` | Vymyšlená |
| Ukázka v prohlížeči | Aplikace bez `.env` běží bez serveru | Jen v zařízení |
| Ostré | Web z větve `main`, projekt Supabase, bucket `zvedej-videa` | Skutečná |

Testovací projekt Supabase zatím není. I sestavení `preview` v `eas.json` míří na ostrou databázi, takže s ním zkoušet jen
vlastní testovací účty. Doporučení: druhý bezplatný projekt Supabase pro zkoušky a do `eas.json` dát jeho adresu.

## 3. Zálohy a obnova

| | Cíl | Dnes |
| --- | --- | --- |
| O kolik dat nejvýš přijdeme (RPO) | 24 hodin | Zhruba 8 hodin, nejvýš den, když GitHub některý běh vynechá |
| Za jak dlouho zase běžíme (RTO) | 4 hodiny | Nevyzkoušeno na ostrém projektu |

**Automatická záloha** (`.github/workflows/zaloha.yml`, `supabase/zaloha/zaloha.sh`): třikrát denně (3:23, 11:23 a 19:23) se stáhnou schémata
`public`, `auth` a `storage` a naplánované úlohy, zašifrují se a uloží do soukromého bucketu `zvedej-zalohy` na Cloudflare R2 (jurisdikce EU).
Stejný běh pak soubor stáhne zpátky, dešifruje a obnoví do prázdné databáze, která po skončení zmizí. Zálohy starší než 29 dní
maže (zásady slibují 30 dní), ale až po ověřené nové. Ručně: GitHub → Actions → Záloha databáze → Run workflow.

Tajné hodnoty (GitHub → Settings → Secrets and variables → Actions):

| Název | Co to je |
| --- | --- |
| `SUPABASE_DB_PASSWORD` | Heslo k databázi (Supabase → Database → Settings, jde tam i změnit) |
| `BACKUP_PASSPHRASE` | Šifrovací heslo, aspoň 20 znaků. **Musí být i ve správci hesel, bez něj zálohu nikdo neotevře** |
| `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY` | Token R2 s právem Object Read & Write jen pro `zvedej-zalohy` |

Na co myslet:
- GitHub plánované úlohy občas o hodiny zpozdí nebo vynechá, proto jsou tři denně. O vynechané úloze e-mail nepošle.
- Zálohy **neobsahují soubory** (fotky, videa), jen záznamy o nich, ani hodnoty z Vaultu a Edge Function Secrets.
- Po změně šifrovacího hesla jdou starší zálohy otevřít jen tím původním.
- GitHub plánované úlohy ve veřejném repozitáři po 60 dnech bez aktivity vypne. Zapnou se zpátky v Actions.

**Obnova ze souboru** (soubor stáhnout v Cloudflare → R2 → `zvedej-zalohy`; potřeba je PostgreSQL 17):

```bash
read -rs BACKUP_PASSPHRASE && export BACKUP_PASSPHRASE
createdb obnova
TEST_DATABASE_URL=postgresql://localhost/obnova supabase/zaloha/zaloha.sh obnova zvedej-RRRR-MM-DD-HHMMSS.tar.enc
```

Jen dešifrovat: `openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSPHRASE -in SOUBOR | tar -x` vytvoří
`databaze.dump` (pro `pg_restore`) a `cron.sql`. V místní databázi jsou skutečné údaje, po zkoušce ji smazat.

**Obnova ostrého provozu:** nový projekt Supabase, z `databaze.dump` obnovit celé `public` a z `auth` a `storage` jen data
(tabulky v nich zakládá Supabase), vlastní triggery na `auth.users` a pravidla na `storage.objects` podle migrací, spustit
`cron.sql`, nasadit Edge Functions, vyplnit jejich tajné hodnoty a změnit adresu ve webu a v aplikaci. Po obnově znovu smazat účty,
které lidé zrušili až po pořízení zálohy.

## 4. Sledování

Aplikace nemá analytiku a nic se nezapíná samo. Kontroluje se ručně:

- **Supabase → Logs a Usage:** chyby 5xx, databáze nad 400 MB, přenos nad 4 GB (limity bezplatného tarifu jsou 500 MB a 5 GB).
- **Naplánované úlohy** (SQL Editor), všude má být `succeeded`:
  ```sql
  select j.jobname, r.status, r.return_message, r.start_time
    from cron.job_run_details r join cron.job j using (jobid)
   order by r.start_time desc limit 30;
  ```
- **Nevyřízené věci:** `select status, count(*) from public.content_reports group by 1;`
- **Nasazení webu:** GitHub → Actions, zelené „Deploy web“.

Když bude potřeba hlídání pádů, vybrat službu s daty v EU, vypnout posílání obsahu a doplnit ji do zásad dřív, než se zapne.

## 5. Když něco nejde

| Co se děje | Co udělat |
| --- | --- |
| Web je bílý nebo rozbitý po nasazení | Vrátit předchozí verzi podle [vydani.md](vydani.md) |
| Nejde přihlášení nikomu | status.supabase.com; projekt na bezplatném tarifu se po týdnu bez provozu uspí, probudit v administraci |
| Nejdou videa | Edge Functions → `r2-video` → Logs; Cloudflare → R2; platnost klíče |
| Nechodí upozornění | Edge Functions → `web-push` → Logs; u jednoho člověka vypnout a zapnout v Nastavení |
| Prázdné závody a novinky | Edge Functions → `csv-feed`; změnil se web svazu |
| Správce ztratil telefon s kódem | Druhý správce ověří hovorem, že je to on. Supabase → Authentication → Users → účet → odebrat druhý faktor. Potom zapnout znovu |
| Rodič odvolal souhlas | Příkaz níže |

```sql
begin;
select set_config('request.jwt.claims', json_build_object(
  'sub', (select id from auth.users where email = '<e-mail správce>'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
select public.admin_revoke_parent_consent((select id from auth.users where email = '<e-mail dítěte>'));
commit;
```

Účet dítěte se vrátí k samotnému deníku, zruší se přátelé a trenér a videa se skryjí.

## 6. Únik nebo zneužití dat

1. **Zastavit.** Vyměnit prozrazený klíč (tabulka níže), odhlásit všechny relace, v nejhorším projekt pozastavit.
2. **Zapsat čas,** kdy jsme se to dozvěděli. Od té chvíle běží 72 hodin (čl. 33 GDPR).
3. **Zachovat důkazy:** logy Supabase stáhnout hned, na bezplatném tarifu mizí po jednom dni.
4. **Zjistit rozsah:** jaké údaje, kolika lidí, jsou mezi nimi děti nebo údaje o zdraví.
5. **Ohlásit ÚOOÚ do 72 hodin,** pokud není riziko nepravděpodobné: formulář na uoou.gov.cz nebo datová schránka `qkbaa2n`.
   E-mail na posta@uoou.gov.cz platí jen s uznávaným elektronickým podpisem. Telefon +420 234 665 111.
6. **Napsat lidem,** když jim hrozí vysoké riziko (čl. 34).
7. **Zapsat incident** i tehdy, když se nehlásí: co, kdy, dopad, proč ano nebo ne, co se změnilo.

| Prozrazený klíč | Kde ho vyměnit |
| --- | --- |
| Heslo databáze | Supabase → Database → Settings |
| Tajný klíč (`service_role`, `sb_secret`) | Supabase → Settings → API Keys, potom znovu nasadit Edge Functions |
| Klíče R2 | Cloudflare → R2 → API Tokens, potom Supabase → Edge Functions → Secrets |
| Turnstile | Cloudflare → Turnstile → Rotate secret, potom Secrets a Attack Protection |
| Klíče upozornění | Supabase Vault; všichni si pak zapnou upozornění znovu |
| GitHub, Expo | Zrušit token a relace v nastavení účtu |

**Vzor pro ÚOOÚ:** „Dne [datum a hodina] jsme zjistili [co se stalo]. Týká se přibližně [počet] osob a těchto údajů: [druhy]. Mezi
nimi [jsou / nejsou] děti a údaje o zdraví. Možné následky: [jaké]. Udělali jsme: [opatření]. Kontakt: [jméno, e-mail, telefon].
Další informace doplníme do [datum].“

**Vzor pro uživatele:** „Ahoj, [datum] se někdo neoprávněně dostal k části údajů v aplikaci Zvedej. Týká se to i tvého účtu: [které
údaje]. Heslo [bylo / nebylo] mezi nimi. Chybu jsme [čas] opravili a ohlásili Úřadu pro ochranu osobních údajů. Udělej prosím
tohle: [změnit heslo, dát pozor na podvodné zprávy]. Mrzí nás to. S otázkami piš na [e-mail].“

## 7. Kolik to stojí

Kurz ČNB z 22. 12. 2026: 1 USD = 22,854 Kč. Ceny z webů dodavatelů, čteno 23. 12. 2026, bez DPH.

Odhad počítá s tím, že jeden aktivní člověk stáhne ze Supabase 9 MB za měsíc, pustí 40 videí, každý desátý nahraje jedno
video o 10 MB a videa se rok nemažou. Skutečnost ukáže až provoz.

| Měsíčně | 100 lidí | 1 000 lidí | 10 000 lidí |
| --- | --- | --- | --- |
| Supabase Pro | 25 $ | 25 $ | 30 $ (větší výkon databáze) |
| Cloudflare R2 po roce | 0 $ | do 1 $ | asi 2 $ |
| E-maily (Resend) | 0 $ | 0 až 20 $ | 20 $ |
| Upozornění a sestavení (Expo) | 0 $ | 0 $ | 0 $ |
| **Celkem** | **25 $, asi 570 Kč** | **25 až 46 $, asi 570 až 1 050 Kč** | **asi 52 $, 1 190 Kč** |

K tomu Apple Developer Program 99 $ ročně (asi 2 260 Kč) a Google Play jednou 25 $ (asi 570 Kč).

- **Bezplatný Supabase** by 100 lidem kapacitou stačil, ale nemá vlastní zálohy (nahrazuje je vlastní záloha) a po týdnu bez provozu se uspí.
- **Kdyby videa byla větší** (50 MB, nahrává každý třetí): 10 000 lidí nahraje asi 150 GB za měsíc, po roce úložiště asi 33 $ měsíčně.
- **Strop výdajů:** v Supabase nechat zapnutý Spend Cap, v Cloudflare nastavit upozornění na útratu.
- **GitHub Pages** má orientační limit 100 GB přenosu měsíčně. Nová verze webu má i s uložením pro práci bez signálu asi
  3,8 MB, takže 10 000 lidí při čtyřech vydáních za měsíc limit překročí.

## 8. Výkonový rozpočet

| Co | Cíl | Naměřeno 23. 12. 2026 |
| --- | --- | --- |
| Skripty webu při prvním otevření | do 1 MB po kompresi | 0,8 MB |
| Celé první otevření i s písmy a obrázky | do 2 MB | 1,4 MB |
| Nová verze i s uložením pro práci bez signálu | do 5 MB | 3,8 MB |
| Přehrávaná videa najednou | 1 | 1 při 200 videích |
| Paměť při listování 200 videi | neroste | 22 MB na začátku i na konci |
| Hledání mezi 10 000 profily | do 50 ms v databázi | 2,6 ms (před úpravou 1 879 ms) |
| Žebříček mezi 10 000 profily | do 50 ms v databázi | 0,95 ms (před úpravou 36,5 ms) |

Měřeno v Chromiu a v místní databázi na vymyšlených datech, ne na telefonu ani v ostrém provozu.
