# Příprava na veřejné vydání

Stav k 23. 12. 2026. Repozitář je veřejný, proto tu nejsou žádné přístupové ani osobní údaje a popis otevřených
slabin. Tabulku nálezů a rozhodnutí má Martin v samostatném dokumentu mimo repozitář.

| Soubor | K čemu je | Kdy ho otevřít |
| --- | --- | --- |
| [vydani.md](vydani.md) | Pořadí nasazení, návrat zpět, seznam úkolů pro web, iPhone a Android, zkušební provoz | Před každým vydáním |
| [provoz.md](provoz.md) | Co dělat denně, týdně a měsíčně, zálohy a obnova, výpadek, únik dat (i vzory oznámení), náklady | Když se něco děje, nebo podle kalendáře |
| [moderace.md](moderace.md) | Vyřizování nahlášení, lhůty, vzory odůvodnění, nebezpečné výzvy | Při každém nahlášení |
| [osobni-udaje.md](osobni-udaje.md) | Jaké údaje máme, proč, jak dlouho a u koho; záznamy podle čl. 30, posouzení vlivu, žádosti lidí | Před spuštěním a při každé nové funkci s údaji |
| [opravneni.md](opravneni.md) | Kdo smí co vidět a měnit | Při úpravě databáze |
| [prava-a-licence.md](prava-a-licence.md) | Jméno, logo, písma, zvuky, knihovny, loga klubů | Před vydáním a při přidání cizího obsahu |
| [testy.md](testy.md) | Co se zkoušelo, čím a s jakým výsledkem; co se zkusit nedalo | Před vydáním |

Texty pro uživatele (zásady, podmínky, pravidla komunity, smazání účtu, kontakt) jsou v `src/data/legal/`
česky, slovensky a anglicky. Podklady pro App Store jsou v [../APPSTORE.md](../APPSTORE.md).

**Co má zkontrolovat právník:** texty v `src/data/legal/`, prohlášení zákonného zástupce, posouzení vlivu
a zařazení podle nařízení o digitálních službách. **Co má zkontrolovat nezávislý bezpečnostní specialista:**
pravidla databáze (`supabase/migrations`), Edge Functions a první nativní sestavení. Tahle příprava žádnou z těch
kontrol nenahrazuje a není to certifikace.
