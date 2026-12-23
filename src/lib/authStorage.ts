import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/**
 * Kam se ukládá přihlášení v mobilní aplikaci: systémová klíčenka (iOS Keychain, Android Keystore).
 * Čte se i při obnově na pozadí, proto stačí první odemčení telefonu po zapnutí. Do zálohy ani na jiný telefon nejde.
 * Web má vlastní soubor authStorage.web.ts.
 */
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** Klíčenka iPhonu přežije odinstalování, běžné úložiště ne. Bez téhle značky jde o novou instalaci. */
const INSTALLED = 'zvedej:installed:v1';
let installed: Promise<boolean> | null = null;
const wasInstalled = () => (installed ??= AsyncStorage.getItem(INSTALLED).then((v) => v === '1'));

/** přihlášení se čte u každého dotazu na server, klíčenka stačí jednou za spuštění */
const cache = new Map<string, string | null>();

export const authStorage = {
  async getItem(key: string) {
    if (cache.has(key)) return cache.get(key) ?? null;
    let value: string | null = null;
    try {
      if (await wasInstalled()) value = await SecureStore.getItemAsync(key, OPTIONS);
      else await SecureStore.deleteItemAsync(key, OPTIONS);
      await AsyncStorage.setItem(INSTALLED, '1');
    } catch {
      return null; // nečitelná klíčenka = přihlásit se znovu
    }
    // mezitím se mohlo přihlášení uložit
    if (!cache.has(key)) cache.set(key, value);
    return cache.get(key) ?? null;
  },
  async setItem(key: string, value: string) {
    cache.set(key, value);
    try {
      await SecureStore.setItemAsync(key, value, OPTIONS);
      await AsyncStorage.setItem(INSTALLED, '1');
    } catch {
      // přihlášení platí do zavření aplikace, pak je potřeba se přihlásit znovu
    }
  },
  async removeItem(key: string) {
    cache.set(key, null);
    await SecureStore.deleteItemAsync(key, OPTIONS);
  },
};
