import { Platform } from 'react-native';

export type EmailLink =
  | { accessToken: string; refreshToken: string; recovery: boolean; emailChanged: boolean }
  | 'expired'
  /** změna e-mailu: jedna schránka potvrzená, čeká se ještě na druhou */
  | 'other-mailbox'
  | null;

/** Co Supabase připsalo za # v adrese po klepnutí na odkaz v e-mailu (potvrzení účtu, obnova hesla). */
export function parseEmailLink(hash: string): EmailLink {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (p.get('error_code') || p.get('error_description')) return 'expired';
  if (/other email/i.test(p.get('message') ?? '')) return 'other-mailbox';
  const accessToken = p.get('access_token');
  const refreshToken = p.get('refresh_token');
  const type = p.get('type');
  if (!accessToken || !refreshToken) return null;
  if (hash.length > 16384 || !type || !['signup', 'recovery', 'email_change', 'invite', 'magiclink'].includes(type)) return 'expired';
  if (['access_token', 'refresh_token', 'type'].some((key) => p.getAll(key).length !== 1)) return 'expired';
  return { accessToken, refreshToken, recovery: type === 'recovery', emailChanged: type === 'email_change' };
}

/**
 * Přečte odkaz a hned ho z adresy smaže. Router si totiž adresu při spuštění pamatuje a vrací, takže by přihlášení
 * zůstalo v adresním řádku a v historii. Proto se tenhle soubor načítá v entry.js jako první.
 */
function takeEmailLink(): EmailLink {
  if (Platform.OS !== 'web' || typeof location === 'undefined') return null;
  const link = parseEmailLink(location.hash);
  // I poškozený odkaz může obsahovat platnou část přihlášení.
  const hash = new URLSearchParams(location.hash.slice(1));
  if (link || hash.has('access_token') || hash.has('refresh_token')) history.replaceState(null, '', location.pathname);
  return link;
}

export const emailLink = takeEmailLink();
