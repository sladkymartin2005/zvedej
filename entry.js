// Soubor se musí jmenovat entry.js: podle „entry-…“ v názvu balíku poznají novou verzi pwa-boot.js, sw.js a hlidani.sh.
// Nejdřív odkaz z e-mailu a pozvánka od trenéra, potom router: ten adresu přepíše (src/lib/emailLink.ts a invite.ts).
import './src/lib/emailLink';
import './src/lib/invite';
import 'expo-router/entry';
