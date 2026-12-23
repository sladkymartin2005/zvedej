# Kdo smí co

Platí pro databázi s migracemi `20261224100000_release_hardening.sql` a `20261224110000_text_filter.sql`.
Každý řádek hlídá kontrola v `supabase/tests/` (201 kontrol s vymyšlenými účty). Rozhoduje databáze, ne obrazovka
aplikace. Druhá vrstva jsou práva tabulek: role dostane jen to, co aplikace opravdu používá.

| | Bez účtu | Host | Dítě bez souhlasu rodiče | Přihlášený (cizí) | Přítel | Trenér svého svěřence | Zablokovaný | Vlastník | Správce |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kluby, téma měsíce | čte | čte | čte | čte | čte | čte | čte | čte | čte, téma mění v Supabase |
| Veřejný profil dospělého | ne | čte | čte | čte | čte | čte | ne | mění | čte |
| Veřejný profil nezletilého | ne | ne | čte | čte | čte | čte | ne | mění | čte |
| Skrytý profil | ne | ne | ne | ne | čte | čte | ne | mění | čte |
| Datum narození, e-mail rodiče | ne | ne | jen svoje | ne | ne | ne | ne | čte, sám nezmění | ne |
| Tělesná hmotnost | ne | ne | jen svoje | ne | jen se svolením | jen se svolením | ne | mění | ne |
| Tréninky a maxima | ne | jen svoje | jen svoje | ne | ne | čte | ne | mění | ne |
| Regenerace (údaj o zdraví) | ne | jen svoje | jen svoje | ne | ne | jen se svolením | ne | mění | ne |
| Historie závodů | ne | jen svoje | jen svoje | ne | čte | čte | ne | mění | ne |
| Tréninkové video pro trenéra | ne | ne | ne | ne | ne | čte | ne | nahraje, smaže | ne |
| Video ve výzvě, autor dospělý | ne | čte | čte | čte, lajkuje, nahlásí | stejně | stejně | ne | nahraje, smaže | čte, odstraní s důvodem |
| Video ve výzvě, autor nezletilý | ne | ne | čte | čte, lajkuje, nahlásí | stejně | stejně | ne | nahraje, smaže | čte, odstraní s důvodem |
| Zprávy | ne | ne | ne | nejvýš 3 do odpovědi, nezletilému nenapíše | píše | píše | ne | čte svoje | jen nahlášenou zprávu |
| Žádost o přátelství | ne | ne | ne | pošle | – | – | ne | přijme, odmítne | ne |
| Nahlášení a odvolání | formulář pro nezákonný obsah | nahlásí | nahlásí | nahlásí | nahlásí | nahlásí | formulář | vidí svoje | rozhoduje |
| Zablokování účtu, odvolání souhlasu rodiče | ne | ne | ne | ne | ne | ne | ne | ne | ano |

Správce, který si zapnul dvoufázové ověření, má správcovská práva až po zadání kódu.

## Limity proti zahlcení

| Akce | Nejvýš |
| --- | --- |
| Zprávy | 300 za hodinu, 20 nových cizích lidí za den, 3 zprávy bez odpovědi |
| Žádosti o přátelství | 40 za den |
| Pozvání od trenéra | 60 za den |
| Komentáře k tréninkům | 400 za den |
| Nahlášení | 40 za den |
| Žádost o souhlas rodiče | 5 za den |
| Videa | 1 ve výzvě za měsíc, 20 nahrání za 24 hodin, 60 sekund, 50 MB |
| Veřejný formulář nezákonného obsahu | 30 za hodinu celkem, 5 z jednoho e-mailu |

## Pravidla pro nové migrace

1. Každá nová tabulka: zapnout RLS a **výslovně vypsat `grant`** jen pro to, co aplikace používá. Nic se už neuděluje samo.
2. Každá nová funkce `security definer`: `set search_path`, odebrat `execute` roli `public` a `anon`, vrátit jen komu patří.
3. Přidat kontrolu do `supabase/tests/`: vlastník ano, cizí účet ne, host ne, zablokovaný ne.
4. Spustit `supabase/tests/run.sh` (stačí běžný PostgreSQL 16 nebo novější, nikdy ne ostrá databáze).
