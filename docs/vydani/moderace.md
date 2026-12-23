# Moderace a výzvy

## Co po nás kdo chce

| Pravidlo | Co znamená pro Zvedej | Jak je to vyřešené |
| --- | --- | --- |
| DSA čl. 11, 12 | Veřejné kontaktní místo | Stránka Provozovatel a kontakt. **Chybí e-mail** |
| DSA čl. 14 | Podmínky popisují pravidla a moderaci | Podmínky a Pravidla komunity |
| DSA čl. 16 | Nezákonný obsah jde nahlásit i bez účtu | `/report-content`, v aplikaci Nahlásit |
| DSA čl. 17 | Autor dostane důvod nejpozději ve chvíli zásahu | Oznámení v aplikaci, důvod je povinný |
| DSA čl. 18 | Podezření na ohrožení života nebo bezpečnosti ohlásit policii | Postup níže |
| DSA čl. 15 a 20 až 28 | Mikro a malé podniky mají výjimku (průvodce ČTÚ, 31. 10. 2024) | Odvolání a ochranu dětí máme dobrovolně |
| App Store 1.2 | Filtr, nahlášení, blokování, zveřejněný kontakt | Filtr slov v popisku a mottu, Nahlásit, Zablokovat |
| App Store 1.4.5 | Nevybízet k nebezpečným výzvám | Pravidla výzvy, posouzení tématu |
| Google Play, obsah uživatelů | Pravidla odsouhlasená předem, nahlášení a blokování | Souhlas při registraci |

Dozor nad DSA v Česku má mít ČTÚ a ÚOOÚ podle zákona o digitální ekonomice. Prezident ho podepsal 21. 12. 2026, účinnost
je 15 dní po vyhlášení ve Sbírce. Datum vyhlášení ověřit na e-sbirka.cz.

## Kdy co vyřídit

| Co přišlo | Do kdy | Co udělat |
| --- | --- | --- |
| Dítě v ohrožení, sexuální obsah s dítětem | Hned | Skrýt, **nestahovat a nepřeposílat**, zavolat 158, poznamenat čas a id. Účet zablokovat |
| Hrozba sebevraždou nebo násilím | Hned | Volat 112 nebo 158, uživateli nabídnout pomoc |
| Šikana, výhrůžky, cizí soukromé údaje | 24 hodin | Skrýt, posoudit, napsat důvod |
| Nebezpečný pokus ve výzvě | 24 hodin | Skrýt a vysvětlit, nabídnout jiné video |
| Autorská práva | 3 dny | Ověřit oznámení, odstranit nebo zamítnout |
| Spam, nevhodné motto | 3 dny | Odstranit |
| Odvolání | 7 dní | Rozhodnout znovu, pokud jde, druhým správcem |

Video se po pěti nahlášeních různých lidí skryje samo a čeká na rozhodnutí. Autor to hned uvidí i s možností odvolání.

## Vzory odůvodnění

- **Odstranění:** „Video jsme odstranili, protože [co přesně]. Porušuje to Pravidla komunity, část [název]. Rozhodl
  člověk po nahlášení od jiného uživatele. Do 6 měsíců se můžeš odvolat přímo v oznámení.“
- **Nebezpečný pokus:** „Video jsme skryli kvůli bezpečnosti: [např. chybí volný prostor kolem činky]. Není to trest,
  můžeš nahrát jiné.“
- **Zablokování:** „Účet jsme zablokovali kvůli opakovanému [co]. Předchozí upozornění: [data]. Data si můžeš stáhnout a
  proti rozhodnutí se odvolat.“
- **Bez zásahu (oznamovateli zvenku):** „Obsah jsme prošli a nezákonný není, protože [důvod]. Pokud nesouhlasíš, napiš nám
  nebo se obrať na soud či dozorový úřad.“

## Témata výzvy

Téma se zadává do tabulky `monthly_challenges` v Supabase aspoň týden předem. Připravená jsou jen témata na prosinec 2026
a leden 2027, potom se použije náhradní téma.

Před zveřejněním odpovědět na všechno „ano“:

1. Zvládne to bezpečně začátečník i dorostenec bez rekordní váhy?
2. Rozhoduje provedení nebo nápad, ne nejtěžší činka?
3. Nejde o pokus bez trenéra, naslepo, na počet do selhání ani o zadržování dechu?
4. Nevybízí ke shazování váhy, alkoholu, lékům ani dopingu?
5. Dá se natočit doma nebo v oddíle bez překážení ostatním?

Dobré: „Nejčistší trh s prázdnou osou“, „Nejlepší mobilita v dřepu“. Špatné: „Kdo zvedne nejvíc“, „20 trhů bez pauzy“.

## Filtr slov

Seznam je v tabulce `blocked_terms` (malá písmena, bez háčků, `*` na konci chytí i koncovky). Hlídá popisek videa a motto.
Zprávy nečte. Jména nechává být, protože některá příjmení se shodují se sprostým slovem. Falešný poplach se opraví
smazáním řádku, aplikaci není potřeba vydávat znovu.
