// Soubor se musí jmenovat entry.js: podle „entry-…“ v názvu balíku poznají novou verzi pwa-boot.js, sw.js a hlidani.sh.
// Nejdřív odkaz z e-mailu, pozvánka od trenéra a původní adresa, potom router: ten adresu přepíše (src/lib/emailLink.ts, invite.ts a moved.ts).
import './src/lib/emailLink';
import './src/lib/invite';
import './src/lib/moved';
import 'expo-router/entry';
