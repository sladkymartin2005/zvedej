import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

/**
 * Pozvánka od trenéra (/join/<id>), kterou otevřel někdo nepřihlášený. Router ho pošle na přihlášení a adresu zapomene,
 * proto si ji pamatujeme sami: přežije i registraci s potvrzovacím e-mailem, který otevře novou stránku.
 */
const KEY = 'zvedej:invite';
/** po téhle době už by stará pozvánka spíš překvapila */
const KEEP_MS = 14 * 86400000;

export const invitedBy = (url: string | null | undefined): string | null =>
  /\/join\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?(?:[?#]|$)/i.exec(url ?? '')?.[1] ?? null;

/** Adresa, se kterou se web otevřel. Čte se hned při načtení (entry.js), router ji potom přepíše. */
const webStart = Platform.OS === 'web' && typeof location !== 'undefined' ? location.pathname : null;
let startSettled = false;

async function startInvite() {
  if (startSettled) return null;
  return invitedBy(Platform.OS === 'web' ? webStart : await Linking.getInitialURL());
}

export const keepInvite = (coachId: string) => AsyncStorage.setItem(KEY, JSON.stringify({ coachId, at: Date.now() }));

export const dropInvite = () => AsyncStorage.removeItem(KEY).catch(() => {});

/** Trenér, jehož pozvánka čeká na přihlášení. */
export async function pendingInvite(now = Date.now()): Promise<string | null> {
  const started = await startInvite();
  if (started) return started;
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as { coachId: string; at: number } | null;
    return saved && now - saved.at < KEEP_MS ? saved.coachId : null;
  } catch {
    return null;
  }
}

/** Pozvánka, se kterou se aplikace otevřela: přihlášený ji rovnou vidí, nepřihlášenému se schová. */
export async function settleStartInvite(signedIn: boolean) {
  const id = await startInvite();
  startSettled = true;
  if (id) await (signedIn ? dropInvite() : keepInvite(id));
}
