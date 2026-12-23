# Práva a licence

| Co | Zdroj a licence | Stav |
| --- | --- | --- |
| Název „Zvedej!“ | Vlastní označení | **Ověřit** v databázi ochranných známek ÚPV (isdv.upv.gov.cz) a EUIPO (tmdn.org), třídy 9 a 41. Zatím nehledáno |
| Slovní logo a ikona | Vlastní kresba z písma Kanit (`scripts/make-wordmark.mjs`, `make-icons.mjs`) | Písmo je pod SIL OFL 1.1, použití v logu dovoluje |
| Písma Plus Jakarta Sans, Kanit, Jost | SIL OFL 1.1, licence jsou v balíčcích `@expo-google-fonts/*` a v `scripts/fonts/` | V pořádku, písma jsou přibalená a nic se nestahuje od Googlu |
| Lev v záložce Svaz (`assets/images/csv-lion.png`) | Znak ČSV | **Chybí písemný souhlas svazu.** Do té doby nepoužívat v obchodech ani na snímcích |
| Loga klubů (`assets/images/clubs`, 44 souborů) | Patří klubům | **Chybí souhlasy.** Náhradní řešení: zkratka klubu v kruhu, aplikace ji už umí |
| Kalendář, výsledky, novinky | Veřejné kanály vzpirani.cz, u každého odkaz na zdroj | Vhodný písemný souhlas, návrh dopisu je v `docs/svaz/email.md` |
| Zvuky `gong.wav`, `whistle.wav`, `bell.wav` | V repozitáři není zapsáno, odkud jsou | **Doložit původ**, nebo nahradit vlastní nahrávkou |
| Sinclairovy koeficienty 2021–2024, kategorie IWF od 1. 8. 2026 | Veřejně vydaná sportovní pravidla | Po vydání nových koeficientů IWF změnit `src/lib/categories.ts` |
| Tréninkové plány a rozcvičky v knihovně | Vlastní texty | Neopisovat cizí programy doslova |
| Videa uživatelů | Zůstávají autorům, podmínky dávají jen licenci k zobrazení v aplikaci | V pořádku, končí smazáním videa |

## Knihovny

Podle `package-lock.json` používá aplikace knihovny MIT, ISC, BSD, Apache 2.0, 0BSD, Unlicense, CC0, BlueOak
a MPL 2.0 (`mediabunny`, `lightningcss`). Žádná nevyžaduje zveřejnění vlastního kódu; MPL se týká jen změn v těch
knihovnách samotných a ty neměníme. Dvojí licence s GPL (`node-forge`) se používá pod BSD.

Seznam licencí je v aplikaci (Nastavení → O aplikaci → Licence knihoven a písem). Soubor `licence.txt` skládá při
každém sestavení webu `scripts/licences.mjs`.
