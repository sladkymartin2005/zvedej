// Soubor se musí jmenovat entry.js: podle „entry-…“ v názvu balíku poznají novou verzi pwa-boot.js, sw.js a hlidani.sh.
// Nejdřív odkaz z e-mailu, potom router (viz src/lib/emailLink.ts).
import './src/lib/emailLink';
import 'expo-router/entry';
